using System;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace CarSingleInstaller
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new InstallerForm());
        }
    }

    public class InstallerForm : Form
    {
        private Label _statusLabel;

        public InstallerForm()
        {
            this.Text = "\u062A\u06C6\u0645\u0627\u0631\u06CC \u062A\u0627\u0642\u06CC\u06AF\u06D5\u06A9\u0627\u0646 \u2014 Setup";
            this.Size = new Size(460, 180);
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Color.FromArgb(15, 23, 42);

            try { this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            Label title = new Label();
            title.Text = "\uD83D\uDE97 \u062F\u0627\u0645\u06D5\u0632\u0631\u0627\u0646\u062F\u0646\u06CC \u062A\u06C6\u0645\u0627\u0631\u06CC \u062A\u0627\u0642\u06CC\u06AF\u06D5\u06A9\u0627\u0646";
            title.ForeColor = Color.FromArgb(56, 189, 248);
            title.Font = new Font("Segoe UI", 14, FontStyle.Bold);
            title.TextAlign = ContentAlignment.MiddleCenter;
            title.Dock = DockStyle.Top;
            title.Height = 60;

            _statusLabel = new Label();
            _statusLabel.Text = "\u23F3 \u0686\u0627\u0648\u06D5\u0695\u0648\u0627\u0646 \u0628\u06D5... \u0626\u0627\u0645\u0627\u062F\u06D5\u06A9\u0631\u062F\u0646\u06CC \u0641\u0627\u06CC\u0644\u06D5\u06A9\u0627\u0646...";
            _statusLabel.ForeColor = Color.FromArgb(226, 232, 240);
            _statusLabel.Font = new Font("Segoe UI", 10.5f, FontStyle.Regular);
            _statusLabel.TextAlign = ContentAlignment.MiddleCenter;
            _statusLabel.Dock = DockStyle.Fill;

            this.Controls.Add(_statusLabel);
            this.Controls.Add(title);
            this.Load += InstallerForm_Load;
        }

        private void SetStatus(string text)
        {
            if (this.IsDisposed) return;
            if (this.InvokeRequired)
            {
                try { this.BeginInvoke(new Action<string>(SetStatus), text); } catch { }
                return;
            }
            _statusLabel.Text = text;
        }

        private async void InstallerForm_Load(object sender, EventArgs e)
        {
            string tempRoot = Path.Combine(Path.GetTempPath(), "CarMgmtSetup_" + Guid.NewGuid().ToString("N").Substring(0, 8));
            try
            {
                await Task.Run(() =>
                {
                    Directory.CreateDirectory(tempRoot);
                    string zipPath = Path.Combine(tempRoot, "payload.zip");
                    string extractDir = Path.Combine(tempRoot, "app");
                    Directory.CreateDirectory(extractDir);

                    SetStatus("\uD83D\uDCE6 \u06A9\u0631\u062F\u0646\u06D5\u0648\u06D5\u06CC \u067E\u0627\u06A9\u06CE\u062C\u06CC \u0628\u06D5\u0631\u0646\u0627\u0645\u06D5...");
                    using (Stream resStream = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
                    {
                        if (resStream == null)
                        {
                            throw new Exception("Embedded payload.zip resource not found.");
                        }
                        using (FileStream fs = File.Create(zipPath))
                        {
                            resStream.CopyTo(fs);
                        }
                    }

                    ZipFile.ExtractToDirectory(zipPath, extractDir);
                    try { File.Delete(zipPath); } catch { }

                    SetStatus("\u2699\uFE0F \u062F\u0627\u0645\u06D5\u0632\u0631\u0627\u0646\u062F\u0646 \u0644\u06D5\u0633\u06D5\u0631 \u0626\u0627\u0645\u06CE\u0631\u06D5\u06A9\u06D5...");
                    string setupExe = Path.Combine(extractDir, "Setup.exe");
                    if (!File.Exists(setupExe))
                    {
                        throw new Exception("Setup.exe not found inside package.");
                    }

                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = setupExe;
                    psi.WorkingDirectory = extractDir;
                    psi.UseShellExecute = true;
                    using (Process p = Process.Start(psi))
                    {
                        if (p != null) p.WaitForExit();
                    }
                });
            }
            catch (Exception ex)
            {
                MessageBox.Show("Setup error: " + ex.Message, "Installer Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            finally
            {
                try { if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, true); } catch { }
                this.Close();
            }
        }
    }
}
