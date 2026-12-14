# HN Theme

Build a Chrome extension that lets readers scan Hacker News in a compact layout and read discussions in a more spacious one. A theme change should keep their fonts, spacing and other preferences intact.

## First release

**First use.** Open the toolbar popup, pick a preset and see it applied to open Hacker News tabs immediately. Start with Classic+ and keep the original story order, titles, metadata and navigation. Offer a switch to restore the original site without losing settings.

**Everyday controls.** Put the theme picker, font, text size, list density and on/off switch in the popup. Link to a full settings page with a live sample of stories, a thread and Jobs. Let readers reset a section or restore all defaults. Show when settings cannot be saved.

**Theme library.** Offer eight presets inspired by familiar editor palettes. Let users select one fixed theme or pair a light and dark theme to follow the system. Provide a separate accent override with a contrast check. Preserve a visible keyboard focus indicator in every palette.

| Preset | Reading style |
| --- | --- |
| Classic+ | Warm background, HN orange and clearer metadata |
| GitHub Light | White, dark gray and blue links |
| Solarized Light | Cream, muted teal and blue accents |
| Tokyo Night | Deep blue with periwinkle and cyan highlights |
| Dracula | Charcoal with violet and pink highlights |
| Gruvbox Dark | Warm gray, amber and muted green |
| Nord | Slate blue with frost accents |
| Catppuccin Mocha | Dark violet with lavender and peach |

**Typography.** Start with system sans, Verdana, Georgia and system monospace. Add locally bundled Inter, JetBrains Mono and Fira Code with their licenses. Allow separate choices for story titles, discussion text and code. Offer 13–22 px body text, regular or medium titles and adjustable comment line height. Keep code monospaced. Show fallback fonts immediately while bundled fonts load.

**A useful combination to try.** Choose GitHub Light by day and Tokyo Night at night. Use compact 14 px monospace titles, 17 px sans-serif comments at 1.6 line height and a 72-character reading width. Changing the list density should leave those comments untouched.

## What changes on each page

| Pages | Personalization | What must keep working |
| --- | --- | --- |
| Front page, New, Past, Ask, Show, submissions and favorites | Compact, standard or roomy rows, content width, separators, rank visibility, visited-link color and optional score hiding | Voting, domain links, story and comment links, hide and More |
| Jobs | Same typography and spacing with room for logos | Rows without authors, scores or comment links |
| Item, reply and New Comments | Reading width, line height, optional indentation guides and submitter highlighting where the author is known | Collapse, parent navigation, reply, code blocks and long URLs |
| Profiles, login, submission and other forms | Palette, text and focus styles only | Existing controls, validation, entered text and submission behavior |

Keep hidden metadata optional. Always keep the link to the discussion available. Use the browser's visited-link styling for read stories so the extension never needs a history database. Leave external articles and separate sites such as HN Search unchanged.

## Build order

1. **Prove the theme switch.** Create a Manifest V3 extension in an `extension/` directory. Use plain HTML, CSS and JavaScript with no build step. Load it unpacked in Chrome. Start with Classic+, Tokyo Night and an off switch on the front page and one nested thread. Verify live changes in two tabs, reload persistence and removal of all style overrides when off.
2. **Finish the visual controls.** Define shared colors for page, header, text, metadata, links, visited links, dividers and focus. Add the other six themes, system pairing, fonts, sizes and spacing. Reuse the same theme definitions in the popup, settings preview and site styles. Check that a preset change preserves independent overrides.
3. **Adapt each page.** Add list and thread settings separately. Prefer scoped CSS on the existing page. Use small, reversible DOM changes only where necessary, such as marking the story submitter in comments. Test short Jobs rows, deep threads, long headlines and forms. On unfamiliar layouts apply only safe base styles.
4. **Test and package.** Check every theme on list, thread and Jobs samples. Test real navigation, keyboard access, narrow windows, 200% zoom, system theme changes, storage errors and switching off while drafting a reply. Package only the extension directory with the manifest at the ZIP root. Keep installation instructions and test samples outside the ZIP.

## Technical decisions

- Match only `https://news.ycombinator.com/*` using [static content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts). Request only the `storage` API permission. The first release needs no server, analytics, remote font requests, tab access or background worker.
- Load scoped CSS and a small bootstrap script at `document_start`. Apply validated preferences as root attributes and CSS custom properties as soon as available. Avoid hiding the page while preferences load. Defer checks that require story or comment elements until the DOM is ready.
- Keep a small versioned settings object in [Chrome storage](https://developer.chrome.com/docs/extensions/reference/api/storage). Use `chrome.storage.sync` for appearance preferences and `chrome.storage.onChanged` to update open tabs. Preview sliders locally and debounce writes. Fall back to defaults for unknown values. Keep future personal keyword lists local.
- Never reconstruct the page from scraped HTML. Keep links, forms and HN's own event handlers intact. Do not collect credentials, story history or comment contents. Keep all style changes reversible.

## After the first release

1. **Custom themes.** Duplicate a preset, edit the palette, name it and export or import validated JSON. Show a contrast warning before saving.
2. **Personal feeds.** Highlight chosen domains or keywords, dim muted stories and offer a temporary reveal. Preserve the site's original rank numbers.
3. **Reading shortcuts.** Add optional next/previous story keys and a distraction-free discussion mode. Disable shortcuts while typing.

## Release checks

- [ ] A reader can pick a theme, tune text and density, reopen Chrome and see the same preferences.
- [ ] A reader can change the font on a discussion without affecting the front page.
- [ ] Normal text, including metadata and visited links, reaches a 4.5:1 contrast target against its background. Focus, votes and collapse controls remain visible.
- [ ] Pages stay usable while preferences load or if a selector stops matching. Disabling the extension's styling restores HN without refreshing or losing drafts.
- [ ] Check [front page](https://news.ycombinator.com/), [Ask](https://news.ycombinator.com/ask), [Jobs](https://news.ycombinator.com/jobs), [New Comments](https://news.ycombinator.com/newcomments), [a long discussion](https://news.ycombinator.com/item?id=50890747), a profile and forms. Use local samples for actions that would post, vote or change an account.
