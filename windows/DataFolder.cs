using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

// The only installation-specific setting is the path to the active library.
// Keep relative portability for the default folder, even after moving the EXE.
static class DataFolder
{
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    public static readonly string Default = Path.Combine(Root, "Data");
    static readonly string Link = Path.Combine(Root, ".ses-location");
    const string Database = @"Profile\EBWebView\Default\IndexedDB\https_ses.localhost_0.indexeddb.leveldb\CURRENT";
    const string Incomplete = ".ses-copying";
    static readonly StringComparison IgnoreCase = StringComparison.OrdinalIgnoreCase;

    public static bool IsLibrary(string path)
    {
        return !File.Exists(Path.Combine(path, Incomplete)) && File.Exists(Path.Combine(path, Database));
    }

    public static string Active()
    {
        if (!File.Exists(Link)) return Default;
        string path = File.ReadAllText(Link).Trim();
        if (Path.IsPathRooted(path) && IsLibrary(path)) return path;
#if SES_TEST
        throw new IOException("Missing library");
#else
        if (MessageBox.Show("The SES data folder is unavailable.\n\n" + path +
            "\n\nReconnect the drive and restart SES, or choose another existing SES data folder now.",
            "Super Emulation System", MessageBoxButtons.OKCancel, MessageBoxIcon.Warning) != DialogResult.OK) return null;
        string replacement = Pick(null);
        if (replacement == null) return null;
        if (!IsLibrary(replacement)) throw new IOException("Select the SES data folder containing Profile.");
        using (Lock(replacement)) Remember(replacement);
        return replacement;
#endif
    }

    public static string Pick(IWin32Window owner)
    {
        using (var dialog = new FolderBrowserDialog { RootFolder = Environment.SpecialFolder.Desktop, ShowNewFolderButton = true })
        {
            return dialog.ShowDialog(owner) == DialogResult.OK ? Path.GetFullPath(dialog.SelectedPath).TrimEndExceptRoot() : null;
        }
    }

    static string TrimEndExceptRoot(this string path)
    {
        return path == Path.GetPathRoot(path) ? path : path.TrimEnd('\\');
    }

    public static FileStream Lock(string path)
    {
        return File.Open(Path.Combine(path, "session.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
    }

    public static void Initialize(string path)
    {
        if (File.Exists(Path.Combine(path, Incomplete))) throw new IOException("Incomplete SES data copy.");
        string backups = Path.Combine(path, "Saves");
        Directory.CreateDirectory(backups);
        // Only the old default Data layout had a sibling Saves directory.
        if (!String.Equals(Path.GetFileName(path), "Data", IgnoreCase) || !IsLibrary(path)) return;
        string legacy = Path.Combine(Path.GetDirectoryName(path), "Saves");
        string migrated = Path.Combine(backups, ".legacy-imported");
        if (!Directory.Exists(legacy) || File.Exists(migrated)) return;
        foreach (string source in Directory.EnumerateFiles(legacy))
        {
            string name = Path.GetFileName(source);
            if (!System.Text.RegularExpressions.Regex.IsMatch(name, @"\A[a-f0-9]{64}(\.sav|-[0-3]\.ses)\z")) continue;
            string dest = Path.Combine(backups, name);
            if (File.Exists(dest)) continue;
            string temp = dest + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try { File.Copy(source, temp); File.Move(temp, dest); }
            finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        File.WriteAllText(migrated, "1");
    }

    public static bool NeedsCopy(string source, string target)
    {
        if (target.Length <= Path.GetPathRoot(target).Length ||
            (target + "\\").StartsWith(source + "\\", IgnoreCase) ||
            (source + "\\").StartsWith(target + "\\", IgnoreCase))
            throw new IOException("Choose a separate folder.");
        if (IsLibrary(target)) return false;
        if (Directory.EnumerateFileSystemEntries(target).Any(p => Path.GetFileName(p) != "session.lock"))
            throw new IOException("Folder is not empty.");
        return true;
    }

    static void CopyTree(string source, string dest)
    {
        if ((File.GetAttributes(source) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("Cannot copy a linked directory.");
        Directory.CreateDirectory(dest);
        foreach (string entry in Directory.EnumerateFileSystemEntries(source))
        {
            FileAttributes attrs = File.GetAttributes(entry);
            if ((attrs & FileAttributes.ReparsePoint) != 0) throw new IOException("Cannot copy linked files.");
            string name = Path.GetFileName(entry);
            string output = Path.Combine(dest, name);
            if ((attrs & FileAttributes.Directory) != 0) CopyTree(entry, output);
            else File.Copy(entry, output);
        }
    }

    public static void Activate(string source, string target, bool copy)
    {
        using (Lock(target))
        {
            if (NeedsCopy(source, target) != copy) throw new IOException("Folder contents changed.");
            if (copy)
            {
                if (!IsLibrary(source)) throw new IOException("No SES library found.");
                string marker = Path.Combine(target, Incomplete);
                using (File.Create(marker)) { }
                foreach (string name in new[] { "Profile", "Saves" })
                    CopyTree(Path.Combine(source, name), Path.Combine(target, name));
                string display = Path.Combine(source, "display.txt");
                if (File.Exists(display)) File.Copy(display, Path.Combine(target, "display.txt"));
                if (!File.Exists(Path.Combine(target, Database))) throw new IOException("Incomplete copy.");
                File.Delete(marker);
            }
            Remember(target);
        }
    }

    static void Remember(string path)
    {
        if (String.Equals(path, Default, IgnoreCase)) { File.Delete(Link); return; }
        string temp = Link + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllText(temp, path);
            if (File.Exists(Link)) File.Replace(temp, Link, null);
            else File.Move(temp, Link);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
}

sealed partial class ConsoleWindow
{
    string choice;
    bool copying, switching;
    public bool Reopen { get; private set; }

    void SelectFolder(string path)
    {
        choice = null;
        if (path == null) return;
        copying = DataFolder.NeedsCopy(dataPath, path);
        choice = path;
        view.CoreWebView2.PostWebMessageAsString((copying ? "data-copy|" : "data-link|") + path);
    }

    async void ChangeFolder(string status)
    {
        if (choice == null || switching) return;
        switching = true;
        SaveDisplay();
        try
        {
            // IndexedDB must be completely closed before copying its files.
            var browser = Process.GetProcessById((int)view.CoreWebView2.BrowserProcessId);
            var label = new Label { Text = status, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter,
                ForeColor = Color.FromArgb(23, 41, 68), Font = new Font("Segoe UI", 18, FontStyle.Bold) };
            Controls.Add(label);
            label.BringToFront();
            Controls.Add(new ProgressBar { Dock = DockStyle.Bottom, Style = ProgressBarStyle.Marquee, Height = 8 });
            view.Dispose();
            using (browser)
            {
                await Task.Run(delegate {
                    if (!browser.WaitForExit(20000)) throw new IOException("The profile is still in use.");
                    DataFolder.Activate(dataPath, choice, copying);
                });
            }
        }
        catch (Exception e)
        {
#if SES_TEST
            Launcher.Fail(e);
#else
            MessageBox.Show(this, "SES could not switch folders. Your original data is unchanged.\n\n" + e.Message,
                "Super Emulation System", MessageBoxButtons.OK, MessageBoxIcon.Warning);
#endif
        }
        Reopen = true;
        FinishClose();
    }
}
