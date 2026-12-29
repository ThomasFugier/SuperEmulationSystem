# Super Emulation System

A Windows x64 emulator for Game Boy, Game Boy Color, Game Boy Advance and Nintendo 64. Use a keyboard or an Xbox controller. The interface supports English, French, Japanese, German, Italian and Spanish.

[Download the Windows ZIP](https://github.com/ThomasFugier/SuperEmulationSystem/archive/refs/heads/Product.zip)

## Play

On `main`, run **Super Emulation System.exe** directly from the repository root. No build or branch switch is needed. Close the app before pulling updates. Both branches use the same local `Data` and `Saves` folders in a shared checkout.

To install from the Windows ZIP, follow these steps.

1. Extract the entire ZIP into a writable folder on Windows 10 or 11. Keep the System folder beside the executable.
2. Run **Super Emulation System.exe**. The app needs the Microsoft Edge WebView2 Runtime and .NET Framework 4.8.
3. Select **Add games**, choose your own files or drop them into the window. Supported extensions are .gb, .gbc, .gba, .z64, .v64 and .n64. The library starts empty.

Windows opens fullscreen the first time and remembers fullscreen, windowed or maximized mode in `Data/display.txt`. Press **F** or use the fullscreen button to switch. Skip the startup animation with **Enter**, **A** on the controller, or a click.

In **Games**, press **L** on the keyboard or **X** on the controller to switch between cartridges and the grid. **Page Up / Page Down** or **LT / RT** cycle through systems and favorites. Each collection remembers its last selection. Use the arrows, D-pad or left stick to browse, then **Enter** or **A** to play. Press **/** to search, or **M** or **View** to manage the selected game. You can also right-click a cover in the grid.

Select **Edit**, press **C** or hold **X** on your controller to customize a game. Choose a shell color, rename the game or pick a PNG, JPEG or WebP cover. Drag the artwork and use the mouse wheel to zoom. On a controller, use the right stick to move the image and **LT / RT** to zoom. You can also choose **Move** and use the D-pad or left stick. Press **Y** or **Ctrl + S** to save. Changes stay with your local library.

Press **Esc** or **Y** to pause and go home. The cartridge stays in the slot while you browse. The paused game stays centred behind the menu at 94% of its playing size. A WebGL shader gradually softens the picture, with a simpler blur on systems without WebGL 2. Select the picture or the inserted cartridge to resume. The game and audio remain paused during the preview. Turn off **Menu animations** in Settings or enable reduced motion in Windows to skip the menu effects and transitions. **V** or **X** switches between the game and the 3D view. Open **Settings → Controls** for the selected console. On N64, LT is Z and the right stick controls the C buttons. Hold View while moving the right stick to zoom. Rewind is available on the handheld systems.

With a cartridge inserted, choose **Eject & quit** on Home or in Settings. From Resume, press **Down** and **A** or **Enter**. Windows also shows the same confirmation for **Alt+F4** and the window close button. **Save & quit** writes an automatic resume point and waits for Windows to confirm the disk backup before ejecting. You can cancel or retry a failed save. Use the game's own save command first if you also want an in-game save.

**Data** stores your private library, preferences and active saves. **Saves** holds .sav and .ses backups. Keep both directories when updating. Earlier .pico files are supported.

Cover lookup is optional. Only recognized public game titles are used to request images. Disable online covers in Settings for offline use.

## Build and test

The main branch contains the application, Windows host, tests, notices and pinned engine binaries. The Product branch has a separate history and contains just the Windows package. Never run the package inside a release staging directory.

From PowerShell on Windows x64 with Node 22 and .NET Framework 4.8 installed, run the following in a fresh checkout.

```powershell
./tools/build.ps1
node tools/check-product.cjs .build/Product
```

The build verifies the pinned Microsoft WebView2 SDK package and uses the .NET Framework C# compiler. No ROM argument or game folder is accepted by the bundler. Use a new output directory for each build.

For the embedded UI test, pass a directory containing an installed playwright-core package to `node tests/browser.cjs`. For the native smoke test, use a separate empty directory.

```powershell
./tools/build.ps1 -TestBuild -Output .build/DesktopTest
./tools/test-desktop.ps1 -Folder .build/DesktopTest
```

## Publish

Run **Actions → Windows product → Run workflow** on main. The job builds the app from a clean checkout, checks the package contents and tests persistence in a separate directory before updating both branches together. The same validated package is committed to the root of main and to Product. Local source edits only appear in the executable after a new build. The download link always points to the latest successful package.

See [third-party notices and source links](THIRD-PARTY.md). No games, BIOS images, personal configuration or save files are distributed.
