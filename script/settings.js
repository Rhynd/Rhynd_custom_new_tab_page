// User settings, stored in chrome.storage.sync so they follow the user's browser profile across devices.

const STORAGE_AREA = globalThis.chrome?.storage?.sync ? 'sync' : 'local';
const STORAGE_KEY = 'settings';

// suggestUrl: where suggestions come from while typing. suggestPermission: the host permission needed to read them
// (Google's is granted at install; the others are optional and requested when the engine is chosen).
// suggestFormat: 'list' is ["query", ["suggestion", ...]]; Bing has its own format.
//
// 'browser' is the browser's own search engine, used through chrome.search. The extension can't know which engine
// that is, so it has no suggestUrl; the user chooses where its suggestions come from (suggestionSource).
export const SEARCH_ENGINES = {
    browser: { name: 'Browser default', nameKey: 'engineBrowser' },
    google: {
        name: 'Google',
        searchUrl: 'https://www.google.com/search?q=%s',
        suggestUrl: 'https://suggestqueries.google.com/complete/search?client=chrome&q=%s',
        suggestPermission: 'https://suggestqueries.google.com/*',
        suggestFormat: 'list'
    },
    bing: {
        name: 'Bing',
        searchUrl: 'https://www.bing.com/search?q=%s',
        suggestUrl: 'https://api.bing.com/qsonhs.aspx?type=cb&q=%s',
        suggestPermission: 'https://api.bing.com/*',
        suggestFormat: 'bing'
    },
    duckduckgo: {
        name: 'DuckDuckGo',
        searchUrl: 'https://duckduckgo.com/?q=%s',
        suggestUrl: 'https://duckduckgo.com/ac/?q=%s&type=list',
        suggestPermission: 'https://duckduckgo.com/ac/*',
        suggestFormat: 'list'
    },
    brave: {
        name: 'Brave Search',
        searchUrl: 'https://search.brave.com/search?q=%s',
        suggestUrl: 'https://search.brave.com/api/suggest?q=%s',
        suggestPermission: 'https://search.brave.com/api/suggest*',
        suggestFormat: 'list'
    },
    ecosia: {
        name: 'Ecosia',
        searchUrl: 'https://www.ecosia.org/search?q=%s',
        suggestUrl: 'https://ac.ecosia.org/autocomplete?q=%s&type=list',
        suggestPermission: 'https://ac.ecosia.org/*',
        suggestFormat: 'list'
    }
};

// Where suggestions come from when searching with the browser's own engine.
const { browser: _browser, ...SUGGESTING_ENGINES } = SEARCH_ENGINES;
export const SUGGESTION_SOURCES = {
    none: { nameKey: 'suggestionsOff' },
    ...SUGGESTING_ENGINES
};

// The Chrome Web Store requires the browser's own engine to be the default. Its build is the one without access to
// Google's suggestions at install (see tools/package.ps1).
const manifest = globalThis.chrome?.runtime?.getManifest?.();
const IS_CHROME_STORE_BUILD = Boolean(manifest && !manifest.host_permissions?.length);

export const AI_ASSISTANTS = {
    gemini: { name: 'Gemini', url: 'https://gemini.google.com/' },
    copilot: { name: 'Copilot', url: 'https://copilot.microsoft.com/' },
    chatgpt: { name: 'ChatGPT', url: 'https://chatgpt.com/' },
    claude: { name: 'Claude', url: 'https://claude.ai/' },
    none: { name: 'Hidden', nameKey: 'aiHidden', url: null }
};

// nameKey: translated name (see strings.js); options without one use their name as is.
export const ACCENT_MODES = {
    default: { nameKey: 'accentDefault' },
    custom: { nameKey: 'accentCustom' },
    background: { nameKey: 'accentBackground' }
};

// Language names are always shown in their own language.
export const LANGUAGES = {
    auto: { nameKey: 'languageAuto' },
    en: { name: 'English' },
    fr: { name: 'Français' }
};

