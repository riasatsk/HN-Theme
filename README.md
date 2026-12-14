# HN Theme

A Chrome extension for [Hacker News](https://news.ycombinator.com/). Choose an editor-inspired palette, keep the front page compact and give longer discussions their own typography.

![HN Theme settings and a Tokyo Night story list](docs/tokyo.png)

## Install in Chrome

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select the **extension** folder next to this README. If you received the ZIP, extract it first and choose the folder that directly contains `manifest.json`.
3. Keep that folder in place. Open or refresh Hacker News, then pin **HN Theme** from Chrome's Extensions menu.
4. Click the toolbar icon. Pick a theme or switch the extension off to see the original site. Click **All settings** for the live preview and advanced controls.

For screenshots of these browser controls, see [Chrome's unpacked extension guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).

## Make it yours

- **Themes** includes Classic+, GitHub Light, Solarized Light, Tokyo Night, Dracula, Gruvbox Dark, Nord and Catppuccin Mocha. **Follow system appearance** pairs one light and one dark preset. An accent override only applies when its contrast against the page background reaches 4.5 to 1.
- **Custom theme** starts from the current palette. Name it and edit the colors in the live preview. **Save & apply** replaces the one custom slot. Use **Export** to keep more palettes as JSON files. **Import** opens a file in the editor for review before saving.
- **Stories** controls title font, size, weight, row spacing, page width, separators, ranks, points and visited links. Jobs uses the same list preferences.
- **Discussion** controls comment size, font, line height, reading width, code font, indentation guides and submitter highlighting. Focus mode hides timestamps and story points and gives comments extra space.
- **Extras** optionally enables J and K to move between story links. Press Enter to open the focused story. Shortcuts leave text fields alone. Highlight or dim titles and domains with comma-separated terms. Matching ignores case. A dim match takes priority until you switch on **Show dimmed stories normally**.
- **Reset section** restores the active controls and keeps the saved custom palette. **Reset all** also clears the custom slot and personal feed terms after confirmation.

Try GitHub Light for daytime and Tokyo Night after dark. Set the story font to JetBrains Mono at 14 px with compact spacing, then choose Inter at 17 px and a 1.6 line height for discussions.

![Discussion settings and the Catppuccin Mocha preview](docs/thread.png)

## Fonts and data

Inter and JetBrains Mono ship with their SIL Open Font Licenses in [extension/fonts](extension/fonts/). Fira Code uses a local installation when available and falls back to JetBrains Mono. Other choices include system sans, system monospace, Verdana and Georgia.

Only `https://news.ycombinator.com/*` receives the content script. The sole API permission is `storage`. Appearance preferences are stored in Chrome's sync storage. Highlight and dim terms and the reveal switch stay in local extension storage. The extension uses CSS for visited links. It has no history permission, analytics, remote fonts or backend. The preview uses invented sample stories.

## Development and testing

The unpacked extension runs directly from `extension/`. After editing it, click the extension's reload button in `chrome://extensions` and refresh already-open HN pages.

- `node --test test/settings.test.cjs` checks the palettes, input validation and preference handling.
- `node test/browser.cjs` runs the browser tests. These require the `playwright-core` package and a Playwright Chromium build. Set `CHROMIUM_PATH` to a compatible Chromium executable if needed. The tests launch an isolated temporary profile and intercept web requests with local HTML fixtures. They never post to HN.
- To make a release ZIP, archive the **contents** of the extension directory. Include the manifest at the archive root and preserve the fonts and icons subdirectories.

The fixtures exercise extension behavior offline. A live-site check after HN markup changes should include a story list, Jobs, a nested thread, a profile and a reply draft. Verify that switching off in the popup preserves the draft and that HN's native vote, collapse and navigation controls remain usable.
