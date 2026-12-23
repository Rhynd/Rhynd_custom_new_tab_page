import { settings, updateSettings, resetSettings, onSettingsChanged, getSearchEngine, getSuggestionEngine, hasSuggestPermission, SEARCH_ENGINES, SUGGESTION_SOURCES, AI_ASSISTANTS, ACCENT_MODES, LANGUAGES } from './settings.js';
import { t, onLanguageChanged } from './i18n.js';
import { setCustomBackground, resetBackground, hasCustomBackground, onBackgroundChanged } from './backgroundManager.js';

const SELECT_OPTIONS = {
    searchEngine: SEARCH_ENGINES,
    suggestionSource: SUGGESTION_SOURCES,
    aiAssistant: AI_ASSISTANTS,
    accentMode: ACCENT_MODES,
    language: LANGUAGES
};

/** Fills a settings dropdown with its options, named in the current language. */
function fillSelect(control, options) {
    control.replaceChildren(...Object.entries(options).map(([value, option]) =>
        new Option(option.nameKey ? t(option.nameKey) : option.name, value)));
    control.value = String(settings[control.dataset.setting]);
}

const CUSTOM_DROPDOWNS = CSS.supports('appearance', 'base-select');

/**
 * Marks a dropdown whose list opens above it (Edge does this when there isn't room below), so the CSS joins the
 * box and the list on the right side. Guessed just before the list opens, then checked once it's shown.
 */
function trackPickerSide(select) {
    const update = () => {
        const box = select.getBoundingClientRect();
        let open = false;
        try {
            open = select.matches(':open');
        } catch {
            // :open not supported.
        }
        const firstOption = open ? select.options[0]?.getBoundingClientRect() : null;
        if (firstOption?.height) {
            select.classList.toggle('picker-above', firstOption.top < box.top);
            return;
        }
        const listHeight = select.options.length * box.height + 4;
        select.classList.toggle('picker-above', window.innerHeight - box.bottom < listHeight);
    };
    const updateAroundOpening = () => {
        update();
        requestAnimationFrame(update);
    };
    select.addEventListener('pointerdown', updateAroundOpening);
    select.addEventListener('keydown', updateAroundOpening);
}

function getControls(dialog) {
    return Array.from(dialog.querySelectorAll('[data-setting]'));
}

function formatRangeValue(input) {
    return `${input.value}${input.dataset.unit ?? ''}`;
}

/** Shows the current settings in the panel's controls. */
function syncControls(dialog) {
    for (const control of getControls(dialog)) {
        const value = settings[control.dataset.setting];
        if (control.type === 'checkbox') {
            control.checked = value;
        } else {
            control.value = String(value);
        }
        if (control.type === 'range') {
            const output = control.parentElement.querySelector('output');
            if (output) output.value = formatRangeValue(control);
        }
    }
    // The colour picker only applies to a custom accent colour.
    const accentColorRow = dialog.querySelector('#accent-color-row');
    if (accentColorRow) accentColorRow.hidden = settings.accentMode !== 'custom';
}

/** Names the chosen engine in the suggestions setting, and says if the browser hasn't allowed its suggestions. */
async function syncSuggestionsInfo(dialog) {
    const engine = getSearchEngine();
    // With the browser's own engine, a menu to choose where suggestions come from replaces the on/off setting.
    dialog.querySelector('[data-setting="googleSuggestions"]').closest('.setting-row').hidden = !engine.suggestUrl;
    dialog.querySelector('[data-setting="suggestionSource"]').closest('.setting-row').hidden = Boolean(engine.suggestUrl);
    dialog.querySelector('#suggestions-label').textContent = t('showSuggestions', { engine: engine.name });
    const source = getSuggestionEngine();
    const allowed = !source || await hasSuggestPermission(source);
    dialog.querySelector('#suggestions-status').textContent = allowed
        ? ''
        : t('suggestionsPermission', { engine: source.name });
}

/**
 * Asks the browser for permission to read the engine's suggestions. Must be called straight from the user's
 * click or key press (before any await), or the browser refuses to ask.
 */
function requestSuggestPermission(engineKey) {
    const engine = SEARCH_ENGINES[engineKey];
    if (!engine?.suggestPermission) return Promise.resolve(false);
    return chrome.permissions.request({ origins: [engine.suggestPermission] }).catch(() => false);
}

function readControlValue(control) {
    if (control.type === 'checkbox') return control.checked;
    if (control.type === 'range') return Number(control.value);
    return control.value;
}

