// Runs before the page is drawn, using what the last page load saved:
// - the accent colours (saved by theme.js), so a custom accent colour doesn't flash the default gold first;
// - the language (saved by i18n.js): the page's text is written in English, so it's hidden until i18n.js has
//   translated it, to avoid a flash of English;
// - custom background flag (saved by backgroundManager.js), so the default wallpaper doesn't flash before
//   a custom background finishes loading from IndexedDB.
try {
    const saved = JSON.parse(localStorage.getItem('accentPalette') || 'null');
    for (const [name, value] of Object.entries(saved?.vars ?? {})) {
        document.documentElement.style.setProperty(name, value);
    }
} catch {
    // Nothing saved, or storage unavailable: the default theme applies.
}

try {
    const lang = localStorage.getItem('language');
    if (lang && lang !== 'en') {
        document.documentElement.classList.add('translating');
        // Never leave the page hidden if translating fails for some reason.
        setTimeout(() => document.documentElement.classList.remove('translating'), 1500);
    }
} catch {
    // Storage unavailable: the page shows in English until it's translated.
}

try {
    if (localStorage.getItem('hasCustomBackground') === '1') {
        document.documentElement.classList.add('custom-background');
        // Fall back to the default wallpaper if IndexedDB fails to respond.
        setTimeout(() => document.documentElement.classList.remove('custom-background'), 1500);
    }
} catch {
    // Storage unavailable: the default wallpaper applies until loaded.
}
