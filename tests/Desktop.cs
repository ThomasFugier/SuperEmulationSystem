using System;
using System.IO;
using System.Threading.Tasks;

// Compiled only for a separate, disposable test installation.
sealed partial class ConsoleWindow
{
    async Task WaitFor(string condition)
    {
        for (int i = 0; i < 80; ++i)
        {
            if (await view.CoreWebView2.ExecuteScriptAsync("!!(" + condition + ")") == "true") return;
            await Task.Delay(150);
        }
        throw new Exception("Timed out waiting for " + condition + " " +
            await view.CoreWebView2.ExecuteScriptAsync("(document.hidden?'[window covered] ':'')+document.body.innerText.slice(0,200)"));
    }

    bool crashed;

    async void RunTests()
    {
        try
        {
            string[] args = Environment.GetCommandLineArgs();
            string log = Path.Combine(root, "test.log");
            if (!crashed && File.Exists(log))
            {
                // Kill the page once. The window must bring it back by itself.
                crashed = true;
                await WaitFor("!$('splash') && !busy");
                var ignored = view.CoreWebView2.CallDevToolsProtocolMethodAsync("Page.crash", "{}");
                return;
            }
            if (crashed) File.AppendAllText(log, "Recover from an engine crash OK\n");
            string reconnect = Path.Combine(root, "reconnect.txt");
            if (dataPath == DataFolder.Default && (File.Exists(log) || File.Exists(reconnect)))
            {
                bool newInstall = File.Exists(reconnect);
                await WaitFor("!$('splash') && !busy && library.length === " + (newInstall ? "0" : "1"));
                string target = newInstall ? File.ReadAllText(reconnect) : Path.Combine(root, "SES Library é");
                if (!newInstall)
                {
                    if (!File.Exists(Path.Combine(SavesPath, new string('a',64)+".sav"))) throw new Exception("Legacy backup was not migrated");
                    Directory.CreateDirectory(target);
                    try { DataFolder.NeedsCopy(dataPath, Path.Combine(root, "System")); throw new Exception("Unrelated directory accepted"); }
                    catch (IOException) { }
                    try { DataFolder.NeedsCopy(dataPath, Path.Combine(dataPath, "Nested")); throw new Exception("Nested directory accepted"); }
                    catch (IOException) { }
                    await view.CoreWebView2.ExecuteScriptAsync("launch(selected());insertion?.clip()");
                    await WaitFor("playing && current.frame > 4 && !busy");
                    await view.CoreWebView2.ExecuteScriptAsync("home()");
                    await WaitFor("!playing && !flight && !busy");
                }
                await view.CoreWebView2.ExecuteScriptAsync("show('settings');act('data')");
                await WaitFor("modal.folder && document.querySelector('.dataPath').textContent.length > 0");
                SelectFolder(target);
                await WaitFor("modal && modal.folderChange && modal.folderChange.copy === " + (newInstall ? "false" : "true"));
                File.AppendAllText(log, newInstall ? "Reconnect existing data OK\n" : "Copy active library OK\n");
                await view.CoreWebView2.ExecuteScriptAsync("act('data-confirm')");
                return;
            }
            if (!File.Exists(log))
            {
                if (FormBorderStyle != System.Windows.Forms.FormBorderStyle.None) throw new Exception("Expected fullscreen by default");
                await WaitFor("document.querySelector('.welcome') && desktop && library.length === 0");
                await view.CoreWebView2.ExecuteScriptAsync("fullscreen()");
                await WaitFor("!document.getElementById('splash')");
                for (int i = 0; i < 30 && FormBorderStyle == System.Windows.Forms.FormBorderStyle.None; ++i)
                    await Task.Delay(100);
                if (FormBorderStyle == System.Windows.Forms.FormBorderStyle.None) throw new Exception("Cannot leave fullscreen");
                using (var stream = File.Create(Path.Combine(root,"welcome.png")))
                    await view.CoreWebView2.CapturePreviewAsync(Microsoft.Web.WebView2.Core.CoreWebView2CapturePreviewImageFormat.Png, stream);
                // An in-memory blank CPU loop for CI. No game files are stored in the repository.
                byte[] bytes = new byte[32768];
                bytes[0] = 0xfe; bytes[1] = 0xff; bytes[2] = 0xff; bytes[3] = 0xea; bytes[178] = 0x96;
                string payload = Convert.ToBase64String(args.Length > 1 ? File.ReadAllBytes(args[1]) : bytes);
                await view.CoreWebView2.ExecuteScriptAsync("prefs.online=false;remember();ingest([new File([decode('" + payload + "')],'Test.gba')])");
                await WaitFor("!busy && library.length === 1 && selected().system === 'gba'");
                File.WriteAllText(log, "Empty library and GBA import OK\n");
            }
            else
            {
                if (FormBorderStyle == System.Windows.Forms.FormBorderStyle.None) throw new Exception("Window mode was not restored");
                await WaitFor("document.querySelector('#receiver') && selected().slots[0] && selected().slots[1] && !prefs.online");
                if (dataPath == DataFolder.Default) throw new Exception("Custom location not active");
                File.AppendAllText(log, "Profile persistence and auto-save OK\n");
            }
            await view.CoreWebView2.ExecuteScriptAsync("openSpace()");
            await WaitFor("spaceFree > 0 && selected().size > 0 && !measuring");
            await view.CoreWebView2.ExecuteScriptAsync("show()");
            await view.CoreWebView2.ExecuteScriptAsync("launch(selected());insertion?.clip()");
            await WaitFor("playing && !busy && current.core && current.frame > 4");
            await view.CoreWebView2.ExecuteScriptAsync("checkpoint(1)");
            await WaitFor("selected().slots[1]");
            for (int i = 0; i < 40 && Directory.GetFiles(SavesPath,"*-1.ses").Length == 0; ++i)
                await Task.Delay(100);
            if (Directory.GetFiles(SavesPath,"*-1.ses").Length == 0) throw new Exception("No slot on disk");
            File.AppendAllText(log, "Emulation and save to disk OK\n");
            await view.CoreWebView2.ExecuteScriptAsync("home();act('eject')");
            await WaitFor("modal && modal.eject && !modal.quit");
            await view.CoreWebView2.ExecuteScriptAsync("act('eject-confirm')");
            await WaitFor("!busy && !current && !playing && !modal && $('dock').hidden && !$('shell').inert && $('heroCart')");
            await view.CoreWebView2.ExecuteScriptAsync("act('launch');insertion?.clip()");
            await WaitFor("playing && !busy && current.frame > 4");
            File.AppendAllText(log, "Eject and relaunch in the same window OK\n");
            Close();
            await WaitFor("modal && modal.eject && !playing");
            await view.CoreWebView2.ExecuteScriptAsync("act('close')");
            await WaitFor("!modal && current && !playing");
            Close();
            await WaitFor("modal && modal.eject");
            await view.CoreWebView2.ExecuteScriptAsync("act('eject-confirm')");
        }
        catch (Exception e) { Launcher.Fail(e); FinishClose(); }
    }
}
