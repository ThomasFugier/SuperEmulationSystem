# Super Emulation System · Website

The one-page home of **Super Emulation System**, a Windows emulator for four classic systems. The page follows a player from picking a cartridge to saving a favorite moment for another day.

[**Download SES for Windows**](https://github.com/ThomasFugier/SuperEmulationSystem/releases/latest/download/SES-Setup.exe) · [Player guide](https://github.com/ThomasFugier/SuperEmulationSystem/tree/Product#readme) · [Application source](https://github.com/ThomasFugier/SuperEmulationSystem/tree/main)

<p align="center">
  <img src="assets/minish.png" width="27%" alt="The Minish Cap cartridge">
  <img src="assets/yellow.png" width="22%" alt="Pokémon Yellow cartridge">
  <img src="assets/ocarina.png" width="27%" alt="Ocarina of Time cartridge">
</p>

## Preview the page

Download [the website ZIP](https://github.com/ThomasFugier/SuperEmulationSystem/archive/refs/heads/website.zip), extract it and open **index.html** in a browser. The page runs directly from disk. Fonts, cartridge artwork and screenshots are bundled in [assets/](assets/).

- Open the page without a section link to see the SES startup animation. It plays once per tab. Click the header logo at the top to replay it.
- The trailer under the header plays muted and loops while it is on screen. Select **Watch with sound** to restart it with music, or drag the progress bar to seek.
- Select a cartridge or swipe the stack. On a desktop, move the pointer over the red header to shift the holographic light.
- Choose a moment in the **In action** gallery, enlarge the screenshot and use the arrow keys to browse. Press **Esc** to close the viewer.
- Select **EN** to switch to French. The site remembers the language on that browser when local storage is available.

## Update the page

| File | What to edit |
| --- | --- |
| [index.html](index.html) | English copy, French translations, FAQ, navigation, download and support links. |
| [style.css](style.css) | Layout, responsive breakpoints, holographic lighting, startup sequence and reduced motion. |
| [site.js](site.js) | Language switching, logo flight, carousel, screenshot viewer and keyboard interactions. |
| [assets/](assets/) | SES identity, cartridge artwork, fonts and localized captures. |

### Replace the trailer

The page picks one of three files, all 55 seconds long: [trailer-av1.mp4](assets/trailer-av1.mp4) (1080p), [trailer.mp4](assets/trailer.mp4) (1080p H.264 fallback) and [trailer-720.mp4](assets/trailer-720.mp4) (phones). [trailer.jpg](assets/trailer.jpg) is the still shown before playback. If the length changes, update `max` on the `.seek` input in `index.html`. The first and last frames are white so the loop is seamless.

### Keep both languages in sync

English is the default text in the markup. Put the French equivalent in `data-fr` and translated accessibility labels in `data-label`. Page titles, replay hints and screenshot descriptions live in `site.js`.

Each gallery panel uses its `data-panel` value as a filename. For example, the library grid uses [grid.jpg](assets/grid.jpg) in English and [grid-fr.jpg](assets/grid-fr.jpg) in French. Keep both versions at 1920 × 1080 and use a demonstration library with no personal information.

## Before publishing

1. Check the header, trailer, cartridge selector and screenshot viewer on a phone and a desktop in both languages.
2. Open `#trailer`, `#systems`, `#experience` and `#faq` directly. Section links and reduced-motion preferences should skip the startup sequence.
3. Check that both download buttons fetch the latest [SES-Setup.exe](https://github.com/ThomasFugier/SuperEmulationSystem/releases/latest/download/SES-Setup.exe) and the FAQ link fetches [SES-Portable.zip](https://github.com/ThomasFugier/SuperEmulationSystem/releases/latest/download/SES-Portable.zip). The GitHub links should open [Product](https://github.com/ThomasFugier/SuperEmulationSystem/tree/Product), and the coffee buttons should open [Thomas’s support page](https://buymeacoffee.com/Thomas.f.g).
4. Serve `index.html`, `style.css`, `site.js` and `assets/` together, preserving their relative paths. The Windows application is distributed separately.

Cartridge artwork sources are recorded in [index.html](index.html). Font licenses are included for [DM Sans](assets/dm-sans-LICENSE.txt) and [Outfit](assets/outfit-LICENSE.txt). Game artwork and trademarks belong to their respective owners.
