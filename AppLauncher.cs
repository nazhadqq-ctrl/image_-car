using System;
using System.Drawing;
using System.IO;
using System.Net;
using System.Diagnostics;
using System.Management;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace CarAppLauncher
{
    static class Program
    {
        private const string MutexName = "Local\\CarManagementSystem_SurfaceApp_Mutex";

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [STAThread]
        static void Main(string[] args)
        {
            try { SetProcessDPIAware(); } catch { }

            bool createdNew = false;
            using (Mutex mutex = new Mutex(true, MutexName, out createdNew))
            {
                if (!createdNew)
                {
                    FocusExistingNativeWindow();
                    return;
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new MainAppForm());
            }
        }

        private static void FocusExistingNativeWindow()
        {
            try
            {
                int currentPid = Process.GetCurrentProcess().Id;
                Process[] procs = Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName);
                foreach (Process p in procs)
                {
                    if (p.Id == currentPid) continue;
                    if (p.MainWindowHandle != IntPtr.Zero)
                    {
                        if (IsIconic(p.MainWindowHandle))
                        {
                            ShowWindow(p.MainWindowHandle, 9);
                        }
                        else
                        {
                            ShowWindow(p.MainWindowHandle, 3);
                        }
                        SetForegroundWindow(p.MainWindowHandle);
                        return;
                    }
                }
            }
            catch { }
        }
    }

    public class MainAppForm : Form
    {
        private const string AppUrl = "http://127.0.0.1:3002";
        private const string HealthUrl = "http://127.0.0.1:3002/api/setup-status";
        private const string VersionUrl = "http://127.0.0.1:3002/api/system/version";

        private readonly string _baseDir;
        private WebView2 _webView;
        private Panel _loadingPanel;
        private Label _statusLabel;
        private System.Windows.Forms.Timer _watchdogTimer;
        private Process _serverProcess;
        private bool _isRestartingServer = false;
        private bool _isClosing = false;

        public MainAppForm()
        {
            _baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            Environment.CurrentDirectory = _baseDir;

            this.Text = "\u062A\u06C6\u0645\u0627\u0631\u06CC \u062A\u0627\u0642\u06CC\u06AF\u06D5\u06A9\u0627\u0646 \u2014 Car Management System";
            this.BackColor = Color.FromArgb(6, 9, 16);
            this.MinimumSize = new Size(920, 620);
            this.WindowState = FormWindowState.Maximized;
            this.StartPosition = FormStartPosition.CenterScreen;

            try
            {
                string icoPath = Path.Combine(_baseDir, "app.ico");
                if (File.Exists(icoPath))
                {
                    this.Icon = new Icon(icoPath);
                }
                else
                {
                    this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                }
            }
            catch { }

            BuildLoadingUI();
            this.Load += MainAppForm_Load;
            this.FormClosing += MainAppForm_FormClosing;
        }

        private void BuildLoadingUI()
        {
            _loadingPanel = new Panel();
            _loadingPanel.Dock = DockStyle.Fill;
            _loadingPanel.BackColor = Color.FromArgb(6, 9, 16);

            Label titleLabel = new Label();
            titleLabel.Text = "\uD83D\uDE97 \u0633\u06CC\u0633\u062A\u06D5\u0645\u06CC \u062A\u06C6\u0645\u0627\u0631\u06CC \u062A\u0627\u0642\u06CC\u06AF\u06D5\u06A9\u0627\u0646";
            titleLabel.ForeColor = Color.FromArgb(56, 189, 248);
            titleLabel.Font = new Font("Segoe UI", 22, FontStyle.Bold);
            titleLabel.AutoSize = false;
            titleLabel.TextAlign = ContentAlignment.MiddleCenter;
            titleLabel.Dock = DockStyle.Top;
            titleLabel.Height = 140;
            titleLabel.Padding = new Padding(0, 60, 0, 0);

            _statusLabel = new Label();
            _statusLabel.Text = "\u23F3 \u0686\u0627\u0648\u06D5\u0695\u0648\u0627\u0646 \u0628\u06D5... \u0628\u06D5\u0631\u0646\u0627\u0645\u06D5\u06A9\u06D5 \u0626\u0627\u0645\u0627\u062F\u06D5 \u062F\u06D5\u06A9\u0631\u06CE\u062A...";
            _statusLabel.ForeColor = Color.FromArgb(203, 213, 225);
            _statusLabel.Font = new Font("Segoe UI", 13, FontStyle.Regular);
            _statusLabel.AutoSize = false;
            _statusLabel.TextAlign = ContentAlignment.MiddleCenter;
            _statusLabel.Dock = DockStyle.Fill;

            _loadingPanel.Controls.Add(_statusLabel);
            _loadingPanel.Controls.Add(titleLabel);
            this.Controls.Add(_loadingPanel);
        }

        private async void MainAppForm_Load(object sender, EventArgs e)
        {
            try
            {
                bool serverReady = await Task.Run(() => EnsureLocalServerRunning());
                if (!serverReady)
                {
                    SetStatus("\u26A0\uFE0F \u0633\u06CE\u0631\u06A4\u06D5\u0631\u06CC \u0646\u0627\u0648\u062E\u06C6\u06CC\u06CC \u0648\u06D5\u06B5\u0627\u0645\u06CC \u0646\u06D5\u062F\u0627\u06CC\u06D5\u0648\u06D5 \u2014 \u0647\u06D5\u0648\u06B5\u06CC \u06A9\u0631\u062F\u0646\u06D5\u0648\u06D5 \u062F\u06D5\u062F\u0631\u06CE\u062A...");
                }

                bool webViewOk = await InitializeEmbeddedWebViewAsync();
                if (!webViewOk)
                {
                    // Emergency fallback only if WebView2 runtime is missing
                    LaunchIsolatedEdgeFallback();
                    this.Close();
                    return;
                }

                StartServerWatchdog();
            }
            catch (Exception ex)
            {
                LogLauncherError("MainAppForm_Load: " + ex.ToString());
                LaunchIsolatedEdgeFallback();
                this.Close();
            }
        }

        private void SetStatus(string text)
        {
            if (_statusLabel == null || this.IsDisposed) return;
            if (this.InvokeRequired)
            {
                try { this.BeginInvoke(new Action<string>(SetStatus), text); } catch { }
                return;
            }
            _statusLabel.Text = text;
        }

        private async Task<bool> InitializeEmbeddedWebViewAsync()
        {
            try
            {
                string availableVer = CoreWebView2Environment.GetAvailableBrowserVersionString();
                if (string.IsNullOrEmpty(availableVer))
                {
                    LogLauncherError("WebView2 Runtime not found on device.");
                    return false;
                }

                string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                string userDataDir = Path.Combine(localApp, "CarManagementSystem", "WebView2Data");
                if (!Directory.Exists(userDataDir))
                {
                    Directory.CreateDirectory(userDataDir);
                }

                CoreWebView2EnvironmentOptions options = new CoreWebView2EnvironmentOptions(
                    "--disable-features=msEdgeSleepingTabs,msEdgeEfficiencyMode,CalculateNativeWinOcclusion " +
                    "--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows"
                );

                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, userDataDir, options);

                _webView = new WebView2();
                _webView.Dock = DockStyle.Fill;
                _webView.DefaultBackgroundColor = Color.FromArgb(6, 9, 16);
                _webView.Visible = false;
                this.Controls.Add(_webView);

                await _webView.EnsureCoreWebView2Async(env);

                CoreWebView2 core = _webView.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.Settings.IsPasswordAutosaveEnabled = false;

                await core.AddScriptToExecuteOnDocumentCreatedAsync("window.__IS_NATIVE_WEBVIEW2 = true;");

                core.PermissionRequested += delegate(object s, CoreWebView2PermissionRequestedEventArgs args)
                {
                    if (args.PermissionKind == CoreWebView2PermissionKind.Camera ||
                        args.PermissionKind == CoreWebView2PermissionKind.Microphone ||
                        args.PermissionKind == CoreWebView2PermissionKind.Geolocation ||
                        args.PermissionKind == CoreWebView2PermissionKind.ClipboardRead)
                    {
                        args.State = CoreWebView2PermissionState.Allow;
                    }
                };

                core.WindowCloseRequested += delegate(object s, object args)
                {
                    if (!this.IsDisposed)
                    {
                        this.BeginInvoke(new Action(delegate { this.Close(); }));
                    }
                };

                core.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs args)
                {
                    args.Handled = true;
                    try
                    {
                        if (!string.IsNullOrEmpty(args.Uri))
                        {
                            if (args.Uri.StartsWith("http://127.0.0.1", StringComparison.OrdinalIgnoreCase) ||
                                args.Uri.StartsWith("http://localhost", StringComparison.OrdinalIgnoreCase))
                            {
                                core.Navigate(args.Uri);
                            }
                            else if (args.Uri.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ||
                                     args.Uri.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
                            {
                                Process.Start(new ProcessStartInfo(args.Uri) { UseShellExecute = true });
                            }
                        }
                    }
                    catch { }
                };

                core.NavigationCompleted += delegate(object s, CoreWebView2NavigationCompletedEventArgs args)
                {
                    if (!this.IsDisposed)
                    {
                        if (_webView != null)
                        {
                            _webView.Visible = true;
                            _webView.BringToFront();
                            _webView.Focus();
                        }
                        if (_loadingPanel != null)
                        {
                            _loadingPanel.Visible = false;
                        }
                    }
                };

                core.ProcessFailed += async delegate(object s, CoreWebView2ProcessFailedEventArgs args)
                {
                    LogLauncherError("WebView2 ProcessFailed: " + args.ProcessFailedKind.ToString());
                    if (args.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited)
                    {
                        return;
                    }
                    try
                    {
                        await Task.Delay(500);
                        if (_webView != null && _webView.CoreWebView2 != null)
                        {
                            _webView.CoreWebView2.Navigate(AppUrl);
                        }
                    }
                    catch { }
                };

                core.Navigate(AppUrl);
                return true;
            }
            catch (Exception ex)
            {
                LogLauncherError("InitializeEmbeddedWebViewAsync failed: " + ex.ToString());
                return false;
            }
        }

        private void StartServerWatchdog()
        {
            _watchdogTimer = new System.Windows.Forms.Timer();
            _watchdogTimer.Interval = 15000;
            _watchdogTimer.Tick += async delegate(object s, EventArgs ev)
            {
                if (_isClosing || _isRestartingServer) return;
                _isRestartingServer = true;
                try
                {
                    bool healthy = await Task.Run(() => IsServerHealthy());
                    if (!healthy)
                    {
                        await Task.Delay(2500); // Give auto-update restart 2.5s before intervening
                        bool stillDown = await Task.Run(() => !IsServerHealthy());
                        if (stillDown && !_isClosing)
                        {
                            LogLauncherError("Watchdog detected server down; restarting server.js...");
                            bool recovered = await Task.Run(() => EnsureLocalServerRunning());
                            if (recovered && _webView != null && _webView.CoreWebView2 != null)
                            {
                                _webView.CoreWebView2.Reload();
                            }
                        }
                    }
                }
                catch { }
                finally
                {
                    _isRestartingServer = false;
                }
            };
            _watchdogTimer.Start();
        }

        private void MainAppForm_FormClosing(object sender, FormClosingEventArgs e)
        {
            _isClosing = true;
            try
            {
                if (_watchdogTimer != null)
                {
                    _watchdogTimer.Stop();
                    _watchdogTimer.Dispose();
                }
            }
            catch { }
        }

        private int GetLocalDiskBuildNumber()
        {
            try
            {
                string verPath = Path.Combine(_baseDir, "version.json");
                if (File.Exists(verPath))
                {
                    string json = File.ReadAllText(verPath);
                    Match m = Regex.Match(json, "\"build\"\\s*:\\s*(\\d+)");
                    if (m.Success)
                    {
                        return int.Parse(m.Groups[1].Value);
                    }
                }
            }
            catch { }
            return 0;
        }

        private int GetRunningServerBuildNumber()
        {
            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create(VersionUrl);
                request.Timeout = 900;
                request.ReadWriteTimeout = 900;
                request.Method = "GET";
                request.Proxy = null;
                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                using (StreamReader reader = new StreamReader(response.GetResponseStream()))
                {
                    string json = reader.ReadToEnd();
                    Match m = Regex.Match(json, "\"build\"\\s*:\\s*(\\d+)");
                    if (m.Success)
                    {
                        return int.Parse(m.Groups[1].Value);
                    }
                }
            }
            catch { }
            return 0;
        }

        private bool EnsureLocalServerRunning()
        {
            if (IsServerHealthy())
            {
                int diskBuild = GetLocalDiskBuildNumber();
                int runningBuild = GetRunningServerBuildNumber();
                if (diskBuild > 0 && runningBuild > 0 && runningBuild < diskBuild)
                {
                    LogLauncherError(string.Format("Restarting outdated running server build {0} -> {1}", runningBuild, diskBuild));
                    KillStuckNodeServers();
                    Thread.Sleep(350);
                }
                else
                {
                    return true;
                }
            }

            KillStuckNodeServers();
            Thread.Sleep(250);

            string nodeExe = FindNodeBinary(_baseDir);
            if (string.IsNullOrEmpty(nodeExe))
            {
                MessageBox.Show(
                    "\u274C \u067E\u0695\u06C6\u06AF\u0631\u0627\u0645\u06CC \u067E\u06CE\u0648\u06CC\u0633\u062A (Node.js) \u0646\u06D5\u062F\u06C6\u0632\u0631\u0627\u06CC\u06D5\u0648\u06D5!\n\n\u062A\u06A9\u0627\u06CC\u06D5 \u0641\u0627\u06CC\u0644\u06CC Setup.exe \u062F\u0627\u0628\u0645\u06D5\u0632\u0631\u06CE\u0646\u06D5\u0631\u06D5\u0648\u06D5.",
                    "\u062A\u06C6\u0645\u0627\u0631\u06CC \u062A\u0627\u0642\u06CC\u06AF\u06D5\u06A9\u0627\u0646",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
                return false;
            }

            string serverJs = Path.Combine(_baseDir, "server.js");
            if (!File.Exists(serverJs))
            {
                MessageBox.Show(
                    "\u274C \u0641\u0627\u06CC\u0644\u06CC \u0633\u06D5\u0631\u06D5\u06A9\u06CC server.js \u0646\u06D5\u062F\u06C6\u0632\u0631\u0627\u06CC\u06D5\u0648\u06D5!",
                    "\u062A\u06C6\u0645\u0627\u0631\u06CC \u062A\u0627\u0642\u06CC\u06AF\u06D5\u06A9\u0627\u0646",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return false;
            }

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = nodeExe;
            psi.Arguments = "\"" + serverJs + "\"";
            psi.WorkingDirectory = _baseDir;
            psi.CreateNoWindow = true;
            psi.WindowStyle = ProcessWindowStyle.Hidden;
            psi.UseShellExecute = false;

            _serverProcess = Process.Start(psi);

            for (int attempt = 0; attempt < 50; attempt++)
            {
                Thread.Sleep(200);
                if (IsServerHealthy())
                {
                    return true;
                }
                if (_serverProcess != null && _serverProcess.HasExited)
                {
                    if (IsServerHealthy()) return true;
                    break;
                }
            }

            LogLauncherError("Local server.js did not respond on port 3002 within timeout.");
            return IsServerHealthy();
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

        private void KillStuckNodeServers()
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
                            if (cmd.IndexOf("server.js", StringComparison.OrdinalIgnoreCase) >= 0 &&
                                cmd.IndexOf(_baseDir, StringComparison.OrdinalIgnoreCase) >= 0)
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

        private void LaunchIsolatedEdgeFallback()
        {
            try
            {
                string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                string profileDir = Path.Combine(localApp, "CarManagementSystem", "AppProfile");
                if (!Directory.Exists(profileDir)) Directory.CreateDirectory(profileDir);

                string progFiles86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
                string progFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
                string[] candidates = new string[]
                {
                    Path.Combine(progFiles86, @"Microsoft\Edge\Application\msedge.exe"),
                    Path.Combine(progFiles, @"Microsoft\Edge\Application\msedge.exe"),
                    Path.Combine(localApp, @"Microsoft\Edge\Application\msedge.exe"),
                    FindAppPathFromRegistry("msedge.exe"),
                    Path.Combine(progFiles, @"Google\Chrome\Application\chrome.exe"),
                    Path.Combine(progFiles86, @"Google\Chrome\Application\chrome.exe"),
                    FindAppPathFromRegistry("chrome.exe")
                };

                string runtimeExe = null;
                foreach (string c in candidates)
                {
                    if (!string.IsNullOrEmpty(c) && File.Exists(c)) { runtimeExe = c; break; }
                }

                if (!string.IsNullOrEmpty(runtimeExe))
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = runtimeExe;
                    psi.Arguments = string.Format(
                        "--app={0} --user-data-dir=\"{1}\" --no-first-run --no-default-browser-check --disable-extensions --disable-features=msEdgeSleepingTabs,msEdgeEfficiencyMode,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --start-maximized",
                        AppUrl,
                        profileDir
                    );
                    psi.UseShellExecute = false;
                    Process.Start(psi);
                }
                else
                {
                    Process.Start(AppUrl);
                }
            }
            catch { }
        }

        private void LogLauncherError(string message)
        {
            try
            {
                string logPath = Path.Combine(_baseDir, "launcher.log");
                File.AppendAllText(logPath, string.Format("[{0:yyyy-MM-dd HH:mm:ss}] {1}{2}", DateTime.Now, message, Environment.NewLine));
            }
            catch { }
        }
    }
}
