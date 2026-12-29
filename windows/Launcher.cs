using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;

[assembly: AssemblyTitle("Super Emulation System")]
[assembly: AssemblyProduct("Super Emulation System")]

static class Launcher
{
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    static extern bool SetDllDirectory(string path);

    [DllImport("user32.dll")]
    static extern bool SetProcessDpiAwarenessContext(IntPtr context);

    [STAThread]
    static void Main()
    {
        try
        {
            SetProcessDpiAwarenessContext(new IntPtr(-4));
            string system = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "System");
            if (!SetDllDirectory(system)) throw new IOException("Cannot open the System folder.");
            AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs args)
            {
                string name = new AssemblyName(args.Name).Name;
                if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
                // Files extracted from a downloaded ZIP keep Windows' internet mark, and LoadFrom rejects them.
                return Assembly.UnsafeLoadFrom(Path.Combine(system, name + ".dll"));
            };
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Run();
        }
        catch (Exception e) { Fail(e); }
    }

    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run()
    {
        while (true)
        {
            string path = DataFolder.Active();
            if (path == null) return;
            using (var window = new ConsoleWindow(path))
            {
                Application.Run(window);
                if (!window.Reopen || Environment.ExitCode != 0) return;
            }
        }
    }

    public static void Fail(Exception e)
    {
        Environment.ExitCode = 1;
#if SES_TEST
        File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "test.log"), e.ToString());
#else
        MessageBox.Show("Extract the entire ZIP into a writable folder and make sure Microsoft Edge WebView2 Runtime is installed.\n\n" + e.Message,
            "Super Emulation System", MessageBoxButtons.OK, MessageBoxIcon.Error);
#endif
    }
}
