const DOMAIN_SEARCH_BATCH = 1000;
const MAX_DOMAIN_SEARCH_ROUNDS = 50;

/** Hostname without a leading "www.", used to group and delete history by site. */
export function getDomain(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return null;
    }
}

/**
 * Deletes every history entry for a site, not just the ones currently shown in the suggestions.
 * `knownUrls` are deleted too, in case the search misses any of them.
 */
export async function deleteDomainHistory(domain, knownUrls = []) {
    if (!chrome.history) return;

    await Promise.all(knownUrls.map(url => chrome.history.deleteUrl({ url })));

    // history.search matches the text against titles as well, so filter on the hostname and repeat
    // until no matching entries are left.
    for (let round = 0; round < MAX_DOMAIN_SEARCH_ROUNDS; round++) {
        const results = await chrome.history.search({ text: domain, startTime: 0, maxResults: DOMAIN_SEARCH_BATCH });
        const matching = results.filter(item => getDomain(item.url) === domain);
        if (matching.length === 0) break;

        await Promise.all(matching.map(item => chrome.history.deleteUrl({ url: item.url })));
        if (results.length < DOMAIN_SEARCH_BATCH) break;
    }
}

// --- Undoable deletion ---
//
// The history API can't restore deleted entries, so deletions are delayed instead: the item disappears from
// the suggestions straight away, a toast offers "Undo", and the entries are only deleted once the toast
// times out, another deletion starts, or the page is left.

const UNDO_TIMEOUT = 6000;

let pending = null; // { urls: string[], domain: string | null, timer: number }
const undoListeners = new Set();

/** Whether a history entry is waiting to be deleted (so it shouldn't be shown as a suggestion). */
export function isPendingDeletion(url) {
    if (!pending || !url) return false;
    return pending.urls.includes(url) || (pending.domain !== null && getDomain(url) === pending.domain);
}

function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.querySelector('#toast-message').textContent = message;
    toast.hidden = false;
}

function hideToast() {
    const toast = document.getElementById('toast');
    if (toast) toast.hidden = true;
}

/** Performs the pending deletion now. Set `viaBackground` when the page is unloading so the service worker finishes it. */
export function commitPendingDeletion({ viaBackground = false } = {}) {
    if (!pending) return Promise.resolve();
    const { urls, domain, timer } = pending;
    pending = null;
    clearTimeout(timer);
    hideToast();

    if (viaBackground && globalThis.chrome?.runtime?.sendMessage) {
        return chrome.runtime.sendMessage({ type: 'delete-history', urls, domain }).catch(() => {
            if (!chrome.history) return;
            return domain
                ? deleteDomainHistory(domain, urls)
                : Promise.all(urls.map(url => chrome.history.deleteUrl({ url })));
        });
    }

    if (!globalThis.chrome?.history) return Promise.resolve();

    const deletion = domain
        ? deleteDomainHistory(domain, urls)
        : Promise.all(urls.map(url => chrome.history.deleteUrl({ url })));
    return deletion.catch(error => console.error('Error deleting history:', error));
}

/**
 * Schedules history entries for deletion and shows the undo toast. Pass `domain` to remove all history for
 * a site. Any deletion already waiting is carried out first.
 */
export function scheduleHistoryDeletion({ urls = [], domain = null, message }) {
    commitPendingDeletion();
    pending = { urls, domain, timer: setTimeout(commitPendingDeletion, UNDO_TIMEOUT) };
    showToast(message);
}

export function undoPendingDeletion() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending = null;
    hideToast();
    undoListeners.forEach(listener => listener());
}

/** Registers a callback run after a deletion is undone (e.g. to show the entries again). */
export function onDeletionUndone(listener) {
    undoListeners.add(listener);
}

export function initHistoryUndo() {
    document.getElementById('toast-undo')?.addEventListener('click', undoPendingDeletion);

    // Ctrl+Z (Cmd+Z) undoes while the toast is showing, including from the search bar.
    document.addEventListener('keydown', (event) => {
        if (pending && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey
            && event.key.toLowerCase() === 'z' && !event.target.closest?.('dialog')) {
            event.preventDefault();
            undoPendingDeletion();
        }
    });

    // Don't lose a deletion when the page is closed, navigated away from, or switched away from.
    window.addEventListener('pagehide', () => commitPendingDeletion({ viaBackground: true }));
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') commitPendingDeletion({ viaBackground: true });
    });
}
