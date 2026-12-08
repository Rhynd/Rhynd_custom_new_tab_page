import { state } from './state.js';
import { elements, displayTopSites, clearSuggestions } from './ui.js';
import { fetchSuggestions, showInitialSuggestions } from './api.js';
import { debounce, performSearch } from './utils.js';
import { handleSearchInputKeyDown, handleGlobalKeyDown } from './keyboard.js';
import { initBackgroundManager } from './backgroundManager.js';

function init() {
    initBackgroundManager();

    if (!elements.searchForm || !elements.searchInput || !elements.geminiButton || !elements.matchesList || !elements.quickLinksGrid || !elements.searchContainer) {
        console.error("Required elements not found. Check your HTML IDs and classes.");
        return;
    }

    const DEBOUNCE_DELAY = 200;

    // Enter is handled in keyboard.js (it needs to know about Shift); this only covers any other form submission.
    elements.searchForm.addEventListener('submit', (event) => {
        event.preventDefault();
        performSearch(elements.searchInput.value);
    });

    elements.geminiButton.addEventListener('mousedown', (e) => {
        e.preventDefault();
        // Left click opens, middle click opens in a new tab; ignore right click and other buttons.
        if (e.button !== 0 && e.button !== 1) return;
        const geminiUrl = 'https://gemini.google.com/';
        const openInNewTab = e.button === 1 || e.ctrlKey || e.metaKey;

        performSearch(geminiUrl, openInNewTab);
    });

    elements.searchInput.addEventListener('focus', () => {
        state.userFocusedInput = true;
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

    elements.searchInput.addEventListener('input', () => {
        const query = elements.searchInput.value.trim();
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

    // The Gemini button is a div with role="button", so it needs its own keyboard activation.
    elements.geminiButton.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            performSearch('https://gemini.google.com/', event.ctrlKey || event.metaKey);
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

    displayTopSites();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}