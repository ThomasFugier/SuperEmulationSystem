using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

sealed partial class ConsoleWindow : Form
{
    const string Home = "https://ses.localhost/";
    readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    readonly WebView2 view = new WebView2();
    bool ready, allowClose;
    Rectangle windowBounds;
    bool wasMaximized;
    readonly string dataPath;
    string DisplayPath { get { return Path.Combine(dataPath, "display.txt"); } }
    string SavesPath { get { return Path.Combine(dataPath, "Saves"); } }
    FileStream profileLock;
    readonly Timer closeWatch = new Timer { Interval = 5000 };
    DateTime lastCrash = DateTime.MinValue;

    [DllImport("kernel32.dll")]
    static extern uint SetThreadExecutionState(uint flags);

    [DllImport("user32.dll")]
    static extern bool SetForegroundWindow(IntPtr window);

    public ConsoleWindow(string path)
    {
        dataPath = path;
        Text = "Super Emulation System";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        view.DefaultBackgroundColor = BackColor = Color.FromArgb(241, 247, 250);
        StartPosition = FormStartPosition.Manual;
        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        MinimumSize = new Size(Math.Min(800, area.Width), Math.Min(540, area.Height));
        ClientSize = new Size(Math.Min(1280, area.Width * 9 / 10), Math.Min(720, area.Height * 9 / 10));
        Location = new Point(area.Left + (area.Width - Width) / 2, area.Top + (area.Height - Height) / 2);
        RestoreDisplay();
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        closeWatch.Tick += delegate { closeWatch.Stop(); OfferForcedExit(); };
        SystemEvents.DisplaySettingsChanged += FitDisplay;
        FormClosed += delegate
        {
            SystemEvents.DisplaySettingsChanged -= FitDisplay;
            closeWatch.Dispose();
            KeepAwake(false);
            view.Dispose();
            if (profileLock != null) profileLock.Dispose();
        };
    }

    // Follow a resolution change or a move to another display, such as docking to a TV.
    void FitDisplay(object sender, EventArgs e)
    {
        if (FormBorderStyle == FormBorderStyle.None && WindowState == FormWindowState.Normal)
            Bounds = Screen.FromHandle(Handle).Bounds;
    }

    // Controller input alone does not stop Windows from turning the display off.
    static void KeepAwake(bool on)
    {
        SetThreadExecutionState(on ? 0x80000003u : 0x80000000u);
    }

    static bool ShowRunningCopy()
    {
        using (var self = System.Diagnostics.Process.GetCurrentProcess())
            foreach (var other in System.Diagnostics.Process.GetProcessesByName(self.ProcessName))
                using (other)
                    if (other.Id != self.Id && other.MainWindowHandle != IntPtr.Zero)
                        return SetForegroundWindow(other.MainWindowHandle);
        return false;
    }