export const DEFAULT_SETTINGS = Object.freeze({
    searchEngine: IS_CHROME_STORE_BUILD ? 'browser' : 'google',
    googleSuggestions: true, // Suggestions from the chosen search engine (the name predates the engine choice).
    suggestionSource: 'none', // Used instead of googleSuggestions when searchEngine is 'browser'.
    historyOnFocus: true,
    aiAssistant: 'gemini',
    quickLinksCount: 8,
    showRecentlyClosed: true,
    backgroundDim: 0, // Percent of black overlay.
    backgroundBlur: 0, // Pixels.
    accentMode: 'default',
    accentColor: '#dec663', // The picker's colour for accentMode 'custom'; starts as the default gold.
    language: 'auto'
});

// Live settings object; always holds a complete, valid set of values.
export const settings = { ...DEFAULT_SETTINGS };

const listeners = new Set();

function isValid(key, value) {
    if (!(key in DEFAULT_SETTINGS) || typeof value !== typeof DEFAULT_SETTINGS[key]) return false;
    if (key === 'searchEngine') return value in SEARCH_ENGINES;
    if (key === 'suggestionSource') return value in SUGGESTION_SOURCES;
    if (key === 'aiAssistant') return value in AI_ASSISTANTS;
    if (key === 'accentMode') return value in ACCENT_MODES;
    if (key === 'language') return value in LANGUAGES;
    if (key === 'accentColor') return /^#[0-9a-f]{6}$/i.test(value);
    if (typeof value === 'number') return Number.isFinite(value) && value >= 0;
    return true;
}

/** Applies valid values to the live settings and notifies listeners of the keys that actually changed. */
function applyValues(values) {
    const changed = {};
    for (const [key, value] of Object.entries(values ?? {})) {
        if (isValid(key, value) && settings[key] !== value) {
            settings[key] = value;
            changed[key] = value;
        }
    }
    if (Object.keys(changed).length > 0) {
        listeners.forEach(listener => listener(changed));
    }
}

export async function loadSettings() {
    if (!chrome.storage) return;
    try {
        const stored = (await chrome.storage[STORAGE_AREA].get(STORAGE_KEY))[STORAGE_KEY];
        for (const [key, value] of Object.entries(stored ?? {})) {
            if (isValid(key, value)) settings[key] = value;
        }
    } catch (error) {
        console.error('Error loading settings:', error);
    }

    // Keep other open new tab pages in sync.
    chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === STORAGE_AREA && changes[STORAGE_KEY]) {
            applyValues({ ...DEFAULT_SETTINGS, ...changes[STORAGE_KEY].newValue });
        }
    });
}

/**
 * Changes settings and notifies listeners. Pass `persist: false` for live previews (e.g. while dragging a
 * slider) to avoid hitting the sync storage write quota; persist once the change is final.
 */
export async function updateSettings(values, { persist = true } = {}) {
    applyValues(values);
    if (!persist || !chrome.storage) return;
    try {
        await chrome.storage[STORAGE_AREA].set({ [STORAGE_KEY]: { ...settings } });
    } catch (error) {
        console.error('Error saving settings:', error);
    }
}

export function resetSettings() {
    return updateSettings({ ...DEFAULT_SETTINGS });
}

/** Registers a callback receiving an object of the settings that changed. */
export function onSettingsChanged(listener) {
    listeners.add(listener);
}

export function getSearchEngine() {
    return SEARCH_ENGINES[settings.searchEngine];
}

/** The engine to get suggestions from, or null if they are turned off. */
export function getSuggestionEngine() {
    const engine = getSearchEngine();
    if (engine.suggestUrl) return settings.googleSuggestions ? engine : null;
    return settings.suggestionSource === 'none' ? null : SEARCH_ENGINES[settings.suggestionSource];
}

/** Whether the extension may read suggestions from an engine. */
export async function hasSuggestPermission(engine) {
    try {
        return await chrome.permissions.contains({ origins: [engine.suggestPermission] });
    } catch {
        return false;
    }
}

export function getAiAssistant() {
    return AI_ASSISTANTS[settings.aiAssistant];
}
