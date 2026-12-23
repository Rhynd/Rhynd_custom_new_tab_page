import { getSearchEngine } from './settings.js';

export function debounce(func, delay) {
    let timeoutId; 
    const debouncedFunc = function(...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
            func.apply(this, args);
        }, delay);
    };

    debouncedFunc.cancel = () => {
        clearTimeout(timeoutId);
    };

    return debouncedFunc;
}

// Schemes that are navigated to as-is when typed explicitly (e.g. "edge://flags", "about:blank").
const KNOWN_SCHEME = /^(https?|ftp|file|edge|chrome|chrome-extension|extension|about|view-source|mailto):/i;

// Common file extensions that are not real top-level domains, so "node.js" or "index.html" get searched.
const NON_TLD_EXTENSIONS = new Set([
    'js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'json', 'html', 'htm', 'css', 'scss', 'xml', 'yaml', 'yml',
    'txt', 'csv', 'log', 'ini', 'cfg', 'exe', 'dll', 'msi', 'bat', 'cmd', 'ps1', 'pdf', 'doc', 'docx',
    'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp', 'ico', 'mp3', 'mp4',
    'wav', 'mkv', 'avi', 'mov', 'zip', 'rar', 'tar', 'gz', 'iso', 'java', 'cpp', 'hpp', 'cs', 'php', 'rb',
    'lua', 'vue', 'jar', 'apk'
]);

const HOST_LABEL = /^[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?$/u;
const TLD = /^(?:\p{L}{2,63}|xn--[a-z0-9-]+)$/u;

function isIPv4(host) {
    const parts = host.split('.');
    return parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

/**
 * Returns the URL to navigate to if the input looks like a web address, or null if it should be searched.
 */
export function toNavigableUrl(input) {
    const text = (input || '').trim();
    if (!text || /\s/.test(text)) return null;

    if (KNOWN_SCHEME.test(text)) {
        return URL.canParse(text) ? text : null;
    }

    const authority = text.split(/[/?#]/)[0];
    if (authority.includes('@')) return null; // Looks like an e-mail address.

    const portMatch = /:\d{1,5}$/.exec(authority);
    const host = (portMatch ? authority.slice(0, -portMatch[0].length) : authority).toLowerCase();

    // Local addresses usually don't serve HTTPS.
    if (host === 'localhost' || isIPv4(host) || /^\[[0-9a-f:.]+\]$/.test(host)) {
        return `http://${text}`;
    }

    const labels = host.split('.');
    if (!labels.every(label => HOST_LABEL.test(label))) return null;

    // Single-word hosts (intranet names) only count as URLs with a port or a trailing slash: "nas:5000", "router/".
    if (labels.length === 1) {
        return portMatch || text === `${authority}/` ? `http://${text}` : null;
    }

    const tld = labels[labels.length - 1];
    if (!TLD.test(tld) || NON_TLD_EXTENSIONS.has(tld)) return null;

    return `https://${text}`;
}

/** Searches with the browser's own search engine (Chrome Web Store build only). */
async function searchWithBrowser(text, inNewTab) {
    if (!inNewTab) return chrome.search.query({ text, disposition: 'CURRENT_TAB' });
    // Disposition NEW_TAB would switch to the new tab; open one in the background like the other engines do.
    const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
    return chrome.search.query({ text, tabId: tab.id });
}

export function performSearch(queryOrUrl, inNewTab = false) {
    const query = (queryOrUrl || '').trim();
    if (!query) return;

    const { searchUrl } = getSearchEngine();
    const address = toNavigableUrl(query);
    if (!address && !searchUrl) {
        searchWithBrowser(query, inNewTab).catch(error => console.error('Error searching:', error));
        return;
    }
    const targetUrl = address ?? searchUrl.replace('%s', encodeURIComponent(query));

    if (inNewTab) {
        chrome.tabs.create({ url: targetUrl, active: false });
    } else if (/^https?:/i.test(targetUrl)) {
        window.location.href = targetUrl;
    } else {
        // Extension pages can't navigate to browser-internal URLs (edge://, about:, file://) via location.
        chrome.tabs.getCurrent((tab) => {
            if (tab?.id !== undefined) {
                chrome.tabs.update(tab.id, { url: targetUrl });
            } else {
                chrome.tabs.update({ url: targetUrl });
            }
        });
    }
}
