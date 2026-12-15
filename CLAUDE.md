# ThemeCssPlus (TCP) 작업 노트

**ThemeCssPlus (TCP)**: a SillyTavern UI extension, forked from LenAnderson's
[SillyTavern-CssSnippets](https://github.com/LenAnderson/SillyTavern-CssSnippets) v1.21.2 and reworked.
It manages CSS snippets (global / per theme / per character) and applies them to the page.
The repo is public; users install it from `https://github.com/IY-0320/ThemeCssPlus` (default branch `main`).

## Working with the user

- Korean-speaking, non-developer, mostly on **mobile** (Android, narrow screen). Reply in plain Korean (해요체), avoid jargon.
- The user calls this extension **TCP** and their other project (separate repo `IY-0320/Preset-TQE`) **TQE**. Keep notes and changes per repo.
- The user installs from `main`, so work is pushed to the work branch **and** `main` (the user asked for this).
- After a change: tell the user to update the extension in Manage Extensions and reload.
- The user likes short "what changed / why" summaries and screenshots.

## Files

- `index.js`: everything (entry module). `src/Snippet.js`, `src/Settings.js`: data classes. `html/manager.html`, `html/settings.html`: templates.
- `style.less` is the source of `style.css`. There is no build step in this repo: **edit both by hand** with the same change.
- `lib/prism-code-editor/`: vendored editor library. Files changed for TCP (look for `ThemeCssPlus:` comments):
  - `search-CRvSzFe6.js`: `looseSearchPattern` (forgiving plain-text search), also exported as `l`.
  - `extensions/search/api.js`: `adaptReplacement` (keep a multi-line match's line breaks when the replacement is one line).
  - `widget-CG99fbys.js`: replace box is a `<textarea>` (Enter = new line, Ctrl+Enter = replace).
- `tests/st/`: Playwright scripts against a real SillyTavern; see `tests/st/README.md`.
- `manifest.json`: version 1.22.0, display name "ThemeCssPlus (CSS Snippets)". Settings key is the same as the original, so the original extension must be turned off.

## Architecture notes (index.js)

- Paths use `import.meta.url` (`BASE_URL`), never a hardcoded folder name.
- Manager panel `#csss--overlay` inside the ST page (not a popup). X / Esc close, header drag and corner resize on desktop, full screen on phones.
  - Phone size: `height: var(--csss-vv-height, calc(100dvh - topbar))`. ST uses `interactive-widget=resizes-content`, so `dvh` follows the keyboard with no script.
    `syncViewport` only sets `--csss-vv-*` when the keyboard overlays the page (iOS).
  - `<html>` has an identity `transform` in ST, so `position: fixed` + `%` / `bottom: 0` resolve against html (height 0). Use viewport units.
- Phone back button: `registerBack(close)` / `popstate` stack (`backStack`). Editor "취소" and back revert changes; OK saves.
- Theme colors: panel and editor follow `--SmartTheme*` variables (block "FOLLOW THE ACTIVE SILLYTAVERN THEME" in `style.less`).
- Performance:
  - No polling; theme / character changes come from `eventSource` (CHAT_CHANGED, SETTINGS_UPDATED, GROUP_UPDATED), plus a light 2s check.
  - `updateCss` skips writing when the CSS did not change; `updateCssDebounced` (150ms) while typing.
  - List previews highlight only the first 40 lines (`previewHtml`); `content-visibility` on snippets and on editor lines.
  - Reading `getContext()` is expensive; use `this_chid` / `selected_group` directly.
- Editor find & replace (`createSnippetEditor`, `openSearch`, `fixSearchPaste`):
  - Plain-text search ignores spacing / line-break differences; spaces around `: ; { } , ( ) [ ] > + ~ = !` are optional.
    `.` and `#` are excluded on purpose (`#a .b` and `#a.b` mean different things).
  - Multi-line text pasted into the find box is flattened to one line.
  - The snippet list search (`#csss--searchQuery`) matches the regex **or** the same loose pattern.
- `--custom-theme-style-inputs` merge (`mergeThemeInputs`, called from `updateCss`): for the
  [Custom Theme Style Inputs](https://github.com/IceFog72/SillyTavern-CustomThemeStyleInputs) extension.
  - Snippet declarations of the variable are taken out and combined with the theme's list (last declaration in `#custom-style`).
    Same `varId`: the snippet entry replaces the theme's. The result is declared once as `html:root { … !important }`.
  - Broken JSON in a snippet: that list is left out and a toast is shown after 2.5s (not on every keystroke).
  - `watchCustomStyle` re-merges when the theme's Custom CSS changes; `SETTINGS_UPDATED` is emitted when the merged list changes so CTSI rebuilds.

## Checking a change

- `node --check` a copy of `index.js` saved as `.mjs` (it is an ES module).
- For behaviour, run the scripts in `tests/st/` against a real SillyTavern (setup in `tests/st/README.md`).

## Status (2026-12-15)

Done and on `main`:
- In-page manager panel with X / Esc and the phone back button. Editor cancel (back = cancel). Settings screen fixed.
- Theme colors, performance work, keyboard-following panel.
- Find & replace with forgiving search, multi-line replace, line breaks kept.
- `--custom-theme-style-inputs` merge. The user confirmed it works.

Not verified / open:
- Panel behaviour with a real phone keyboard. Only emulated so far.
- The user reports a little lag left in the TCP panel. It is much better than before.
- The CTSI settings drawer could not be shown in the staging build. Only the merged variable was checked.
- The original repo has no license file. Keep the attribution in README / manifest.
