// The Chrome Web Store build (no host permissions at install): the browser's own search engine is the default.
import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const calls = [];
let settingsModule;
let performSearch;

before(async () => {
    globalThis.window = { location: { href: '' } };
    globalThis.chrome = {
        runtime: { getManifest: () => ({ optional_host_permissions: ['https://suggestqueries.google.com/*'] }) },
        search: { query: async (options) => { calls.push(['search', options]); } },
        tabs: { create: async (options) => { calls.push(['create', options]); return { id: 7 }; } }
    };
    settingsModule = await import('../script/settings.js');
    ({ performSearch } = await import('../script/utils.js'));
});

beforeEach(() => {
    calls.length = 0;
    window.location.href = '';
    settingsModule.settings.searchEngine = settingsModule.DEFAULT_SETTINGS.searchEngine;
});

describe('browser search engine', () => {
    it('is the default, with suggestions off until a source is chosen', () => {
        const { settings, DEFAULT_SETTINGS, SEARCH_ENGINES, getSuggestionEngine } = settingsModule;
        assert.equal(DEFAULT_SETTINGS.searchEngine, 'browser');
        assert.equal(getSuggestionEngine(), null);
        settings.suggestionSource = 'ecosia';
        assert.equal(getSuggestionEngine(), SEARCH_ENGINES.ecosia);
        settings.searchEngine = 'bing'; // A chosen engine uses its own suggestions.
        assert.equal(getSuggestionEngine(), SEARCH_ENGINES.bing);
        settings.suggestionSource = 'none';
    });

    it('searches through chrome.search in this tab', () => {
        performSearch('star citizen');
        assert.deepEqual(calls, [['search', { text: 'star citizen', disposition: 'CURRENT_TAB' }]]);
        assert.equal(window.location.href, '');
    });

    it('searches in a background tab', async () => {
        performSearch('star citizen', true);
        await new Promise(resolve => setTimeout(resolve));
        assert.deepEqual(calls, [
            ['create', { url: 'about:blank', active: false }],
            ['search', { text: 'star citizen', tabId: 7 }]
        ]);
    });

    it('still opens addresses directly, and uses another engine when chosen', () => {
        performSearch('example.com');
        assert.equal(window.location.href, 'https://example.com');
        settingsModule.settings.searchEngine = 'bing';
        performSearch('star citizen');
        assert.equal(window.location.href, 'https://www.bing.com/search?q=star%20citizen');
        assert.equal(calls.length, 0);
    });
});
