// First, so the page's text is translated before anything else runs.
import { setLanguage, onLanguageChanged, t } from './i18n.js';
import { state } from './state.js';
import { elements, clearSuggestions, initListAccessibility } from './ui.js';
import { fetchSuggestions, showInitialSuggestions } from './api.js';
import { debounce, performSearch } from './utils.js';
import { handleSearchInputKeyDown, handleGlobalKeyDown } from './keyboard.js';
import { initBackgroundManager } from './backgroundManager.js';
import { initTheme } from './theme.js';
import { settings, loadSettings, onSettingsChanged, getSearchEngine, getAiAssistant } from './settings.js';
import { initSettingsPanel } from './settingsPanel.js';
import { initQuickLinks } from './quickLinks.js';
import { initRecentlyClosed } from './recentlyClosed.js';
import { extendInlineCompletion, clearInlineCompletion } from './autocomplete.js';
import { initHistoryUndo, onDeletionUndone } from './history.js';

/** Shows the chosen assistant's logo on the AI button. */
function showAiIcon(name) {
    for (const icon of elements.aiButton.querySelectorAll('[data-ai-icon]')) {
        // An attribute rather than .hidden, which SVG elements don't have.
        icon.toggleAttribute('hidden', icon.dataset.aiIcon !== name);
    }
}

/** Updates the search bar's placeholder and labels for the chosen search engine. */
function applySearchEngine() {
    const label = t('searchPlaceholder', { engine: getSearchEngine().name });
    elements.searchInput.placeholder = label;
    elements.searchInput.title = label;
    elements.searchInput.setAttribute('aria-label', label);
}

/** Shows the AI button for the chosen assistant, or hides it. */
function applyAiAssistant() {
    const assistant = getAiAssistant();
    elements.aiButton.hidden = !assistant.url;
    elements.aiButton.title = t('openAssistant', { name: assistant.name });
    elements.aiButton.setAttribute('aria-label', t('openAssistant', { name: assistant.name }));
    showAiIcon(settings.aiAssistant);
}

function openAiAssistant(inNewTab) {
    const { url } = getAiAssistant();
    if (url) performSearch(url, inNewTab);
}

async function init() {
    await loadSettings();
    setLanguage(settings.language);
    initBackgroundManager();
    initTheme();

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
        if ('language' in changed) setLanguage(settings.language);
    });
    onLanguageChanged(() => {
        applySearchEngine();
        applyAiAssistant();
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

    initListAccessibility();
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