function bindControls(dialog) {
    for (const control of getControls(dialog)) {
        const key = control.dataset.setting;

        if (control.tagName === 'SELECT' && SELECT_OPTIONS[key]) {
            fillSelect(control, SELECT_OPTIONS[key]);
            onLanguageChanged(() => fillSelect(control, SELECT_OPTIONS[key]));
            if (CUSTOM_DROPDOWNS) trackPickerSide(control);
        }

        if (control.type === 'range' || control.type === 'color') {
            // Preview while dragging (or picking a colour), save once released.
            control.addEventListener('input', () => {
                const output = control.parentElement.querySelector('output');
                if (output) output.value = formatRangeValue(control);
                updateSettings({ [key]: readControlValue(control) }, { persist: false });
            });
        }

        control.addEventListener('change', async () => {
            const value = readControlValue(control);
            // Choosing an engine, or turning suggestions on, asks for permission to read that engine's suggestions.
            let permissionRequest;
            if (key === 'searchEngine' && settings.googleSuggestions) permissionRequest = requestSuggestPermission(value);
            if (key === 'suggestionSource') permissionRequest = requestSuggestPermission(value);
            if (key === 'googleSuggestions' && value) permissionRequest = requestSuggestPermission(settings.searchEngine);

            await updateSettings({ [key]: value });
            await permissionRequest;
            syncSuggestionsInfo(dialog);
        });
    }
}

function bindBackgroundControls(dialog) {
    const uploadButton = dialog.querySelector('#bg-upload-btn');
    const resetButton = dialog.querySelector('#bg-reset-btn');
    const fileInput = dialog.querySelector('#bg-upload');
    const status = dialog.querySelector('#bg-status');

    const setStatus = (message) => {
        if (status) status.textContent = message;
    };
    const updateResetButton = (hasCustom) => {
        resetButton.disabled = !hasCustom;
    };

    hasCustomBackground().then(updateResetButton);
    onBackgroundChanged(updateResetButton);

    uploadButton.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        // Reset so the same file can be chosen again.
        fileInput.value = '';
        if (!file) return;
        try {
            await setCustomBackground(file);
            setStatus('');
        } catch (error) {
            setStatus(error.message || t('imageSaveFailed'));
        }
    });

    resetButton.addEventListener('click', async () => {
        await resetBackground();
        setStatus('');
    });
}

/** Opens the settings panel (from the gear button, the browser's toolbar button, or a #settings link). */
export function openSettingsPanel() {
    const dialog = document.getElementById('settings-dialog');
    if (!dialog || dialog.open) return;
    syncControls(dialog);
    syncSuggestionsInfo(dialog);
    dialog.showModal();
    // Edge focuses the first visible control; while a French page is still hidden for translating there is none,
    // and the scrolling content would get the focus instead.
    if (!dialog.querySelector('.dialog-content :focus')) dialog.querySelector('#settings-close')?.focus();
}

/** Lets the toolbar button open the panel in this tab, and opens it when the page is loaded as new_tab.html#settings. */
function bindExternalOpening() {
    let thisTabId;
    chrome.tabs?.getCurrent?.((tab) => { thisTabId = tab?.id; });

    chrome.runtime.onMessage?.addListener((message, sender, sendResponse) => {
        if (message?.type !== 'open-settings' || message.tabId !== thisTabId) return false; // Another tab's.
        openSettingsPanel();
        sendResponse(true);
        return false;
    });

    if (location.hash === '#settings') {
        history.replaceState(null, '', location.pathname + location.search);
        openSettingsPanel();
    }
}

export function initSettingsPanel() {
    const dialog = document.getElementById('settings-dialog');
    const openButton = document.getElementById('settings-btn');
    if (!dialog || !openButton) return;

    bindControls(dialog);
    bindBackgroundControls(dialog);
    syncControls(dialog);
    syncSuggestionsInfo(dialog);
    onSettingsChanged(() => {
        syncControls(dialog);
        syncSuggestionsInfo(dialog);
    });

    openButton.addEventListener('click', openSettingsPanel);

    dialog.querySelector('#settings-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('#settings-reset').addEventListener('click', () => resetSettings());

    // The content fills the dialog, so a click whose target is the dialog itself landed on the backdrop.
    // Also require the press to start there, so dragging a slider out of the panel doesn't close it.
    let pressedOnBackdrop = false;
    dialog.addEventListener('mousedown', (event) => {
        pressedOnBackdrop = event.target === dialog;
    });
    dialog.addEventListener('click', (event) => {
        if (pressedOnBackdrop && event.target === dialog) dialog.close();
        pressedOnBackdrop = false;
    });

    bindExternalOpening();
    onLanguageChanged(() => syncSuggestionsInfo(dialog));
}
