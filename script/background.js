// Toolbar button (also shown in the browser's Extensions menu): opens the settings panel.
// On a new tab page of this extension, the panel opens in that tab; anywhere else, a new tab opens with it.

const NEW_TAB_URL = /^(chrome|edge):\/\/newtab\/?$/i;

chrome.action.onClicked.addListener(async (tab) => {
    const isOurPage = NEW_TAB_URL.test(tab.url ?? '') || (tab.url ?? '').startsWith(chrome.runtime.getURL(''));
    if (isOurPage) {
        try {
            // The new tab page answers only if it is the tab the button was clicked in.
            const opened = await chrome.runtime.sendMessage({ type: 'open-settings', tabId: tab.id });
            if (opened) return;
        } catch {
            // No page answered (e.g. it is still loading); open a new one instead.
        }
    }
    chrome.tabs.create({ url: chrome.runtime.getURL('new_tab.html#settings') });
});
