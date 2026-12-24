# Rhynd's Custom New Tab Page Extension

This is a browser extension that overrides the default new tab page with a custom, feature-rich start page. It is designed with a dark, clean aesthetic inspired by Chrome's "Citron" theme and features a background from the game Star Citizen.

**Get it for [Google Chrome](https://chromewebstore.google.com/detail/ipccmhpfjeahlfmiicoddembabeaplif) or [Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/rhynds-custom-new-tab-pa/iapagninkmhggolbkonhbjpdhmhoennj).**

![Screenshot of the New Tab Page](store/screenshots/en/1-new-tab.png)

More screenshots (suggestions, shortcut menu, settings, accent colour), in English and French: [`store/screenshots`](store/screenshots).

## Features

*   **Unified Search Bar**: Search with your chosen engine or type a URL directly. The input field automatically detects whether your query is a search term or a web address.
*   **Dynamic Suggestions**: As you type, a dropdown appears with a combined list of:
    *   **Search Suggestions**: Real-time suggestions from your chosen search engine (can be turned off in settings). The browser asks for permission the first time you choose an engine's suggestions (except Google's on Edge).
    *   **Browser Bookmarks**: Your saved bookmarks appear for quick access.
    *   **Browser History**: Matching pages from your browsing history.
    *   **Grouped History**: History items from the same domain are grouped into a single, expandable entry for a cleaner look.
    *   **Smart Ranking**: History is ranked by how often and how recently you visit a site (typed visits count extra), matching text is shown in bold, and each page shows its site next to the title.
*   **Inline Autocomplete**: Start typing a site you use often (e.g. `you`) and it completes to the address (`youtube.com`), like the browser's address bar. Press `Enter` to go there, keep typing to ignore it, or `Backspace`/`Escape` to remove it.
*   **Quick Links**: Displays a grid of your most visited websites for one-click access (8 by default, adjustable in settings).
    *   **Customisable**: Add your own shortcuts, and pin, edit, remove or reorder any tile from its `⋮` menu (or drag tiles around). Pinned shortcuts come first; the remaining slots are filled with your most visited sites.
    *   Removed sites can be brought back from the settings panel.
*   **Recently Closed**: The last few tabs and windows you closed are listed under the shortcuts; click one to reopen it (can be turned off in settings).
*   **AI Assistant Shortcut**: A dedicated button to quickly open Gemini, Copilot, ChatGPT or Claude (left-click for current tab, middle-click or `Ctrl`+click for new tab), or hide it.
*   **History Management**: You can remove a specific page, or all history for a site, directly from the suggestions list. A toast lets you undo it for a few seconds (or press `Ctrl` + `Z`).
*   **Full Keyboard Accessibility**: Navigate and control the entire new tab page using only your keyboard.
*   **Modern & Responsive Design**: A clean, dark theme that is easy on the eyes, with a layout that works well on different screen sizes.
*   **Settings Panel**: Hover over the bottom-right corner (or Tab to it) to reveal the settings button, or click the extension in the browser's Extensions menu (pin it to get a toolbar button). From there you can:
    *   Choose the search engine (the browser's own, Google, Bing, DuckDuckGo, Brave Search or Ecosia) and the AI assistant button. The default is Google on Edge, and the browser's own engine on Chrome.
    *   With the browser's own engine, choose where search suggestions come from (none by default).
    *   Turn search suggestions, or recent history when focusing the search bar, on or off.
    *   Set how many shortcuts are shown, and show or hide recently closed tabs.
    *   Upload your own background image or go back to the default Star Citizen wallpaper, and dim or blur the background.
    *   Change the accent colour: the default gold, a colour of your choice, or one matched to the background image.
    *   Choose the language: English or French (automatic by default, following the browser's language).

    Settings are saved with `chrome.storage.sync`, so they follow your browser profile if sync is on.

## Keyboard Shortcuts

The new tab page is designed to be fully navigable with your keyboard.

### Global Shortcuts (Anywhere on the page)

| Key | Action |
| --- | --- |
| Any Character (`a`, `b`, `1`, etc.) | Focuses the search bar and starts typing. |
| `Enter` | Focuses the search bar and shows history suggestions (when no link or button is focused). |
| `Tab`, then `Enter` | Opens the focused quick link or activates the focused button (e.g. Gemini). |

### In the Search Bar

| Key(s) | Action |
| --- | --- |
| `ArrowDown` / `ArrowUp` | Navigate through the suggestion list. |
| `ArrowRight` | Expands a collapsed history group. |
| `ArrowLeft` | Collapses an expanded history group. |
| `Enter` | Navigates to the selected suggestion or performs a search. |
| `Shift` + `Enter` | Opens the selected suggestion, or what you typed, in a new background tab. |
| `Delete` | Deletes the selected history item, or all history for the selected site group. |
| `Ctrl` + `Z` | Undoes the last history deletion while its toast is showing. |
| `Escape` | Removes an inline completion, then closes the suggestions (restoring what you typed), then blurs the search input. |

## Tech Stack

*   **Manifest V3**: Built using the latest browser extension platform.
*   **HTML5**: For the page structure.
*   **CSS3**: For all custom styling, including Flexbox, Grid, and custom properties.
*   **JavaScript (ES6+)**: For all interactive logic, including:
    *   Fetching data from `chrome.*` APIs (`topSites`, `history`, `bookmarks`, `sessions`, `search`, `storage`).
    *   Making `fetch` requests to the chosen search engine's suggestion endpoint.
    *   DOM manipulation to dynamically render suggestions and links.
    *   Event handling for a responsive user experience.

## Availability

The extension is available on:

*   [Chrome Web Store](https://chromewebstore.google.com/detail/ipccmhpfjeahlfmiicoddembabeaplif)
*   [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/rhynds-custom-new-tab-pa/iapagninkmhggolbkonhbjpdhmhoennj)

## Installation (Manual)

To install and use this extension locally, you need to load it as an unpacked extension in a Chromium-based browser (like Google Chrome or Microsoft Edge).

1.  **Clone or Download**: Clone this repository to your local machine or download it as a ZIP file and extract it.
    ```sh
    git clone https://github.com/Rhynd/Rhynd_custom_new_tab_page.git
    ```
2.  **Open Extensions Page**: Open your browser and navigate to the extensions management page:
    *   For Chrome: `chrome://extensions`
    *   For Edge: `edge://extensions`
3.  **Enable Developer Mode**: Find and turn on the "Developer mode" toggle, usually located in the top-right corner of the page.
4.  **Load Unpacked**: Click the "Load unpacked" button that appears.
5.  **Select Folder**: In the file selection dialog, navigate to and select the root folder of this project (the one containing `manifest.json`).

The extension should now be installed. Open a new tab to see it in action! After changing the code, click **Reload** on the extension's card on the extensions page and open a new tab.
