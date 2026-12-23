# Edge Add-ons Store Listing

Edge Add-ons warns about descriptions that name other browsers, and its check also matches search engines that make a browser (Brave, DuckDuckGo), so the descriptions don't name the search engines.

Text and assets to paste into [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview) when submitting an update. Partner Center shows the current length limits next to each field; check them when pasting.

## Package

Upload `dist\NewTab_Extension-<version>-edge.zip`, built with `tools\package.ps1`.

## Properties

*   **Category:** Productivity
*   **Privacy policy URL:** https://github.com/Rhynd/Rhynd_custom_new_tab_page/blob/master/PRIVACY_POLICY.md
*   **Website URL:** https://github.com/Rhynd/Rhynd_custom_new_tab_page
*   **Mature content:** No

## Store listing (English)

### Store logo

`store/logo300.png` (300 × 300).

### Short description

A clean new tab page with smart search, customisable shortcuts, recently closed tabs and a Star Citizen wallpaper.

### Description

Replace the default new tab page with a clean, dark start page with gold accents and a wallpaper shot in Star Citizen (or your own image).

SEARCH
• Search with your browser's own search engine or one of five others, or type an address directly.
• Suggestions combine your bookmarks, your history and your search engine's suggestions, with matching text in bold.
• History is ranked by how often and how recently you visit a site, and pages from the same site are grouped together.
• Start typing a site you use often and its address is completed for you, like in the address bar.
• Remove a page, or all history for a site, straight from the suggestions, with Undo if you change your mind.

SHORTCUTS
• Your most visited sites, one click away.
• Add your own shortcuts, and pin, rename, reorder (by dragging) or remove any of them.

ALSO
• Reopen recently closed tabs and windows from the new tab page.
• A button for your AI assistant: Gemini, Copilot, ChatGPT or Claude.
• Upload your own background, and dim or blur it.
• Keep the default gold accent, pick your own colour, or match it to the background image.
• Fully usable with the keyboard: start typing anywhere to search.
• Available in English and French.

PRIVACY
Everything stays in your browser. The extension has no servers and collects nothing. The only data sent anywhere is what you type in the search bar (to your chosen search engine for suggestions, which you can turn off) and the searches you make with your chosen search engine.

### Search terms

new tab, start page, homepage, search, shortcuts, star citizen, dark theme

### Screenshots

Ready in `store/screenshots/en` and `store/screenshots/fr` (1280 × 800 PNG), one set per listing language:

1. The new tab page with the shortcuts and recently closed tabs.
2. The suggestion list while typing (bookmarks, history grouped by site, search suggestions).
3. A shortcut's menu (pin, edit, move, remove).
4. The settings panel.
5. "Match background" accent colour, with the background dimmed.

They use sample data, not real browsing data. To retake them (e.g. after a design change), run
`node tools/screenshots/capture.mjs` from the project root (needs Microsoft Edge and Node.js).

## Store listing (French)

Add French in Partner Center's store listing languages, then use the same logo, the screenshots from `store/screenshots/fr`, and:

### Short description

Une page Nouvel onglet épurée, avec recherche intelligente, raccourcis personnalisables, onglets récemment fermés et un fond d’écran Star Citizen.

### Description

Remplacez la page Nouvel onglet par défaut par une page d’accueil sombre et épurée, aux accents dorés, avec un fond d’écran pris dans Star Citizen (ou votre propre image).

RECHERCHE
• Recherchez avec le moteur de recherche de votre navigateur ou l’un des cinq autres proposés, ou saisissez directement une adresse.
• Les suggestions combinent vos favoris, votre historique et les suggestions de votre moteur de recherche, avec le texte correspondant en gras.
• L’historique est classé selon la fréquence et la date de vos visites, et les pages d’un même site sont regroupées.
• Commencez à taper un site que vous utilisez souvent : son adresse est complétée pour vous, comme dans la barre d’adresse.
• Supprimez une page, ou tout l’historique d’un site, directement depuis les suggestions, avec la possibilité d’annuler.

RACCOURCIS
• Vos sites les plus visités, à un clic.
• Ajoutez vos propres raccourcis, et épinglez, renommez, réorganisez (par glisser-déposer) ou supprimez-les.

ET AUSSI
• Rouvrez les onglets et fenêtres récemment fermés depuis la page Nouvel onglet.
• Un bouton pour votre assistant IA : Gemini, Copilot, ChatGPT ou Claude.
• Importez votre propre arrière-plan, et assombrissez-le ou floutez-le.
• Gardez l’accent doré par défaut, choisissez votre couleur, ou assortissez-la à l’image d’arrière-plan.
• Entièrement utilisable au clavier : commencez à taper n’importe où pour rechercher.
• Disponible en français et en anglais.

CONFIDENTIALITÉ
Tout reste dans votre navigateur. L’extension n’a pas de serveur et ne collecte rien. Les seules données envoyées sont ce que vous tapez dans la barre de recherche (à votre moteur de recherche, pour les suggestions, que vous pouvez désactiver) et les recherches que vous faites avec votre moteur de recherche.

### Search terms

nouvel onglet, page d’accueil, page de démarrage, recherche, raccourcis, star citizen, thème sombre

## What's new (for the submission notes)

See `CHANGELOG.md`, version 2.1.

## Notes for certification

This extension replaces the new tab page; open a new tab to test it. No account or sign-in is needed.

Permissions:
*   `history`: history suggestions and address completion in the search bar, and removing history from the suggestion list.
*   `topSites`: the most visited sites shown as shortcuts.
*   `bookmarks`: bookmark suggestions in the search bar (read only).
*   `favicon`: site icons for shortcuts and suggestions, from the browser's local icon cache.
*   `sessions`: the "Recently closed" list, so closed tabs can be reopened.
*   `tabs`: needed for the "Recently closed" list to get the titles and addresses of closed tabs (the browser leaves them out otherwise), and to check whether the current tab is a new tab page when the toolbar button is clicked (to open the settings there). Other open tabs are not read or tracked.
*   `search`: searching with the browser's own search engine, when the user chooses "Browser default" in the settings.
*   `storage` / `unlimitedStorage`: settings, custom shortcuts and the user's own background image (stored locally in IndexedDB; `unlimitedStorage` prevents the browser from evicting the saved background under storage pressure).
*   Host permission `https://suggestqueries.google.com/*`: fetching Google search suggestions while typing (Google is the default search engine; suggestions can be turned off in the settings).
*   Optional host permissions for `api.bing.com`, `duckduckgo.com/ac/`, `search.brave.com/api/suggest` and `ac.ecosia.org`: requested only when the user chooses that search engine, or its suggestions, in the settings, to fetch its suggestions instead of Google's.
