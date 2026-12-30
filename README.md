# Super Emulation System

**Four classic systems, one controller.** SES turns a Windows PC into a console for your own Game Boy, Game Boy Color, Game Boy Advance and Nintendo 64 games.

[**Download for Windows x64**](https://github.com/ThomasFugier/SuperEmulationSystem/releases/latest/download/SES-Setup.exe) · [Portable ZIP](https://github.com/ThomasFugier/SuperEmulationSystem/releases/latest/download/SES-Portable.zip) · [Player guide](https://github.com/ThomasFugier/SuperEmulationSystem/tree/Product#readme) · [Website](https://github.com/ThomasFugier/SuperEmulationSystem/tree/website) · [Buy me a coffee](https://buymeacoffee.com/Thomas.f.g)

![The SES cartridge rack with a Game Boy game selected](https://raw.githubusercontent.com/ThomasFugier/SuperEmulationSystem/website/assets/library.jpg)

Browse your collection by cover or flip through cartridges. Choose the shell color and label you remember, slide a game into the slot, then press **Y** or **Esc** to pause. Home keeps the paused game in focus. Select the inserted cartridge to resume, or open the grid with **X** or **L** to browse.

SES opens in English and also supports French, German, Italian, Japanese and Spanish. Games and console firmware are not included.

## Find your way around

| Branch | What lives here |
| --- | --- |
| [`main`](https://github.com/ThomasFugier/SuperEmulationSystem/tree/main) | Application source, Windows host, tests and a ready-to-run copy of the latest published build. |
| [`Product`](https://github.com/ThomasFugier/SuperEmulationSystem/tree/Product) | The Windows download and its player guide. The website delivers the installer from [Releases](https://github.com/ThomasFugier/SuperEmulationSystem/releases). |
| [`website`](https://github.com/ThomasFugier/SuperEmulationSystem/tree/website) | The English and French product page, screenshots and browser interactions. |

Already on `main`? Run **Super Emulation System.exe** at the repository root. Close SES before pulling an update. Local source edits take effect after a rebuild.

## Local data and upgrades

**Settings → Data folder** shows the active path. The default is `Data/` beside the executable. It contains the WebView2 `Profile/` with the IndexedDB game library, settings, artwork and save states, plus `display.txt` and `Saves/` for backup copies. Older sibling saves are copied without replacing files. An optional private `.ses-location` beside the executable points to a different folder.

Close SES before backing up the entire active folder. Choose an empty location to copy the library or an existing SES data folder to reconnect it after a clean install. The original stays in place. A failed transfer keeps the previous location active.

## Inside the app

| Location | Responsibility |
| --- | --- |
| [windows/](windows/) | C# launcher, WebView2 host, window state and disk backups. |
| [pico/](pico/) | Library, controller navigation, cartridge editor, localization, playback and menu transitions. |
| [web/engine.js](web/engine.js) and [lib/](lib/) | Emulation code and bundled dependencies, including binjgb, mGBA and N64Wasm. |
| [tests/](tests/) and [tools/](tools/) | Browser checks, Windows smoke tests, packaging and release validation. |

The Windows executable embeds the interface assembled by [pico/build.cjs](pico/build.cjs). The product website ships separately.

## Build on Windows

Use PowerShell on 64-bit Windows 10 or 11 with Node.js 22 and .NET Framework 4.8. The app needs the Microsoft Edge WebView2 Runtime. The build downloads and verifies the pinned WebView2 SDK on first use.

From a fresh checkout, build and verify the release package.

```powershell
./tools/build.ps1
node tools/check-product.cjs .build/Product
```

Use a fresh output folder for every build. Keep the release folder pristine. Launching the app there creates local data and invalidates the package check.

### Run the tests

The interface suite uses Chrome and Playwright Core. Pass the directory that contains `node_modules/playwright-core`. The Windows tests save a game, copy the library while a game is loaded and reconnect it from a fresh installation. They also crash the page once and check that SES brings it back.

`check-source` rejects duplicate names, actions without a handler and missing or unused translations. `robust` covers damaged data, a lost controller, a failing disk and very large libraries. The publishing workflow runs all of them and stops at the first failure.

```powershell
npm install --prefix .build/browser --no-save playwright-core
node tools/check-source.cjs
node tests/browser.cjs .build/browser
node tests/robust.cjs .build/browser
./tools/build.ps1 -TestBuild -Output .build/DesktopTest
./tools/test-desktop.ps1 -Folder .build/DesktopTest
```

## Publish a Windows build

Before a release, update the assembly identity in [windows/app.manifest](windows/app.manifest) using `Major.Minor.Patch.0`. Use a patch for fixes, a minor version for compatible features and a major version for breaking changes. The build reads this value for the Windows file version, product version and in-app display. The WebView2 SDK has a separate version.

Run [Windows product](https://github.com/ThomasFugier/SuperEmulationSystem/actions/workflows/product.yml) on `main`. The workflow builds from a clean checkout, validates the file list and tests saving and resuming in a separate folder. It publishes the same executable to `main` and `Product` together, then attaches `SES-Setup.exe` and `SES-Portable.zip` to the GitHub release of that version.

The installer is described in [windows/setup/SES.iss](windows/setup/SES.iss) and built by [tools/build-setup.ps1](tools/build-setup.ps1) with Inno Setup 6. The workflow installs it on a clean machine, opens SES, updates it and uninstalls it. Push a branch named `release-test/…` to run every check without publishing.

Edit [windows/Product.md](windows/Product.md) to update the player guide bundled as `Product/README.md`. This page stays on `main`. Keep local games, `Data/` and personal saves out of commits and distribution folders.

[Third-party credits and source links](THIRD-PARTY.md) · SES is independent of Nintendo.