    // The page did not answer. The player decides, and the last saves stay on disk.
    void OfferForcedExit()
    {
#if !SES_TEST
        if (allowClose || MessageBox.Show(this, "SES is not responding.\n\nClose it anyway? Progress since the last automatic save may be lost.",
            Text, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
#endif
        FinishClose();
    }

    void EngineFailed(object sender, CoreWebView2ProcessFailedEventArgs e)
    {
        bool page = e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited;
        if (!page && e.ProcessFailedKind != CoreWebView2ProcessFailedKind.BrowserProcessExited) return;
        if (allowClose || switching) return;
        // Nothing can answer a close request until the page is back.
        ready = false;
        closeWatch.Stop();
        KeepAwake(false);
        bool again = DateTime.UtcNow - lastCrash < TimeSpan.FromMinutes(1);
        lastCrash = DateTime.UtcNow;
        BeginInvoke(new Action(delegate {
            if (page && !again) { view.CoreWebView2.Reload(); return; }
#if !SES_TEST
            Reopen = MessageBox.Show(this, "SES stopped unexpectedly. Your last automatic save is kept.\n\nRestart now?",
                Text, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes;
#endif
            FinishClose();
        }));
    }

    protected override async void OnShown(EventArgs args)
    {
        base.OnShown(args);
        try
        {
#if SES_TEST
            ShowInTaskbar = false;
#endif
            Directory.CreateDirectory(dataPath);
            try { profileLock = DataFolder.Lock(dataPath); }
            catch (IOException)
            {
                // SES is already open with this library.
                if (!ShowRunningCopy()) throw;
                FinishClose();
                return;
            }
            DataFolder.Initialize(dataPath);
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(dataPath, "Profile"));
            await view.EnsureCoreWebView2Async(env);
            var core = view.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.AddWebResourceRequestedFilter(Home + "*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += delegate(object sender, CoreWebView2WebResourceRequestedEventArgs e)
            {
                if (e.Request.Uri == Home)
                    e.Response = env.CreateWebResourceResponse(Assembly.GetExecutingAssembly().GetManifestResourceStream("SES.html"),
                        200, "OK", "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
                else e.Response = env.CreateWebResourceResponse(null, 404, "Not Found", "");
            };
            core.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) { e.Cancel = e.Uri != Home; };
            core.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs e) { e.Handled = true; };
            core.WebMessageReceived += Message;
            core.ProcessFailed += EngineFailed;
            core.NavigationCompleted += delegate(object sender, CoreWebView2NavigationCompletedEventArgs e)
            {
                if (!e.IsSuccess) { Launcher.Fail(new IOException(e.WebErrorStatus.ToString())); FinishClose(); return; }
                ready = true;
#if SES_TEST
                RunTests();
#else
                view.Focus();
#endif
            };
            core.Navigate(Home);
        }
        catch (Exception e) { Launcher.Fail(e); FinishClose(); }
    }

    // Choose the correct bounds before Windows paints the first frame.
    void RestoreDisplay()
    {
        string mode = "fullscreen";
        try
        {
            if (File.Exists(DisplayPath)) mode = File.ReadAllText(DisplayPath).Trim();
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        if (mode == "maximized") WindowState = FormWindowState.Maximized;
        else if (mode != "windowed") ToggleFullscreen();
    }

    void SaveDisplay()
    {
        if (profileLock == null) return;
        string mode = FormBorderStyle == FormBorderStyle.None ? "fullscreen" :
            WindowState == FormWindowState.Maximized ? "maximized" : "windowed";
        try { File.WriteAllText(DisplayPath, mode); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }

    void ToggleFullscreen()
    {
        if (FormBorderStyle == FormBorderStyle.None)
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = windowBounds;
            if (wasMaximized) WindowState = FormWindowState.Maximized;
        }
        else
        {
            wasMaximized = WindowState == FormWindowState.Maximized;
            windowBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            Rectangle screen = Screen.FromRectangle(windowBounds).Bounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen;
        }
    }

    void Message(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (e.Source != Home) return;
        string request = null;
        try
        {
            string message = e.TryGetWebMessageAsString();
            if (switching) return;
            if (message == "data-info") { view.CoreWebView2.PostWebMessageAsString("data-path|" + dataPath); return; }
            if (message == "space-info")
            {
                // Network folders have no drive letter. The page then omits the free space.
                try { view.CoreWebView2.PostWebMessageAsString("space|" + new DriveInfo(Path.GetPathRoot(dataPath)).AvailableFreeSpace); }
                catch (Exception) { }
                return;
            }
            if (message == "data-pick" || message == "data-open")
            {
                BeginInvoke(new Action(delegate {
                    try
                    {
                        if (message == "data-pick") SelectFolder(DataFolder.Pick(this));
                        else System.Diagnostics.Process.Start("explorer.exe", "\"" + dataPath + "\"");
                    }
                    catch (Exception) { view.CoreWebView2.PostWebMessageAsString("data-error"); }
                }));
                return;
            }
            if (message.StartsWith("data-apply|", StringComparison.Ordinal) && choice != null && message.Length < 256)
            {
                BeginInvoke(new Action(delegate { ChangeFolder(message.Substring(11)); }));
                return;
            }
            if (message == "awake|1" || message == "awake|0") { KeepAwake(message == "awake|1"); return; }
            if (message == "closing-ack") { closeWatch.Stop(); return; }
            if (message == "fullscreen") { ToggleFullscreen(); SaveDisplay(); return; }
            if (message == "closed" && !allowClose) { BeginInvoke(new Action(FinishClose)); return; }
            if (!message.StartsWith("save|", StringComparison.Ordinal) || message.Length > 26 * 1024 * 1024) return;
            int separator = message.IndexOf('|', 5);
            if (separator < 0) return;
            string name = message.Substring(5, separator - 5);
            if (!Regex.IsMatch(name, @"\A[a-f0-9]{64}(\.sav|-[0-3]\.ses)\z")) return;
            int payload = message.IndexOf('|', separator + 1);
            if (payload < 0) return;
            request = message.Substring(separator + 1, payload - separator - 1);
            if (!Regex.IsMatch(request, @"\A[0-9]{1,15}\z")) return;
            byte[] data = Convert.FromBase64String(message.Substring(payload + 1));
            string target = Path.Combine(SavesPath, name);
            string tmp = target + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                using (var file = File.Create(tmp))
                {
                    file.Write(data, 0, data.Length);
                    file.Flush(true);
                }
                if (File.Exists(target)) File.Replace(tmp, target, null);
                else File.Move(tmp, target);
            }
            finally { if (File.Exists(tmp)) File.Delete(tmp); }
            view.CoreWebView2.PostWebMessageAsString("saved|" + request);
        }
        catch (Exception) { view.CoreWebView2.PostWebMessageAsString("disk-error|" + request); }
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        SaveDisplay();
        base.OnFormClosing(e);
        if (!ready || allowClose || e.CloseReason == CloseReason.WindowsShutDown) return;
        e.Cancel = true;
        if (switching) return;
        // A user prompt or a slow save must never be treated as approval to exit.
        try { view.CoreWebView2.PostWebMessageAsString("closing"); closeWatch.Start(); }
        catch (InvalidOperationException) { e.Cancel = false; }
    }

    void FinishClose()
    {
        allowClose = true;
        Close();
    }
}
