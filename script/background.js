// Toolbar button (also shown in the browser's Extensions menu): opens the settings panel.
// On a new tab page of this extension, the panel opens in that tab; anywhere else, a new tab opens with it.

import { deleteDomainHistory } from './history.js'; // Only uses chrome.history, never the page.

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

// Completes pending history deletions even if the new tab page closes before the async calls finish.
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== 'delete-history') return false;
    const urls = Array.isArray(message.urls) ? message.urls : [];
    const domain = typeof message.domain === 'string' ? message.domain : null;
    const work = domain
        ? deleteDomainHistory(domain, urls)
        : Promise.all(urls.map(url => chrome.history?.deleteUrl({ url })));
    work.then(() => sendResponse(true)).catch(() => sendResponse(false));
    return true;
});
