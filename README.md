# Super Emulation System for Windows

**[Download the latest Windows ZIP](https://github.com/ThomasFugier/SuperEmulationSystem/archive/refs/heads/Product.zip)**

Play your Game Boy, Game Boy Color, Game Boy Advance and Nintendo 64 collection with one Xbox controller or a keyboard. SES is free. **Bring your own game files.** The library starts empty.

## Start your first game

1. **Extract the entire ZIP** into a folder where you can save files. Keep the `System` folder next to **Super Emulation System.exe**.
2. **Open Super Emulation System.exe**. The first launch is fullscreen. Press **F** to switch to a window. SES remembers your choice.
3. **Choose Add games** or drag your files into the window. Select a cover and press **A** or **Enter** to play.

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

Open **All games** above your collection to pick a system, view favorites or change the sort order. Select the magnifying glass or press **/** to search by title. Open **Settings → Controls** for the selected console. On Nintendo 64, LT acts as Z and the right stick controls the C buttons. You can turn off **Menu animations** in Settings.

### Make a cartridge yours

Open **Edit** to rename a game, change the shell color or choose a PNG, JPEG or WebP cover. Drag the image and use the mouse wheel to zoom, or use the right stick to move it and LT / RT to zoom. Save with **Y** or **Ctrl + S**. Your edits stay in your local library.

## Leave a game for later

- **Taking a break?** Press **Y** or **Esc** during play. Home shows just the paused game and its cartridge. Select either to resume. To browse other games, choose **Grid** with **X** or **L**. Press the same button again to return to the paused game.
- **Want to replay a favorite moment?** Open **Saves** and use one of three manual slots for that game. The automatic resume point is separate.
- **Finished playing?** Choose **Eject → Save & eject** to close the game and return to your library. SES stays open. If saving fails, the cartridge stays inserted so you can retry.
- **Closing the app?** Choose **Settings → Quit SES** or press **Alt + F4**. With a game loaded, confirm **Save & quit**. Use the game’s own save command as well if you want an in-game save.

## Update without losing progress

**Close SES and back up both `Data` and `Saves` before updating.** Extract the new ZIP into a fresh folder, then copy both folders from your old installation into the new one before launching it. Keep the old copy until you’ve checked your library and resumed a game.

- `Data` contains imported games, personal settings and active saves. It appears on first launch.
- `Saves` contains backup copies. A `.sav` file holds in-game memory. Files ending in `-0.ses` hold automatic resume points and `-1.ses` through `-3.ses` hold manual slots.

To restore a backup, add the same game and choose **Saves → Import save**. Keep your library and save folders private.

---

[Buy me a coffee](https://buymeacoffee.com/Thomas.f.g) · [Application source](https://github.com/ThomasFugier/SuperEmulationSystem/tree/main) · [Credits and licenses](https://github.com/ThomasFugier/SuperEmulationSystem/tree/Product/System/Licenses)

Super Emulation System is independent of Nintendo. No games or console firmware are included.
