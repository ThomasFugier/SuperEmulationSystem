# Super Emulation System for Windows

**[Download SES-Setup.exe](https://github.com/ThomasFugier/SuperEmulationSystem/releases/latest/download/SES-Setup.exe)** · [Portable ZIP](https://github.com/ThomasFugier/SuperEmulationSystem/releases/latest/download/SES-Portable.zip)

Play your Game Boy, Game Boy Color, Game Boy Advance and Nintendo 64 collection with one Xbox controller or a keyboard. SES is free. **Bring your own game files.** The library starts empty.

## Start your first game

1. **Open SES-Setup.exe** and follow the steps. It needs no administrator rights. If Windows shows “Windows protected your PC”, choose **More info**, then **Run anyway**. Using the portable ZIP? **Extract all of it** into a folder where you can save files and keep the `System` folder next to **Super Emulation System.exe**.
2. **Open Super Emulation System**. The first launch is fullscreen. Press **F** to switch to a window. SES remembers your choice.
3. **Choose Add games** or drag your files into the window. In the grid, select a cover to open its details, then choose **Play**.

| System | Game files |
| --- | --- |
| Game Boy | `.gb` |
| Game Boy Color | `.gbc` |
| Game Boy Advance | `.gba` |
| Nintendo 64 | `.z64`, `.n64`, `.v64` |

You’ll need 64-bit Windows 10 or 11, Microsoft Edge WebView2 Runtime and .NET Framework 4.8. You can play offline. Automatic cover downloads are optional and need an internet connection.

## Keep the controller in your hands

| Action | Xbox controller | Keyboard |
| --- | --- | --- |
| Browse | D-pad or left stick | Arrow keys |
| Play or confirm | A | Enter |
| Switch between grid and cartridges | Tap X | L |
| Browse systems and favorites | LT / RT | Page Up / Page Down |
| Edit the selected cartridge | Hold X | C |
| Manage a game | View | M |
| Pause and return home | Y | Esc |
| Switch display views during play | X | V |

When you choose a game, its cartridge waits above the console. Press **A** or **Enter** to clip it in, or drag it down with the mouse. Press **B** or **Esc** to go back.

During play, move the mouse to reveal the white controls in the unused screen margins. When the game fills the window, the controls stay hidden. Right-click the game to go Home, or click the mouse wheel to switch views. The 3D console always faces you. Double-click it or select the magnifier to cycle through the full console, the screen at 75%, and the screen at full size. Scroll or press **+** and **−** to move one step. Press **0** to return to the full console.

Open **All games** above your collection to pick a system, view favorites or change the sort order. Select the magnifying glass or press **/** to search by title. Open **Settings → Controls** for the selected console. On Nintendo 64, LT acts as Z and the right stick controls the C buttons. You can turn off **Menu animations** in Settings.

### Make a cartridge yours

Open **Edit** to rename a game, change the shell color or choose a PNG, JPEG or WebP cover. Drag the image and use the mouse wheel to zoom, or use the right stick to move it and LT / RT to zoom. Save with **Y** or **Ctrl + S**. Your edits stay in your local library.

### Free up space

Open **Settings → Storage** to see how much space your games take, by console and one by one. Sort them by size or by when you last played, tick the ones you no longer need and remove them together. Your saves stay, so you can add a game again later and carry on.

## Leave a game for later

- **Taking a break?** Press **Y** or **Esc** during play. Home shows just the paused game and its cartridge. Select either to resume. To browse other games, choose **Grid** with **X** or **L**. Press the same button again to return to the paused game.
- **Want to replay a favorite moment?** Open that game’s **Saves** from its details, the footer or the pause screen and use one of its three slots. The auto-save is separate.
- **Finished playing?** Choose **Eject → Save & eject** to close the game and return to your library, or **Keep playing** to go straight back in. SES stays open. If saving fails, the cartridge stays inserted so you can retry.
- **Closing the app?** Choose **Settings → Quit SES** or press **Alt + F4**. With a game loaded, confirm **Save & quit**. Use the game’s own save command as well if you want an in-game save.

## Update without losing progress

The version number is in **Settings** and **About Super Emulation System**. Close SES before replacing the program or backing up its data.

- **Using the installer** — Run the new SES-Setup.exe. Your library stays in place. Uninstalling SES also keeps the `Data` folder.
- **Moving from the ZIP to the installer** — Install SES, then choose **Settings → Data folder → Change folder** and select your existing `Data` folder.
- **Updating a portable folder** — Extract the new ZIP over the program. Keep the existing `Data` folder and any `.ses-location` file. Reopen SES.
- **Using a fresh installation** — Choose **Settings → Data folder → Change folder** and select your existing data folder, the one containing `Profile`. Confirm **Use and restart**. Libraries stay separate.
- **Moving your library** — Choose an empty folder instead and confirm **Copy and restart**. SES saves the current game and copies your library. Keep the original until you have checked your games and saves. Future changes only go to the active folder.

Choose **Open folder** to see where your data lives. By default this is `Data` beside the program. Back up this entire folder. It holds imported games, covers, settings, active saves, and `Saves` with extra copies. Original ROM files outside SES are left alone. To recover a single save, open the same game’s **Saves** and choose **Import save**.

Coming from an older SES version? Keep the old `Data` and `Saves` side by side for the first launch or reconnect the original `Data` folder. SES copies missing backup files into `Data/Saves` and leaves the originals in place. Keep your data private.

---

[Buy me a coffee](https://buymeacoffee.com/Thomas.f.g) · [Application source](https://github.com/ThomasFugier/SuperEmulationSystem/tree/main) · [Credits and licenses](https://github.com/ThomasFugier/SuperEmulationSystem/tree/Product/System/Licenses)

Super Emulation System is independent of Nintendo. No games or console firmware are included.
