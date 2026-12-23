import { state } from './state.js';
import { displaySuggestions, clearSuggestions } from './ui.js';
import { settings, getSearchEngine, hasSuggestPermission } from './settings.js';
import { scoreHistoryItem, findInlineCompletion, applyInlineCompletion } from './autocomplete.js';
import { isPendingDeletion } from './history.js';

// Titles of new tab pages in history, which aren't worth suggesting.
const NEW_TAB_TITLES = new Set(['New Tab', 'New tab', 'Nouvel onglet']);

const MAX_INITIAL_HISTORY = 100;
const MAX_QUERY_HISTORY = 50;
const MAX_SUGGESTIONS = 10;
// While typing, show at most this many bookmarks and history rows before the search suggestions;
// any leftover slots are filled with more of them afterwards.
const MAX_LEADING_BOOKMARKS = 3;
const MAX_LEADING_HISTORY = 4;
// chrome.history.search only covers the last 24 hours unless a startTime is given, so searches pass startTime: 0.

/**
 * Groups history entries by site. Without a query (recent history), the result is ordered by most recent
 * visit; with a query, by frecency (see scoreHistoryItem) so frequently used sites come first.
 */
export function groupHistoryItems(historyItems, query = '') {
    const uniqueHistoryItems = [];
    const seenUrls = new Set();
    for (const item of historyItems) {
        if (item.url && !seenUrls.has(item.url)) {
            uniqueHistoryItems.push(item);
            seenUrls.add(item.url);
        }
    }

    const itemsByDomain = new Map();
    uniqueHistoryItems.forEach(item => {
        try {
            const domain = new URL(item.url).hostname.replace(/^www\./, '');
            if (!itemsByDomain.has(domain)) {
                itemsByDomain.set(domain, []);
            }
            itemsByDomain.get(domain).push(item);
        } catch (e) { /* Ignore invalid URLs */ }
    });

    const processedSuggestions = [];
    for (const [domain, items] of itemsByDomain.entries()) {
        items.sort((a, b) => b.lastVisitTime - a.lastVisitTime);

        const mappedItems = items.map(item => ({
            text: item.title || item.url,
            url: item.url,
            type: 'history',
            id: item.id,
            lastVisitTime: item.lastVisitTime,
            visitCount: item.visitCount,
            typedCount: item.typedCount,
            score: scoreHistoryItem(item, query)
        }));

        if (items.length > 1) {
            const simpleUrlItem = items.find(item => {
                try {
                    const url = new URL(item.url);
                    return url.pathname === '/' && url.search === '' && url.hash === '';
                } catch {
                    return false;
                }
            });

            const groupUrl = simpleUrlItem ? simpleUrlItem.url : items[0].url;

            processedSuggestions.push({
                text: domain,
                url: groupUrl,
                type: 'history',
                isGroup: true,
                items: mappedItems,
                latestVisitTime: items[0].lastVisitTime,
                // The best page counts most, with a little extra for sites used a lot overall.
                score: Math.max(...mappedItems.map(item => item.score)) + 0.1 * mappedItems.reduce((sum, item) => sum + item.score, 0)
            });
        } else {
            processedSuggestions.push(mappedItems[0]);
        }
    }

    if (query) {
        return processedSuggestions.sort((a, b) => b.score - a.score);
    }
    return processedSuggestions.sort((a, b) => {
        const timeA = a.latestVisitTime || a.lastVisitTime || 0;
        const timeB = b.latestVisitTime || b.lastVisitTime || 0;
        return timeB - timeA;
    });
}

export function showInitialSuggestions() {
    if (typeof chrome.history === 'undefined') return;
    if (!settings.historyOnFocus) {
        // Still close any list left over from a previous query (e.g. after clearing the input).
        clearSuggestions();
        return;
    }
    state.abortController.abort();
    state.abortController = new AbortController();
    const { signal } = state.abortController;
    state.suggestionQuery = '';

    chrome.history.search({ text: '', startTime: 0, maxResults: MAX_INITIAL_HISTORY }, (historyItems) => {
        if (signal.aborted) return;
        const filtered = historyItems.filter(item => item.url && !NEW_TAB_TITLES.has(item.title) && !isPendingDeletion(item.url));
        const suggestions = groupHistoryItems(filtered);
        displaySuggestions(suggestions, true);
    });
}

