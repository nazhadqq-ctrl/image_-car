using System;
using System.IO;
using System.Diagnostics;
using System.Security.Principal;
using System.ServiceProcess;
using System.Windows.Forms;

namespace CarServerSetup
{
    class Program
    {
        private const string InstallDir = @"C:\CarManagementServer";
        private const string ServiceName = "CarManagementServer";
        private const string OldTaskName = "CarManagementServerWatchdog";
        private const string RuleSql = "CarManagement-SQL-1433";
        private const string RuleApp = "CarManagement-App-3002";
        private const string RuleHttps = "CarManagement-HTTPS-3443";
        private const string RuleNodeExe = "CarManagement-NodeExe";

        [STAThread]
        static void Main(string[] args)
        {
            try
            {
                if (!IsAdministrator())
                {
                    RelaunchAsAdministrator();
                    return;
                }

                string srcDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
                if (!File.Exists(Path.Combine(srcDir, "server.js")) ||
                    !File.Exists(Path.Combine(srcDir, "CarManagementService.exe")))
                {
                    MessageBox.Show(
                        "فایلەکانی سێرڤەر (server.js یان CarManagementService.exe) لەم فۆڵدەرەدا نەدۆزرانەوە.\n" +
                        "تکایە هەموو فایلەکانی ناو Car-Management-Server-Setup.zip دەربهێنە (Extract) و دووبارە Server-Setup.exe بکەرەوە.",
                        "هەڵەی سێتەپی سێرڤەر",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                if (!Directory.Exists(InstallDir))
                {
                    Directory.CreateDirectory(InstallDir);
                }

                // 1. Remove legacy Scheduled Task (if any) and stop existing service/processes
                RunHidden("schtasks.exe", string.Format("/Delete /TN \"{0}\" /F", OldTaskName));
                RunHidden("sc.exe", string.Format("stop \"{0}\"", ServiceName));
                System.Threading.Thread.Sleep(1000);
                RunHidden("sc.exe", string.Format("delete \"{0}\"", ServiceName));
                System.Threading.Thread.Sleep(500);

                RunHidden("powershell.exe",
                    "-NoProfile -NonInteractive -Command \"" +
                    "Get-CimInstance Win32_Process | Where-Object { " +
                    "($_.Name -eq 'wscript.exe' -and $_.CommandLine -like '*start-server-watchdog.vbs*') -or " +
                    "($_.Name -eq 'CarManagementService.exe') -or " +
                    "($_.Name -eq 'node.exe' -and $_.CommandLine -like '*CarManagementServer*') " +
                    "} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }\"");

                System.Threading.Thread.Sleep(800);

                // 2. Copy all server files to C:\CarManagementServer (excluding Server-Setup.exe itself)
                RunHidden("robocopy.exe",
                    string.Format("\"{0}\" \"{1}\" /E /IS /IT /R:2 /W:1 /XF Server-Setup.exe /NFL /NDL /NJH /NJS /nc /ns /np", srcDir, InstallDir));

                // 3. Ensure SQL Server services are set to Automatic startup and running (Port 1433)
                EnsureSqlServerAutoStart();

                // 4. Open Windows Firewall Ports 1433 (SQL Server), 3002 (App HTTP), 3443 (App HTTPS) & node.exe
                OpenFirewallPort(RuleSql, 1433);
                OpenFirewallPort(RuleApp, 3002);
                OpenFirewallPort(RuleHttps, 3443);

                string nodeExePath = Path.Combine(InstallDir, "bin", "node.exe");
                if (File.Exists(nodeExePath))
                {
                    RunHidden("netsh.exe", string.Format("advfirewall firewall delete rule name=\"{0}\"", RuleNodeExe));
                    RunHidden("netsh.exe", string.Format("advfirewall firewall add rule name=\"{0}\" dir=in action=allow program=\"{1}\" enable=yes profile=any", RuleNodeExe, nodeExePath));
                }

                // 5. Install and Start Native Windows Service (runs 24/7 automatically at boot before login)
                string serviceExePath = Path.Combine(InstallDir, "CarManagementService.exe");
                int createExit = RunHidden("sc.exe",
                    string.Format("create \"{0}\" binPath= \"\\\"{1}\\\"\" start= auto depend= Tcpip DisplayName= \"Car Management Server (Port 3002)\"",
                    ServiceName, serviceExePath));

                if (createExit != 0)
                {
                    throw new Exception("Failed to create Windows Service (sc create exit code: " + createExit + ")");
                }

                RunHidden("sc.exe",
                    string.Format("description \"{0}\" \"24/7 Background Server for Car Management System (Ports 3002 & 3443)\"", ServiceName));

                // Auto-restart after 5 seconds on any failure (forever)
                RunHidden("sc.exe",
                    string.Format("failure \"{0}\" reset= 0 actions= restart/5000/restart/5000/restart/5000", ServiceName));

                int startExit = RunHidden("sc.exe", string.Format("start \"{0}\"", ServiceName));
                bool isRunning = WaitForServiceRunning(ServiceName, 10000);

                if (!isRunning)
                {
                    throw new Exception("Windows Service was created but did not reach RUNNING state (sc start exit code: " + startExit + ").");
                }

                MessageBox.Show(
                    "✅ سێرڤەر بە سەرکەوتوویی وەک Windows Service دامەزرا و کەوتە کار!\n\n" +
                    "• شوێنی دامەزراندن: " + InstallDir + "\n" +
                    "• خزمەتگوزاری سێرڤەر: " + ServiceName + " (Automatic + Auto-Restart)\n" +
                    "• SQL Server (1433): چێک کرا و لەسەر Automatic دانرا\n" +
                    "• پۆرتە کراوەکانی Firewall: 1433 (SQL), 3002 (HTTP), 3443 (HTTPS)\n\n" +
                    "لەمەودوا هەر کاتێک سێرڤەر بکوژێتەوە و هەڵببێتەوە، پۆرتەکانی 1433 و 3002 بە شێوەی خۆکار دەکەونەوە کار.\n" +
                    "ناونیشانی ناوخۆیی: http://localhost:3002",
                    "سێتەپی سێرڤەر — تۆماری تاقیگەکان",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "❌ هەڵە ڕوویدا لە کاتی دامەزراندنی سێرڤەردا:\n\n" + ex.Message,
                    "هەڵەی سێتەپی سێرڤەر",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static void EnsureSqlServerAutoStart()
        {
            try
            {
                ServiceController[] services = ServiceController.GetServices();
                foreach (ServiceController svc in services)
                {
                    string name = svc.ServiceName;
                    if (name.Equals("MSSQLSERVER", StringComparison.OrdinalIgnoreCase) ||
                        name.StartsWith("MSSQL$", StringComparison.OrdinalIgnoreCase) ||
                        name.Equals("SQLBrowser", StringComparison.OrdinalIgnoreCase))
                    {
                        RunHidden("sc.exe", string.Format("config \"{0}\" start= auto", name));
                        if (svc.Status != ServiceControllerStatus.Running &&
                            svc.Status != ServiceControllerStatus.StartPending)
                        {
                            RunHidden("sc.exe", string.Format("start \"{0}\"", name));
                        }
                    }
                }
            }
            catch { }
        }

        private static bool WaitForServiceRunning(string serviceName, int timeoutMs)
        {
            int elapsed = 0;
            while (elapsed < timeoutMs)
            {
                try
                {
                    using (ServiceController sc = new ServiceController(serviceName))
                    {
                        if (sc.Status == ServiceControllerStatus.Running)
                            return true;
                    }
                }
                catch { }
                System.Threading.Thread.Sleep(500);
                elapsed += 500;
            }
            return false;
        }

        private static bool IsAdministrator()
        {
            using (WindowsIdentity identity = WindowsIdentity.GetCurrent())
            {
                WindowsPrincipal principal = new WindowsPrincipal(identity);
                return principal.IsInRole(WindowsBuiltInRole.Administrator);
            }
        }

        private static void RelaunchAsAdministrator()
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = Process.GetCurrentProcess().MainModule.FileName;
                psi.UseShellExecute = true;
                psi.Verb = "runas";
                Process.Start(psi);
            }
            catch
            {
                MessageBox.Show(
                    "بۆ کردنەوەی پۆرتەکانی 1433 و 3002 لە Firewall و دامەزراندنی خزمەتگوزاری سێرڤەر، پێویستە مۆڵەتی Administrator بدرێت.",
                    "مۆڵەتی Administrator پێویستە",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
            }
        }

        private static void OpenFirewallPort(string ruleName, int port)
        {
            RunHidden("netsh.exe", string.Format("advfirewall firewall delete rule name=\"{0}\"", ruleName));
            RunHidden("netsh.exe",
                string.Format("advfirewall firewall add rule name=\"{0}\" dir=in action=allow protocol=TCP localport={1} profile=any", ruleName, port));
        }

        private static int RunHidden(string fileName, string arguments)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = fileName;
                psi.Arguments = arguments;
                psi.WindowStyle = ProcessWindowStyle.Hidden;
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                using (Process p = Process.Start(psi))
                {
                    p.WaitForExit(15000);
                    return p.ExitCode;
                }
            }
            catch
            {
                return -1;
            }
        }
    }
}
