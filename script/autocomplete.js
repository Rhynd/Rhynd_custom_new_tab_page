// Ranking of history results and omnibox-style inline URL completion.

import { state } from './state.js';

const DAY = 24 * 60 * 60 * 1000;

function recencyWeight(lastVisitTime) {
    const ageDays = (Date.now() - (lastVisitTime || 0)) / DAY;
    if (ageDays < 4) return 1;
    if (ageDays < 14) return 0.7;
    if (ageDays < 31) return 0.5;
    if (ageDays < 90) return 0.3;
    return 0.1;
}

function hostOf(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
}

/**
 * Frecency score of a history entry for a query: how often it was visited (typed visits count extra),
 * weighted by how recently, with a boost when the query matches the start of the site or the title.
 */
export function scoreHistoryItem(item, query = '') {
    let score = (1 + (item.visitCount || 0) + 2 * (item.typedCount || 0)) * recencyWeight(item.lastVisitTime);
    const q = query.trim().toLowerCase();
    if (q) {
        if (hostOf(item.url).startsWith(q)) {
            score *= 3;
        } else if ((item.title || '').toLowerCase().split(/\W+/).some(word => word.startsWith(q))) {
            score *= 1.5;
        }
    }
    return score;
}

// --- Inline completion ---

/** The text the user actually typed: the input value without a selected inline completion at its end. */
export function getTypedText() {
    const input = document.getElementById('search-input');
    const { value, selectionStart, selectionEnd } = input;
    if (state.inlineCompletion && selectionEnd === value.length && selectionStart < selectionEnd) {
        return value.slice(0, selectionStart);
    }
    return value;
}

/**
 * Finds a site in the history results whose address starts with the query, e.g. "you" -> "youtube.com".
 * Only sites visited a few times (or typed before) are completed, like the browser's own address bar.
 */
export function findInlineCompletion(query, historyItems) {
    const q = query.toLowerCase();
    if (!q || /\s/.test(q)) return null;

    const ranked = historyItems
        .filter(item => item.url && ((item.typedCount || 0) > 0 || (item.visitCount || 0) >= 3))
        .sort((a, b) => scoreHistoryItem(b, query) - scoreHistoryItem(a, query));

    for (const item of ranked) {
        let url;
        try {
            url = new URL(item.url);
        } catch {
            continue;
        }
        if (!/^https?:$/.test(url.protocol)) continue;

        const host = url.hostname;
        const bareHost = host.replace(/^www\./, '');
        if (q.includes('/')) {
            // Complete a path once the user has typed past the host.
            const path = `${url.pathname}${url.search}`;
            for (const candidate of [`${bareHost}${path}`, `${host}${path}`]) {
                if (candidate.toLowerCase().startsWith(q) && candidate.length > q.length) {
                    return { text: candidate, url: item.url };
                }
            }
        } else {
            for (const candidate of [bareHost, host]) {
                if (candidate.toLowerCase().startsWith(q) && candidate.length > q.length) {
                    return { text: candidate, url: `${url.protocol}//${host}/` };
                }
            }
        }
    }
    return null;
}

function showCompletion(input, typed, completion) {
    input.value = typed + completion.text.slice(typed.length);
    input.setSelectionRange(typed.length, input.value.length);
    state.inlineCompletion = { text: input.value, url: completion.url };
}

/** Shows a completion after suggestions load, if the input still holds the query they were fetched for. */
export function applyInlineCompletion(query, completion) {
    const input = document.getElementById('search-input');
    if (!completion || !state.allowInlineCompletion || document.activeElement !== input) return;

    const typed = getTypedText();
    const caretAtEnd = input.selectionEnd === input.value.length;
    if (typed !== query || !caretAtEnd) return;
    if (input.value.toLowerCase() === completion.text.toLowerCase() && state.inlineCompletion) return;
    showCompletion(input, typed, completion);
}

/**
 * Called on every insertion while typing. If the new text is still a prefix of the current completion,
 * keep showing it straight away instead of waiting for the next suggestions request.
 */
export function extendInlineCompletion() {
    const input = document.getElementById('search-input');
    const current = state.inlineCompletion;
    const typed = input.value;
    if (current && current.text.toLowerCase().startsWith(typed.toLowerCase()) && typed.length < current.text.length) {
        showCompletion(input, typed, { text: current.text, url: current.url });
    } else {
        state.inlineCompletion = null;
    }
}

/** Drops the current completion; with `removeText`, also removes the completed (selected) text. */
export function clearInlineCompletion({ removeText = false } = {}) {
    if (removeText && state.inlineCompletion) {
        const input = document.getElementById('search-input');
        input.value = getTypedText();
    }
    state.inlineCompletion = null;
}

/** The URL to open when Enter is pressed on an inline completion, if one is showing. */
export function getInlineCompletionUrl() {
    const input = document.getElementById('search-input');
    return state.inlineCompletion && input.value === state.inlineCompletion.text ? state.inlineCompletion.url : null;
}