export async function fetchSuggestions(query) {
    state.abortController.abort();
    state.abortController = new AbortController();
    const signal = state.abortController.signal;

    const fetchEngineSuggestions = async () => {
        if (!settings.googleSuggestions) return [];
        const engine = getSearchEngine();
        if (!engine.suggestUrl) return [];
        // Without permission the browser would still send the request (and only hide the answer), so don't send it.
        if (!(await hasSuggestPermission(engine))) return [];
        try {
            const endpoint = engine.suggestUrl.replace('%s', encodeURIComponent(query));
            const res = await fetch(endpoint, { signal, credentials: 'omit' });
            if (!res.ok) return [];
            const data = await res.json();
            const list = engine.suggestFormat === 'bing'
                ? (data?.AS?.Results ?? []).flatMap(result => result.Suggests ?? []).map(s => s?.Txt)
                : (Array.isArray(data?.[1]) ? data[1] : []);
            return list
                .map(s => (typeof s === 'string' ? s : s?.[0]))
                .filter(Boolean)
                .map(text => ({ text, type: 'search' }));
        } catch (error) {
            if (error.name === 'AbortError') return []; 
            return [];
        }
    };

    const fetchHistorySuggestions = async () => {
        if (typeof chrome.history === 'undefined') return { suggestions: [], items: [] };
        try {
            const items = await new Promise((resolve, reject) => {
                chrome.history.search({ text: query, startTime: 0, maxResults: MAX_QUERY_HISTORY }, (results) => {
                    if (chrome.runtime.lastError) {
                        return reject(chrome.runtime.lastError);
                    }
                    // Leave out entries that were just removed but can still be undone.
                    resolve(results.filter(item => !isPendingDeletion(item.url)));
                });
            });
            return { suggestions: groupHistoryItems(items, query), items };
        } catch (error) {
            console.error("Error fetching history suggestions:", error);
            return { suggestions: [], items: [] };
        }
    };

    const fetchBookmarkSuggestions = async () => {
        if (typeof chrome.bookmarks === 'undefined') return [];
        try {
            const items = await new Promise((resolve, reject) => {
                chrome.bookmarks.search(query, (results) => {
                    if (chrome.runtime.lastError) {
                        return reject(chrome.runtime.lastError);
                    }
                    resolve(results);
                });
            });
            const startsWithQuery = (item) => (item.title || '').toLowerCase().startsWith(query.toLowerCase());
            const suggestions = items
                .filter(item => item.url)
                .sort((a, b) => startsWithQuery(b) - startsWithQuery(a))
                .map(item => ({
                    text: item.title || item.url,
                    url: item.url,
                    type: 'bookmark'
                }));
            return suggestions;
        } catch (error) {
            console.error("Error fetching bookmark suggestions:", error);
            return [];
        }
    };

    const [history, engineSuggestions, bookmarkSuggestions] = await Promise.all([
        fetchHistorySuggestions(),
        fetchEngineSuggestions(),
        fetchBookmarkSuggestions()
    ]);

    if (signal.aborted) return; 

    const combined = [];
    const seen = new Set();

    const addSuggestion = (suggestion) => {
        const key = suggestion.url || (suggestion.text || '').toLowerCase();
        if (key && !seen.has(key) && combined.length < MAX_SUGGESTIONS) {
            combined.push(suggestion);
            seen.add(key);
        }
    };

    const historySuggestions = history.suggestions;
    bookmarkSuggestions.slice(0, MAX_LEADING_BOOKMARKS).forEach(addSuggestion);
    historySuggestions.slice(0, MAX_LEADING_HISTORY).forEach(addSuggestion);
    engineSuggestions.forEach(addSuggestion);
    historySuggestions.slice(MAX_LEADING_HISTORY).forEach(addSuggestion);
    bookmarkSuggestions.slice(MAX_LEADING_BOOKMARKS).forEach(addSuggestion);

    state.suggestionQuery = query;
    displaySuggestions(combined);
    applyInlineCompletion(query, findInlineCompletion(query, history.items));
}
