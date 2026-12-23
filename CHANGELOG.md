# Changelog

## 2.1

*   **Search with the browser's own search engine**: a new "Browser default" choice in the settings, with a separate choice of where search suggestions come from (or none).
*   **Chrome version**, where "Browser default" is the default. The Edge version still starts with Google.

## 2.0

### New

*   **Settings panel** (gear button in the bottom-right corner, or the extension's toolbar button): choose the search engine (Google, Bing, DuckDuckGo, Brave Search, Ecosia) and the AI assistant button (Gemini, Copilot, ChatGPT, Claude or hidden), turn search suggestions and recent history on focus on or off, set the number of shortcuts, and upload, dim or blur the background. Settings sync with your browser profile.
*   **Customisable shortcuts**: add your own shortcuts, and pin, edit, move or remove any tile from its `⋮` menu, or drag tiles to reorder them. Removed sites can be restored from the settings.
*   **Recently closed tabs** under the shortcuts, reopened with one click.
*   **Suggestions from your search engine**: suggestions now come from the engine you choose instead of always from Google.
*   **Smarter suggestions**: history ranked by how often and how recently you visit a site, matching text in bold, the site shown next to each page, and inline address completion (`you` → `youtube.com`).
*   **Undo for history deletion**: a toast (or `Ctrl` + `Z`) brings removed history back for a few seconds.
*   **Accent colour**: keep the gold theme, pick your own colour, or match it to the background image.
*   **French translation**, with a language setting (automatic by default).
*   Shortcuts can also point to `edge://` and `file://` addresses.
*   Extension icons.

### Improved

*   **Smaller and faster**: the default wallpaper is now a 250 KB WebP instead of a 4.3 MB PNG, and uploaded backgrounds are resized to at most 4K and compressed (a 13.5 MB photo takes about 0.3 MB). A custom background no longer flashes the default wallpaper while it loads.
*   **Accessibility**: screen readers announce the selected suggestion, how many suggestions appeared and whether a site group is open; the AI button is a real button; animations and smooth scrolling follow Windows' "reduce animations" setting; shortcut names stay readable on bright backgrounds.
*   A history deletion is still completed if you close the tab during the undo delay.

### Fixed

*   History suggestions only included pages from the last 24 hours.
*   Searches starting with "http" (e.g. "http status codes") opened a broken page, while `localhost`, IP addresses and `edge://` pages were searched instead of opened.
*   Long pasted URLs were cut off at 250 characters.
*   Right-clicking a suggestion or the Gemini button opened it, and right-clicking a history item's ✕ deleted it.
*   `Enter` on a focused shortcut or button moved focus to the search bar instead of opening it.
*   `Shift` + `Enter` didn't open typed searches in a new tab.
*   The suggestion list could reopen after clicking away, and stayed open after tabbing out.
*   Deleting a history group only removed the pages that were listed, not all history for the site.
*   `Escape` cleared the search bar instead of restoring what you typed.
*   Saving shortcuts could fail once many sites had been removed (browser sync storage limit).
*   Removed an unused network rule that could redirect google.com's own autocomplete requests, along with its permissions.
