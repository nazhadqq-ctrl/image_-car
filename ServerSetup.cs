using System;
using System.IO;
using System.Diagnostics;
using System.Security.Principal;
using System.Windows.Forms;

namespace CarServerSetup
{
    class Program
    {
        private const string InstallDir = @"C:\CarManagementServer";
        private const string TaskName = "CarManagementServerWatchdog";
        private const string RuleSql = "CarManagement-SQL-1433";
        private const string RuleApp = "CarManagement-App-3002";
        private const string RuleHttps = "CarManagement-HTTPS-3443";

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
                    !File.Exists(Path.Combine(srcDir, "start-server-watchdog.vbs")))
                {
                    MessageBox.Show(
                        "فایلەکانی سێرڤەر (server.js یان start-server-watchdog.vbs) لەم فۆڵدەرەدا نەدۆزرانەوە.\n" +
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

                // 1. Stop any existing watchdog or node.exe running from C:\CarManagementServer
                RunHidden("powershell.exe",
                    "-NoProfile -NonInteractive -Command \"" +
                    "Get-CimInstance Win32_Process | Where-Object { " +
                    "($_.Name -eq 'wscript.exe' -and $_.CommandLine -like '*start-server-watchdog.vbs*') -or " +
                    "($_.Name -eq 'node.exe' -and $_.CommandLine -like '*CarManagementServer*') " +
                    "} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }\"");

                System.Threading.Thread.Sleep(800);

                // 2. Copy all server files to C:\CarManagementServer (excluding Server-Setup.exe itself)
                RunHidden("robocopy.exe",
                    string.Format("\"{0}\" \"{1}\" /E /IS /IT /R:2 /W:1 /XF Server-Setup.exe /NFL /NDL /NJH /NJS /nc /ns /np", srcDir, InstallDir));

                // 3. Open Windows Firewall Ports 1433 (SQL Server), 3002 (App HTTP), and 3443 (App HTTPS)
                OpenFirewallPort(RuleSql, 1433);
                OpenFirewallPort(RuleApp, 3002);
                OpenFirewallPort(RuleHttps, 3443);

                // 4. Register 24/7 Watchdog Scheduled Task at System Startup (runs as SYSTEM even before login)
                string watchdogPath = Path.Combine(InstallDir, "start-server-watchdog.vbs");
                string trCommand = string.Format("wscript.exe \\\"{0}\\\"", watchdogPath);

                RunHidden("schtasks.exe", string.Format("/Delete /TN \"{0}\" /F", TaskName));
                int taskExit = RunHidden("schtasks.exe",
                    string.Format("/Create /TN \"{0}\" /TR \"{1}\" /SC ONSTART /RU SYSTEM /RL HIGHEST /F", TaskName, trCommand));

                // 5. Start the Watchdog right now
                int runExit = -1;
                if (taskExit == 0)
                {
                    runExit = RunHidden("schtasks.exe", string.Format("/Run /TN \"{0}\"", TaskName));
                }

                if (runExit != 0)
                {
                    ProcessStartInfo vbsPsi = new ProcessStartInfo();
                    vbsPsi.FileName = "wscript.exe";
                    vbsPsi.Arguments = string.Format("\"{0}\"", watchdogPath);
                    vbsPsi.WorkingDirectory = InstallDir;
                    vbsPsi.UseShellExecute = false;
                    Process.Start(vbsPsi);
                }

                MessageBox.Show(
                    "✅ سێرڤەر بە سەرکەوتوویی دامەزرا و کەوتە کار!\n\n" +
                    "• شوێنی دامەزراندن: " + InstallDir + "\n" +
                    "• پۆرتە کراوەکانی Firewall: 1433 (SQL Server) و 3002 (App Server)\n" +
                    "• چاودێری ٢٤/٧ (Watchdog): چالاک کرا و لەگەڵ هەڵبوونی ویندۆز خۆکار دەستپێدەکات.\n\n" +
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
