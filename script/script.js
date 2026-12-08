import { state } from './state.js';
import { elements, clearSuggestions } from './ui.js';
import { fetchSuggestions, showInitialSuggestions } from './api.js';
import { debounce, performSearch } from './utils.js';
import { handleSearchInputKeyDown, handleGlobalKeyDown } from './keyboard.js';
import { initBackgroundManager } from './backgroundManager.js';
import { settings, loadSettings, onSettingsChanged, getSearchEngine, getAiAssistant } from './settings.js';

const getAssistantKey = () => settings.aiAssistant;
import { initSettingsPanel } from './settingsPanel.js';
import { initQuickLinks } from './quickLinks.js';
import { initRecentlyClosed } from './recentlyClosed.js';
import { extendInlineCompletion, clearInlineCompletion } from './autocomplete.js';
import { initHistoryUndo, onDeletionUndone } from './history.js';

/** URL of the browser's cached icon for a page. */
function faviconUrl(pageUrl) {
    return chrome.runtime.getURL(`_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=32`);
}

/** Pixels of an image as a data URL, to compare two icons. Null if it can't be loaded. */
async function imageData(src) {
    try {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        canvas.getContext('2d').drawImage(img, 0, 0, 32, 32);
        return canvas.toDataURL();
    } catch {
        return null;
    }
}

// The icon the browser returns for sites it has no icon for (a grey globe), loaded once.
let defaultFaviconData;
function getDefaultFaviconData() {
    defaultFaviconData ??= imageData(faviconUrl('https://unknown-site.invalid/'));
    return defaultFaviconData;
}

/** URL of the assistant's logo in src/ai, or null if there is no such file. */
async function findLogo(key) {
    const url = chrome.runtime.getURL(`src/ai/${key}.svg`);
    try {
        const response = await fetch(url);
        return response.ok ? url : null;
    } catch {
        return null; // Missing files make fetch fail in extension pages.
    }
}

/** Shows one of the AI button's icons: 'gemini', 'mask', 'favicon' or 'generic'. */
function showAiIcon(name) {
    for (const icon of elements.aiButton.querySelectorAll('[data-ai-icon]')) {
        // An attribute rather than .hidden, which SVG elements don't have.
        icon.toggleAttribute('hidden', icon.dataset.aiIcon !== name);
    }
}

let aiIconRequest = 0;

/**
 * Shows the chosen assistant's icon: the built-in one, its logo from src/ai (in the theme colour), its site
 * icon, or a generic chat icon.
 */
async function applyAiIcon(assistant) {
    const request = ++aiIconRequest;
    if (assistant.icon || !assistant.url) {
        showAiIcon(assistant.icon ?? 'gemini');
        return;
    }

    const logo = await findLogo(getAssistantKey());
    if (request !== aiIconRequest) return;
    if (logo) {
        elements.aiButton.style.setProperty('--ai-logo', `url("${logo}")`);
        showAiIcon('mask');
        return;
    }

    const src = faviconUrl(assistant.url);
    const [data, defaultData] = await Promise.all([imageData(src), getDefaultFaviconData()]);
    if (request !== aiIconRequest) return; // The setting changed again meanwhile.

    if (data && data !== defaultData) {
        elements.aiButton.querySelector('[data-ai-icon="favicon"]').src = src;
        showAiIcon('favicon');
    } else {
        showAiIcon('generic');
    }
}

/** Updates the search bar's placeholder and labels for the chosen search engine. */
function applySearchEngine() {
    const label = `Search ${getSearchEngine().name} or type a URL`;
    elements.searchInput.placeholder = label;
    elements.searchInput.title = label;
    elements.searchInput.setAttribute('aria-label', label);
}

/** Shows the AI button for the chosen assistant, or hides it. */
function applyAiAssistant() {
    const assistant = getAiAssistant();
    elements.aiButton.hidden = !assistant.url;
    elements.aiButton.title = `Open ${assistant.name}`;
    elements.aiButton.setAttribute('aria-label', `Open ${assistant.name}`);
    applyAiIcon(assistant).finally(() => elements.aiButton.classList.remove('icon-pending'));
}

