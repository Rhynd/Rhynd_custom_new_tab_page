# Chrome Web Store Listing

Text and assets for the [Chrome Web Store dashboard](https://chrome.google.com/webstore/devconsole). The name and summary come from the package (`_locales`).

## Package

Upload `dist\NewTab_Extension-<version>-chrome.zip`, built with `tools\package.ps1`. Don't upload the Edge zip: it searches with Google by default, and the store requires new tab pages to use the browser's own search engine through `chrome.search`.

## Store listing tab

*   **Category:** the closest to productivity / new tab
*   **Store icon:** `icons/icon128.png`
*   **Screenshots:** `store/screenshots/chrome/en` and `store/screenshots/chrome/fr` (to retake them: `STORE=chrome node tools/screenshots/capture.mjs`)
*   **Small promo tile (optional):** `store/promo-440x280.png`
*   **Homepage URL:** https://github.com/Rhynd/Rhynd_custom_new_tab_page
*   **Support URL:** https://github.com/Rhynd/Rhynd_custom_new_tab_page/issues
*   **Mature content:** No

### Description (English)

Replace the default new tab page with a clean, dark start page with gold accents and a wallpaper shot in Star Citizen (or your own image).

SEARCH
• Search with your browser's own search engine, or type an address directly. You can also choose another search engine in the settings.
• Suggestions combine your bookmarks and your history (plus search suggestions, if you turn them on in the settings), with matching text in bold.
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
Everything stays in your browser. The extension has no servers and collects nothing. By default, nothing you type is sent anywhere until you search. If you turn on search suggestions, or choose another search engine, what you type is sent to the search engine you chose to get suggestions. You can turn them off at any time.

### Description (French)

Remplacez la page Nouvel onglet par défaut par une page d’accueil sombre et épurée, aux accents dorés, avec un fond d’écran pris dans Star Citizen (ou votre propre image).

RECHERCHE
• Recherchez avec le moteur de recherche de votre navigateur, ou saisissez directement une adresse. Vous pouvez aussi choisir un autre moteur dans les paramètres.
• Les suggestions combinent vos favoris et votre historique (et des suggestions de recherche, si vous les activez dans les paramètres), avec le texte correspondant en gras.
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
Tout reste dans votre navigateur. L’extension n’a pas de serveur et ne collecte rien. Par défaut, rien de ce que vous tapez n’est envoyé avant que vous lanciez une recherche. Si vous activez les suggestions de recherche, ou choisissez un autre moteur, ce que vous tapez est envoyé au moteur choisi pour obtenir des suggestions. Vous pouvez les désactiver à tout moment.

## Privacy tab

**Single purpose**

Replaces the new tab page with a customisable start page: a search bar, shortcuts and recently closed tabs.

**Permission justifications**

*   `history`: Suggests pages from the user's history and completes addresses while they type in the new tab page's search bar, and lets them remove history entries from that list. Processed locally only.
*   `topSites`: Shows the user's most visited sites as shortcuts on the new tab page.
*   `bookmarks`: Suggests matching bookmarks in the search bar. Read only, processed locally.
*   `storage`: Saves the user's settings and custom shortcuts.
*   `unlimitedStorage`: Keeps the background image the user uploads, stored locally, from being evicted by the browser.
*   `favicon`: Shows site icons next to shortcuts, suggestions and recently closed tabs, from the browser's local icon cache.
*   `sessions`: Shows the "Recently closed" list and reopens a closed tab or window when the user clicks it.
*   `tabs`: Gets the titles and addresses of recently closed tabs, and checks whether the current tab is the new tab page when the toolbar button is clicked, to open the settings there. Other open tabs are not read or tracked.
*   `search`: Sends searches from the new tab page to the browser's default search engine, respecting the user's search settings.
*   Host permissions (all optional): Requested only if the user turns on search suggestions or chooses another search engine in the settings, to fetch suggestions from the engine they chose while they type. Not used with the default setting.

**Remote code:** No, I am not using remote code.

**Privacy policy URL:** https://github.com/Rhynd/Rhynd_custom_new_tab_page/blob/master/PRIVACY_POLICY.md

## Test instructions

Open a new tab. No account or sign-in is needed. Searches use the browser's default search engine through chrome.search. The settings (gear button, bottom right) offer other engines as an opt-in.
