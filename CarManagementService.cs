using System;
using System.Diagnostics;
using System.IO;
using System.ServiceProcess;
using System.Threading;

namespace CarManagementService
{
    public class CarServerService : ServiceBase
    {
        private Thread _workerThread;
        private volatile bool _stopping = false;
        private Process _nodeProcess = null;
        private readonly object _procLock = new object();
        private string _baseDir;
        private string _logPath;

        public CarServerService()
        {
            this.ServiceName = "CarManagementServer";
            this.CanStop = true;
            this.CanShutdown = true;
            this.AutoLog = true;
        }

        public static void Main()
        {
            ServiceBase.Run(new CarServerService());
        }

        protected override void OnStart(string[] args)
        {
            _baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            _logPath = Path.Combine(_baseDir, "service.log");
            _stopping = false;

            Log("Service starting. BaseDir=" + _baseDir);

            _workerThread = new Thread(WatchdogLoop);
            _workerThread.IsBackground = true;
            _workerThread.Start();
        }

        protected override void OnStop()
        {
            StopServerProcess();
        }

        protected override void OnShutdown()
        {
            StopServerProcess();
        }

        private void StopServerProcess()
        {
            _stopping = true;
            Log("Service stopping...");

            lock (_procLock)
            {
                if (_nodeProcess != null)
                {
                    try
                    {
                        if (!_nodeProcess.HasExited)
                        {
                            _nodeProcess.Kill();
                            _nodeProcess.WaitForExit(5000);
                        }
                    }
                    catch (Exception ex)
                    {
                        Log("Error killing node.exe: " + ex.Message);
                    }
                    finally
                    {
                        try { _nodeProcess.Dispose(); } catch { }
                        _nodeProcess = null;
                    }
                }
            }

            if (_workerThread != null && _workerThread.IsAlive)
            {
                _workerThread.Join(5000);
            }

            Log("Service stopped.");
        }

        private string ResolveNodeExe()
        {
            string embedded = Path.Combine(_baseDir, "bin", "node.exe");
            if (File.Exists(embedded)) return embedded;

            string local = Path.Combine(_baseDir, "node.exe");
            if (File.Exists(local)) return local;

            string progFiles = @"C:\Program Files\nodejs\node.exe";
            if (File.Exists(progFiles)) return progFiles;

            return "node.exe";
        }

        private void WatchdogLoop()
        {
            while (!_stopping)
            {
                try
                {
                    string nodeExe = ResolveNodeExe();
                    string serverJs = Path.Combine(_baseDir, "server.js");

                    if (!File.Exists(serverJs))
                    {
                        Log("ERROR: server.js not found at " + serverJs);
                        Thread.Sleep(10000);
                        continue;
                    }

                    Log("Starting node.exe: " + nodeExe);

                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = nodeExe;
                    psi.Arguments = "\"" + serverJs + "\"";
                    psi.WorkingDirectory = _baseDir;
                    psi.UseShellExecute = false;
                    psi.CreateNoWindow = true;
                    psi.WindowStyle = ProcessWindowStyle.Hidden;
                    psi.RedirectStandardOutput = false;
                    psi.RedirectStandardError = false;

                    Process proc = Process.Start(psi);
                    lock (_procLock)
                    {
                        _nodeProcess = proc;
                    }

                    if (proc != null)
                    {
                        proc.WaitForExit();
                        int exitCode = proc.ExitCode;
                        lock (_procLock)
                        {
                            try { proc.Dispose(); } catch { }
                            _nodeProcess = null;
                        }
                        if (!_stopping)
                        {
                            Log("node.exe exited with code " + exitCode + ". Restarting in 3s...");
                        }
                    }
                }
                catch (Exception ex)
                {
                    Log("Watchdog error: " + ex.Message);
                }

                for (int i = 0; i < 30 && !_stopping; i++)
                {
                    Thread.Sleep(100);
                }
            }
        }

        private void Log(string msg)
        {
            try
            {
                if (File.Exists(_logPath) && new FileInfo(_logPath).Length > 1024 * 1024)
                {
                    File.Delete(_logPath);
                }
                File.AppendAllText(_logPath, string.Format("[{0:yyyy-MM-dd HH:mm:ss}] {1}{2}", DateTime.Now, msg, Environment.NewLine));
            }
            catch { }
        }
    }
}
