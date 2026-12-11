// Page language. Edge's own chrome.i18n always follows the browser's language, so the page uses its own strings
// (strings.js) to let the language be chosen in the settings.
//
// In the HTML, data-i18n="key" sets an element's text, and data-i18n-attr="attribute:key;..." sets attributes.

import { STRINGS } from './strings.js';

// Remembered for the next page load, so preload.js can hide the English text until it's translated.
const CACHE_KEY = 'language';
const listeners = new Set();

/** The language for a setting value: 'en', 'fr', or 'auto' (the browser's language, French or else English). */
export function resolveLanguage(setting) {
    if (setting in STRINGS) return setting;
    const browserLanguage = (globalThis.chrome?.i18n?.getUILanguage?.() || globalThis.navigator?.language || 'en').toLowerCase();
    return browserLanguage.startsWith('fr') ? 'fr' : 'en';
}

let current = (() => {
    try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached in STRINGS) return cached;
    } catch {
        // Storage unavailable.
    }
    return resolveLanguage('auto');
})();

/** The current language code ('en' or 'fr'), e.g. for Intl date and number formatting. */
export function getLanguage() {
    return current;
}

/** The text for a key in the current language, with {placeholders} filled in from params. */
export function t(key, params = {}) {
    const value = STRINGS[current][key] ?? STRINGS.en[key] ?? key;
    if (typeof value === 'function') return value(params);
    return value.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

/** Translates the elements marked with data-i18n / data-i18n-attr. */
export function translateDocument(root = document) {
    for (const element of root.querySelectorAll('[data-i18n]')) {
        element.textContent = t(element.dataset.i18n);
    }
    for (const element of root.querySelectorAll('[data-i18n-attr]')) {
        for (const pair of element.dataset.i18nAttr.split(';')) {
            const [attribute, key] = pair.split(':').map(part => part.trim());
            if (attribute && key) element.setAttribute(attribute, t(key));
        }
    }
    document.title = t('pageTitle');
    document.documentElement.lang = current;
    document.documentElement.classList.remove('translating'); // Set by preload.js to hide untranslated text.
}

/** Switches to the language for a setting value, and lets the page update its other text. */
export function setLanguage(setting) {
    const language = resolveLanguage(setting);
    try {
        localStorage.setItem(CACHE_KEY, language);
    } catch {
        // Not remembered, but still applied.
    }
    if (language === current) return;
    current = language;
    translateDocument();
    listeners.forEach(listener => listener(language));
}

/** Registers a callback for language changes, to update text set from scripts. */
export function onLanguageChanged(listener) {
    listeners.add(listener);
}

// Translate the page straight away with the remembered language (the settings load a moment later).
if (typeof document !== 'undefined') {
    translateDocument();
}
