# Super Emulation System

**Four classic systems, one controller.** SES turns a Windows PC into a console for your own Game Boy, Game Boy Color, Game Boy Advance and Nintendo 64 games.

[**Download for Windows x64**](https://github.com/ThomasFugier/SuperEmulationSystem/archive/refs/heads/Product.zip) · [Player guide](https://github.com/ThomasFugier/SuperEmulationSystem/tree/Product#readme) · [Website](https://github.com/ThomasFugier/SuperEmulationSystem/tree/website) · [Buy me a coffee](https://buymeacoffee.com/Thomas.f.g)

![The SES cartridge rack with a Game Boy game selected](https://raw.githubusercontent.com/ThomasFugier/SuperEmulationSystem/website/assets/library.jpg)

Browse your collection by cover or flip through cartridges. Choose the shell color and label you remember, slide a game into the slot, then press **Y** or **Esc** to pause. Home keeps the paused game in focus. Select the inserted cartridge to resume, or open the grid with **X** or **L** to browse.

SES opens in English and also supports French, German, Italian, Japanese and Spanish. Games and console firmware are not included.

## Find your way around

| Branch | What lives here |
| --- | --- |
| [`main`](https://github.com/ThomasFugier/SuperEmulationSystem/tree/main) | Application source, Windows host, tests and a ready-to-run copy of the latest published build. |
| [`Product`](https://github.com/ThomasFugier/SuperEmulationSystem/tree/Product) | The Windows download and its player guide. This is the branch the website delivers. |
| [`website`](https://github.com/ThomasFugier/SuperEmulationSystem/tree/website) | The English and French product page, screenshots and browser interactions. |

Already on `main`? Run **Super Emulation System.exe** at the repository root. Close SES before pulling an update. Local source edits take effect after a rebuild.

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

The interface suite uses Chrome and Playwright Core. Pass the directory that contains `node_modules/playwright-core`. The two Windows launches check that a saved game survives closing and reopening SES.

```powershell
npm install --prefix .build/browser --no-save playwright-core
node tests/browser.cjs .build/browser
./tools/build.ps1 -TestBuild -Output .build/DesktopTest
./tools/test-desktop.ps1 -Folder .build/DesktopTest
```

## Publish a Windows build

Run [Windows product](https://github.com/ThomasFugier/SuperEmulationSystem/actions/workflows/product.yml) on `main`. The workflow builds from a clean checkout, validates the file list and tests saving and resuming in a separate folder. It publishes the same executable to `main` and `Product` together.

Edit [windows/Product.md](windows/Product.md) to update the player guide bundled as `Product/README.md`. This page stays on `main`. Keep local games, `Data/` and personal saves out of commits and distribution folders.

[Third-party credits and source links](THIRD-PARTY.md) · SES is independent of Nintendo.
