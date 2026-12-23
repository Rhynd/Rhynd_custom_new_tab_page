// The Chrome Web Store build: chrome.search exists, so the browser's own search engine is the default.
import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const calls = [];
let settingsModule;
let performSearch;

before(async () => {
    globalThis.window = { location: { href: '' } };
    globalThis.chrome = {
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
    it('is the default, and has no suggestions of its own', async () => {
        assert.equal(settingsModule.DEFAULT_SETTINGS.searchEngine, 'browser');
        assert.equal(await settingsModule.hasSuggestPermission(), false);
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
