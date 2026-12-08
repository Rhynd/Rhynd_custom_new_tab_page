// Runs before the page is drawn: applies the last accent colours (saved by theme.js), so a custom accent colour
// doesn't flash the default gold first while the settings load.
try {
    const saved = JSON.parse(localStorage.getItem('accentPalette') || 'null');
    for (const [name, value] of Object.entries(saved?.vars ?? {})) {
        document.documentElement.style.setProperty(name, value);
    }
} catch {
    // Nothing saved, or storage unavailable: the default theme applies.
}
