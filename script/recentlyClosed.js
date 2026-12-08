// "Recently closed" list under the shortcuts, using the sessions API. Clicking an entry restores it.

import { settings, onSettingsChanged } from './settings.js';
import { t, getLanguage, onLanguageChanged } from './i18n.js';

const MAX_ENTRIES = 5;

// Only pages worth reopening; skips closed new tab pages and other browser-internal pages.
function isRestorableUrl(url) {
    return /^(https?|ftp|file):/i.test(url || '');
}

function faviconUrl(pageUrl) {
    return chrome.runtime.getURL(`_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=32`);
}

/** "just now", "5 minutes ago", "2 hours ago", "yesterday"... `seconds` is a Unix time in seconds. */
function formatClosedTime(seconds) {
    const elapsed = Math.max(0, Date.now() / 1000 - seconds);
    const relativeTime = new Intl.RelativeTimeFormat(getLanguage(), { numeric: 'auto' });
    if (elapsed < 60) return t('justNow');
    if (elapsed < 3600) return relativeTime.format(-Math.floor(elapsed / 60), 'minute');
    if (elapsed < 86400) return relativeTime.format(-Math.floor(elapsed / 3600), 'hour');
    return relativeTime.format(-Math.floor(elapsed / 86400), 'day');
}

function toEntries(sessions) {
    const entries = [];
    for (const session of sessions) {
        if (session.tab && isRestorableUrl(session.tab.url)) {
            entries.push({
                sessionId: session.tab.sessionId,
                title: session.tab.title || session.tab.url,
                url: session.tab.url,
                closedAt: session.lastModified
            });
        } else if (session.window) {
            const tabs = (session.window.tabs || []).filter(tab => isRestorableUrl(tab.url));
            if (tabs.length > 0) {
                entries.push({
                    sessionId: session.window.sessionId,
                    title: t('closedWindow', { count: tabs.length }),
                    detail: tabs.map(tab => tab.title || tab.url).join(', '),
                    url: tabs[0].url,
                    isWindow: true,
                    closedAt: session.lastModified
                });
            }
        }
        if (entries.length >= MAX_ENTRIES) break;
    }
    return entries;
}

function createEntry(entry) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'recently-closed-item';
    button.title = entry.isWindow ? entry.detail : entry.url;

    const icon = document.createElement('img');
    icon.className = 'favicon';
    icon.src = faviconUrl(entry.url);
    icon.alt = '';

    const title = document.createElement('span');
    title.className = 'recently-closed-title';
    title.textContent = entry.title;
    if (entry.isWindow) {
        const detail = document.createElement('span');
        detail.className = 'recently-closed-detail';
        detail.textContent = entry.detail;
        title.append(' ', detail);
    }

    const time = document.createElement('span');
    time.className = 'recently-closed-time';
    time.textContent = formatClosedTime(entry.closedAt);

    button.append(icon, title, time);
    button.addEventListener('click', () => {
        chrome.sessions.restore(entry.sessionId).catch(error => console.error('Error restoring session:', error));
    });

    item.appendChild(button);
    return item;
}

export async function renderRecentlyClosed() {
    const section = document.getElementById('recently-closed');
    const list = document.getElementById('recently-closed-list');
    if (!section || !list) return;

    if (!settings.showRecentlyClosed || !chrome.sessions) {
        section.hidden = true;
        list.replaceChildren();
        return;
    }

    try {
        const entries = toEntries(await chrome.sessions.getRecentlyClosed({ maxResults: 25 }));
        list.replaceChildren(...entries.map(createEntry));
        section.hidden = entries.length === 0;
    } catch (error) {
        console.error('Error loading recently closed tabs:', error);
        section.hidden = true;
    }
}

export function initRecentlyClosed() {
    renderRecentlyClosed();
    chrome.sessions?.onChanged.addListener(renderRecentlyClosed);
    onLanguageChanged(renderRecentlyClosed);
    onSettingsChanged((changed) => {
        if ('showRecentlyClosed' in changed) renderRecentlyClosed();
    });
}
