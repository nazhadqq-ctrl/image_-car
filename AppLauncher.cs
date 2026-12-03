using System;
using System.IO;
using System.Net;
using System.Diagnostics;
using System.Management;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace CarAppLauncher
{
    static class Program
    {
        private const string AppUrl = "http://127.0.0.1:3002";
        private const string HealthUrl = "http://127.0.0.1:3002/api/setup-status";
        private const string ProfileDirMarker = "CarManagementSystem\\AppProfile";
        private const int SW_RESTORE = 9;
        private const int SW_SHOWMAXIMIZED = 3;

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [STAThread]
        static void Main(string[] args)
        {
            try
            {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
                Environment.CurrentDirectory = baseDir;

                bool serverReady = IsServerHealthy();
                if (!serverReady)
                {
                    // Clean up ONLY stuck node.exe instances running server.js (never touch browsers!)
                    KillStuckNodeServers();
                    Thread.Sleep(250);

                    string nodeExe = FindNodeBinary(baseDir);
                    if (string.IsNullOrEmpty(nodeExe))
                    {
                        MessageBox.Show(
                            "❌ پڕۆگرامی پێویست (Node.js) نەدۆزرایەوە!\n\nتکایە فایلی Setup.exe دابمەزرێنەرەوە یان Node.js دابەزێنە.",
                            "تۆماری تاقیگەکان",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Warning
                        );
                        return;
                    }

                    string serverJs = Path.Combine(baseDir, "server.js");
                    if (!File.Exists(serverJs))
                    {
                        MessageBox.Show(
                            "❌ فایلی سەرەکی server.js نەدۆزرایەوە!",
                            "تۆماری تاقیگەکان",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Error
                        );
                        return;
                    }

                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = nodeExe;
                    psi.Arguments = "\"" + serverJs + "\"";
                    psi.WorkingDirectory = baseDir;
                    psi.CreateNoWindow = true;
                    psi.WindowStyle = ProcessWindowStyle.Hidden;
                    psi.UseShellExecute = false;

                    Process serverProc = Process.Start(psi);

                    // Poll natively until server responds (up to ~10 seconds)
                    for (int attempt = 0; attempt < 50; attempt++)
                    {
                        Thread.Sleep(200);
                        if (IsServerHealthy())
                        {
                            serverReady = true;
                            break;
                        }
                        if (serverProc != null && serverProc.HasExited)
                        {
                            // Another instance might have grabbed port 3002; verify once more
                            if (IsServerHealthy())
                            {
                                serverReady = true;
                            }
                            break;
                        }
                    }

                    if (!serverReady)
                    {
                        LogLauncherError(baseDir, "Local server.js did not respond on port 3002 within timeout.");
                    }
                }

                // If our isolated app window is already open, focus & restore it instead of duplicating
                if (TryFocusExistingAppWindow())
                {
                    return;
                }

                LaunchIsolatedAppWindow();
            }
            catch (Exception ex)
            {
                try
                {
                    LogLauncherError(AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'), ex.ToString());
                }
                catch { }
                MessageBox.Show(
                    "هەڵە لە کاتی دەستپێکردنی بەرنامەکە:\n" + ex.Message,
                    "تۆماری تاقیگەکان",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static bool IsServerHealthy()
        {
            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create(HealthUrl);
                request.Timeout = 900;
                request.ReadWriteTimeout = 900;
                request.Method = "GET";
                request.Proxy = null;
                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                {
                    return response.StatusCode == HttpStatusCode.OK;
                }
            }
            catch
            {
                return false;
            }
        }

        private static void KillStuckNodeServers()
        {
            try
            {
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(
                    "SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'node.exe'"))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        try
                        {
                            string cmd = obj["CommandLine"] as string ?? "";
                            if (cmd.IndexOf("server.js", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                int pid = Convert.ToInt32(obj["ProcessId"]);
                                Process p = Process.GetProcessById(pid);
                                p.Kill();
                                p.WaitForExit(1000);
                            }
                        }
                        catch { }
                    }
                }
            }
            catch { }
        }

        private static bool TryFocusExistingAppWindow()
        {
            try
            {
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(
                    "SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'msedge.exe' OR Name = 'chrome.exe'"))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        try
                        {
                            string cmd = obj["CommandLine"] as string ?? "";
                            if (cmd.IndexOf(ProfileDirMarker, StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                int pid = Convert.ToInt32(obj["ProcessId"]);
                                Process p = Process.GetProcessById(pid);
                                if (p.MainWindowHandle != IntPtr.Zero)
                                {
                                    if (IsIconic(p.MainWindowHandle))
                                    {
                                        ShowWindow(p.MainWindowHandle, SW_RESTORE);
                                    }
                                    else
                                    {
                                        ShowWindow(p.MainWindowHandle, SW_SHOWMAXIMIZED);
                                    }
                                    SetForegroundWindow(p.MainWindowHandle);
                                    return true;
                                }
                            }
                        }
                        catch { }
                    }
                }
            }
            catch { }
            return false;
        }

        private static string FindNodeBinary(string baseDir)
        {
            string[] candidatePaths = new string[]
            {
                Path.Combine(baseDir, "bin", "node.exe"),
                Path.Combine(baseDir, "node.exe"),
                @"C:\Program Files\nodejs\node.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"nodejs\node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\node\node.exe")
            };

            foreach (string path in candidatePaths)
            {
                if (!string.IsNullOrEmpty(path) && File.Exists(path))
                {
                    return path;
                }
            }

            try
            {
                ProcessStartInfo psi = new ProcessStartInfo("where", "node");
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                psi.RedirectStandardOutput = true;
                using (Process p = Process.Start(psi))
                {
                    string output = p.StandardOutput.ReadToEnd();
                    p.WaitForExit(700);
                    if (p.ExitCode == 0 && !string.IsNullOrEmpty(output))
                    {
                        string firstLine = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)[0].Trim();
                        if (File.Exists(firstLine)) return firstLine;
                    }
                }
            }
            catch { }

            return null;
        }

        private static string FindAppPathFromRegistry(string exeName)
        {
            try
            {
                string subKey = @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exeName;
                using (RegistryKey k = Registry.LocalMachine.OpenSubKey(subKey))
                {
                    if (k != null)
                    {
                        string val = k.GetValue(null) as string;
                        if (!string.IsNullOrEmpty(val))
                        {
                            val = val.Trim('"');
                            if (File.Exists(val)) return val;
                        }
                    }
                }
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(subKey))
                {
                    if (k != null)
                    {
                        string val = k.GetValue(null) as string;
                        if (!string.IsNullOrEmpty(val))
                        {
                            val = val.Trim('"');
                            if (File.Exists(val)) return val;
                        }
                    }
                }
            }
            catch { }
            return null;
        }

        private static string FindStandaloneRuntimeExe()
        {
            string progFiles86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string progFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            string[] candidates = new string[]
            {
                Path.Combine(progFiles86, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(progFiles, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(localApp, @"Microsoft\Edge\Application\msedge.exe"),
                FindAppPathFromRegistry("msedge.exe"),
                Path.Combine(progFiles, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(progFiles86, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(localApp, @"Google\Chrome\Application\chrome.exe"),
                FindAppPathFromRegistry("chrome.exe")
            };

            foreach (string path in candidates)
            {
                if (!string.IsNullOrEmpty(path) && File.Exists(path))
                {
                    return path;
                }
            }
            return null;
        }

        private static void LaunchIsolatedAppWindow()
        {
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string profileDir = Path.Combine(localApp, ProfileDirMarker);
            if (!Directory.Exists(profileDir))
            {
                Directory.CreateDirectory(profileDir);
            }

            string runtimeExe = FindStandaloneRuntimeExe();
            if (!string.IsNullOrEmpty(runtimeExe))
            {
                // Isolated --user-data-dir guarantees this never merges with the user's browser
                // and disables Sleeping Tabs / Efficiency Mode so Surface tablets never freeze.
                string args = string.Format(
                    "--app={0} --user-data-dir=\"{1}\" --no-first-run --no-default-browser-check --disable-extensions --disable-features=msEdgeSleepingTabs,msEdgeEfficiencyMode,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --start-maximized",
                    AppUrl,
                    profileDir
                );

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = runtimeExe;
                psi.Arguments = args;
                psi.UseShellExecute = false;
                Process.Start(psi);
            }
            else
            {
                MessageBox.Show(
                    "⚠️ پڕۆگرامی Microsoft Edge یان Chrome نەدۆزرایەوە لەسەر ئەم ئامێرە.\n\nبەرنامەکە بە ناچاری لە وێبگەڕدا دەکرێتەوە.",
                    "تۆماری تاقیگەکان",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
                Process.Start(AppUrl);
            }
        }

        private static void LogLauncherError(string baseDir, string message)
        {
            try
            {
                string logPath = Path.Combine(baseDir, "launcher.log");
                File.AppendAllText(logPath, string.Format("[{0:yyyy-MM-dd HH:mm:ss}] {1}{2}", DateTime.Now, message, Environment.NewLine));
            }
            catch { }
        }
    }
}