function openAiAssistant(inNewTab) {
    const { url } = getAiAssistant();
    if (url) performSearch(url, inNewTab);
}

async function init() {
    await loadSettings();
    initBackgroundManager();

    if (!elements.searchForm || !elements.searchInput || !elements.aiButton || !elements.matchesList || !elements.quickLinksGrid || !elements.searchContainer) {
        console.error("Required elements not found. Check your HTML IDs and classes.");
        return;
    }

    initSettingsPanel();
    applySearchEngine();
    applyAiAssistant();

    onSettingsChanged((changed) => {
        if ('searchEngine' in changed) applySearchEngine();
        if ('aiAssistant' in changed) applyAiAssistant();
    });

    const DEBOUNCE_DELAY = 200;

    // Enter is handled in keyboard.js (it needs to know about Shift); this only covers any other form submission.
    elements.searchForm.addEventListener('submit', (event) => {
        event.preventDefault();
        performSearch(elements.searchInput.value);
    });

    elements.aiButton.addEventListener('mousedown', (e) => {
        e.preventDefault();
        // Left click opens, middle click opens in a new tab; ignore right click and other buttons.
        if (e.button !== 0 && e.button !== 1) return;
        openAiAssistant(e.button === 1 || e.ctrlKey || e.metaKey);
    });

    elements.searchInput.addEventListener('focus', () => {
        state.userFocusedInput = true;
        state.allowInlineCompletion = false;
        const query = elements.searchInput.value.trim();
        if (query.length > 0) {
            fetchSuggestions(query);
        } else {
            elements.searchInput.setAttribute('aria-expanded', 'true');
            showInitialSuggestions();
        }
    });

    elements.searchInput.addEventListener('blur', (event) => {
        state.userFocusedInput = false;
        // Focus moved to another control (e.g. with Tab): close the list. Clicks elsewhere are handled on mousedown.
        if (event.relatedTarget && !elements.searchContainer.contains(event.relatedTarget)) {
            clearSuggestions();
        }
    });

    const debouncedFetchSuggestions = debounce(fetchSuggestions, DEBOUNCE_DELAY);

    elements.searchInput.addEventListener('input', (event) => {
        // Offer inline URL completion only while typing forwards; deleting text shouldn't bring it back.
        const isInsertion = event.inputType?.startsWith('insert') ?? false;
        state.allowInlineCompletion = isInsertion;
        const query = elements.searchInput.value.trim();
        if (isInsertion) {
            extendInlineCompletion();
        } else {
            clearInlineCompletion();
        }
        state.originalUserQuery = query;
        if (query.length > 0) {
            debouncedFetchSuggestions(query);
        } else {
            debouncedFetchSuggestions.cancel();
            showInitialSuggestions();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (document.activeElement === elements.searchInput) {
            handleSearchInputKeyDown(event);
        } else {
            handleGlobalKeyDown(event);
        }
    });

    // The AI button is a div with role="button", so it needs its own keyboard activation.
    elements.aiButton.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openAiAssistant(event.ctrlKey || event.metaKey);
        }
    });

    document.addEventListener('mousedown', (event) => {
        if (!elements.searchContainer.contains(event.target)) {
            clearSuggestions();
        }
    });

    window.addEventListener('blur', () => {
        clearSuggestions();
        state.userFocusedInput = false;
    });

    window.addEventListener('focus', () => {
        if (document.activeElement === elements.searchInput && !state.userFocusedInput) {
            elements.searchInput.blur();
        }
    });

    initQuickLinks();
    initRecentlyClosed();
    initHistoryUndo();

    // After undoing a history deletion, show the entries again if the suggestions are open.
    onDeletionUndone(() => {
        if (document.activeElement !== elements.searchInput) return;
        if (!elements.searchContainer.classList.contains('has-suggestions')) return;
        if (state.isDisplayingInitialSuggestions) {
            showInitialSuggestions();
        } else {
            elements.searchInput.value = state.originalUserQuery;
            fetchSuggestions(state.originalUserQuery.trim());
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
