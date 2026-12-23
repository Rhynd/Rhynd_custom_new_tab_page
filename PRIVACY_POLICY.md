# Privacy Policy for Rhynd's Custom New Tab Page

**Last Updated:** `23/12/2026`

Thank you for using Rhynd's Custom New Tab Page. This privacy policy explains what information the extension accesses and how it is used. Your privacy is important to us, and this extension is designed to be as transparent as possible.

## Summary

This extension **does not** collect, store, or sell any of your personal data. All data accessed is used locally within your browser to provide the extension's features or is transmitted to the third-party services described below (the search engine you choose, for suggestions and searches, and the AI assistant you choose) to enable core functionality.

## Information We Access Locally

To provide its features, the extension needs permission to access certain data stored locally in your browser. This data is not sent to the developer.

1.  **Browsing History (`history` permission)**:
    *   **Why?** To provide relevant suggestions from your past browsing as you type in the search bar, and to complete addresses of sites you visit often. This also allows you to remove specific pages, or all history for a site, directly from the suggestions list.
    *   **Usage:** Your history is queried locally. You have direct control to delete items via the UI; a deletion is carried out a few seconds later, so it can be undone in the meantime.

2.  **Most Visited Sites (`topSites` permission)**:
    *   **Why?** To display a grid of "Quick Links" to your most frequently visited websites on the new tab page for convenient access.
    *   **Usage:** The extension reads your top sites and displays them, alongside any shortcuts you add yourself.

3.  **Bookmarks (`bookmarks` permission)**:
    *   **Why?** To provide relevant suggestions from your saved bookmarks as you type in the search bar.
    *   **Usage:** Your bookmarks are queried locally to be included in the search suggestions. The extension only reads bookmark data; it does not modify or delete your bookmarks.

4.  **Site Icons (`favicon` permission)**:
    *   **Why?** To show each website's icon next to shortcuts, history suggestions and recently closed tabs.
    *   **Usage:** Icons are read from your browser's own local icon cache. No request is made to the websites or any other server to get them.

5.  **Recently Closed Tabs (`sessions` and `tabs` permissions)**:
    *   **Why?** To list the tabs and windows you recently closed on the new tab page, so you can reopen them with one click. The `tabs` permission is what lets the extension see the titles and addresses of those closed tabs, and check whether the current tab is a new tab page when you click the extension's toolbar button (to open the settings there instead of in a new tab). It is not used to read or track your other open tabs.
    *   **Usage:** The list is read locally from your browser when the page opens and is never stored or sent anywhere. It can be turned off in the settings panel.

6.  **Local Storage (`storage` and `unlimitedStorage` permissions)**:
    *   **Why?** To allow you to upload and save a custom background image for your new tab page, and to save your settings.
    *   **Usage:** The image you upload is resized to at most 4K and compressed (WebP), then saved entirely locally in the extension's own browser storage. This data never leaves your device and is not sent to any external server.
    *   **Settings:** Your preferences (search engine, AI assistant button, shortcut count, background dim and blur, accent colour, language) and your custom shortcuts (the addresses and names of shortcuts you add, pin or remove) are saved in the browser's extension sync storage. If you have browser sync turned on, your browser syncs them to your other devices through your browser account; they are never sent to the developer.


## Information Transmitted to Third Parties

Certain features require sending data to external services. This is limited to what is necessary for the feature to work.

1.  **Search Suggestions**:
    *   **What is sent?** The text you type into the search bar. No cookies or other information are sent with it.
    *   **"Browser default" search engine (the default in the Chrome Web Store version):** nothing you type is sent for suggestions unless you choose where they come from in the settings. In the Chrome Web Store version, your browser asks for your permission first, including for Google.
    *   **Where is it sent?** To the suggestion service of the search engine (or, with "Browser default", the suggestion source) you choose in the settings: Google (`suggestqueries.google.com`, the default), Bing (`api.bing.com`), DuckDuckGo (`duckduckgo.com`), Brave Search (`search.brave.com`) or Ecosia (`ac.ecosia.org`). For engines other than Google, your browser first asks for your permission; if you decline, nothing is sent.
    *   **Why?** To fetch real-time search suggestions, similar to how the browser's address bar works. You can turn this off in the settings panel, in which case nothing you type is sent until you submit a search.

2.  **Search Execution**:
    *   **What is sent?** Your search query.
    *   **"Browser default" search engine:** the query is handed to your browser (`search` permission), which searches with the search engine set in the browser's own settings.
    *   **Where is it sent?** To the search engine you choose in the settings: Google Search (`google.com`, the default), Bing (`bing.com`), DuckDuckGo (`duckduckgo.com`), Brave Search (`search.brave.com`) or Ecosia (`ecosia.org`).
    *   **Why?** To perform a search when you submit the search form.

3.  **Opening an AI Assistant**:
    *   **What is sent?** No data is sent automatically. Clicking the AI assistant button opens the assistant's website (in the current tab, or a new tab with a middle-click or Ctrl+click).
    *   **Where is it sent?** To the assistant you choose in the settings: Google Gemini (`gemini.google.com`, the default), Microsoft Copilot (`copilot.microsoft.com`), ChatGPT (`chatgpt.com`) or Claude (`claude.ai`). The button can also be hidden.
    *   **Why?** To provide a convenient shortcut to an AI chat service.


## Limited Use

The use of information received from browser APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use), including the Limited Use requirements.

## Data Security

The extension operates entirely within your browser. No personal data is ever collected or stored on any server controlled by the developer. The transmission of data to third-party services like your search engine is handled over secure HTTPS connections.

## Changes to This Privacy Policy

We may update this privacy policy from time to time. We will notify you of any changes by posting the new privacy policy on this page.

## Contact Us

If you have any questions about this Privacy Policy, you can contact the developer via [GitHub](https://github.com/Rhynd) or email (justrhynd@gmail.com).
