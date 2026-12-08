// Accent colour: the default gold theme, a colour the user picks, or one taken from the background image.
// The whole palette (borders, panels, highlights) is derived from that one colour, the way the gold theme is.

import { settings, onSettingsChanged } from './settings.js';
import { onBackgroundChanged } from './backgroundManager.js';

// Last applied palette, read by theme-preload.js before the page is drawn so the gold theme doesn't flash first.
const CACHE_KEY = 'accentPalette';
const THEME_VARS = ['--primary-accent', '--secondary-accent', '--surface-color', '--hover-color', '--sub-hover-color', '--text-color-light'];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [h * 60, s, l];
}

function hexToHsl(hex) {
    const n = parseInt(hex.slice(1), 16);
    return rgbToHsl((n >> 16) & 255, (n >> 8) & 255, n & 255);
}

const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;

/**
 * The theme's colours for an accent colour. The ratios come from the default gold theme (#dec663), so other
 * colours get the same look: a bright accent, muted borders and dark tinted panels.
 */
function paletteFor([h, s, l]) {
    return {
        '--primary-accent': hsl(h, s, clamp(l, 0.55, 0.75)), // Kept bright enough to read on the dark panels.
        '--secondary-accent': hsl(h, s * 0.3, 0.35),
        '--surface-color': hsl(h, Math.min(s * 0.88, 0.6), 0.11),
        '--hover-color': hsl(h, s * 0.54, 0.19),
        '--sub-hover-color': hsl(h, s * 0.5, 0.22),
        '--text-color-light': hsl(h, s * 0.5, 0.87)
    };
}

/** The most prominent colourful hue in an image, as [h, s, l], or null for a mostly grey image. */
async function accentFromImage(src) {
    const img = new Image();
    img.src = src;
    await img.decode();

    const width = 64;
    const height = Math.max(1, Math.round((width * img.naturalHeight) / img.naturalWidth));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(img, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);

    // Hue histogram in 10° buckets, weighted towards saturated, mid-bright pixels.
    const buckets = Array.from({ length: 36 }, () => ({ weight: 0, s: 0 }));
    for (let i = 0; i < data.length; i += 4) {
        const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
        if (l < 0.1 || l > 0.92 || s < 0.15) continue;
        const weight = s * s * (1 - Math.abs(l - 0.5));
        const bucket = buckets[Math.floor(h / 10) % 36];
        bucket.weight += weight;
        bucket.s += s * weight;
    }

    // Pick the strongest bucket together with its neighbours, so a hue split across two buckets still wins.
    let best = -1;
    let bestScore = 0;
    for (let i = 0; i < 36; i++) {
        const score = buckets[(i + 35) % 36].weight + buckets[i].weight + buckets[(i + 1) % 36].weight;
        if (score > bestScore) {
            bestScore = score;
            best = i;
        }
    }
    if (best === -1 || bestScore < 1) return null;

    // Average hue of the three buckets (on a circle, so 355° and 5° average to 0°), and their saturation.
    let x = 0, y = 0, weight = 0, saturation = 0;
    for (const i of [(best + 35) % 36, best, (best + 1) % 36]) {
        const angle = ((i * 10 + 5) * Math.PI) / 180;
        x += Math.cos(angle) * buckets[i].weight;
        y += Math.sin(angle) * buckets[i].weight;
        weight += buckets[i].weight;
        saturation += buckets[i].s;
    }
    const hue = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    return [hue, clamp(saturation / weight, 0.4, 0.85), 0.63];
}

/** The background currently shown (custom or default) and a short key identifying it, for caching. */
async function getBackgroundSource() {
    const { customBackground } = (await chrome.storage?.local.get('customBackground')) ?? {};
    if (customBackground) {
        return { src: customBackground, key: `custom:${customBackground.length}:${customBackground.slice(-64)}` };
    }
    const layer = document.getElementById('background');
    const match = layer && getComputedStyle(layer).backgroundImage.match(/url\("?(.*?)"?\)/);
    return match ? { src: match[1], key: `default:${match[1]}` } : null;
}

function readCache() {
    try {
        return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    } catch {
        return null;
    }
}

function applyPalette(palette, cacheEntry) {
    const root = document.documentElement.style;
    for (const name of THEME_VARS) {
        if (palette?.[name]) root.setProperty(name, palette[name]);
        else root.removeProperty(name);
    }
    try {
        if (palette) localStorage.setItem(CACHE_KEY, JSON.stringify({ ...cacheEntry, vars: palette }));
        else localStorage.removeItem(CACHE_KEY);
    } catch {
        // Storage unavailable: the theme still applies, it just isn't remembered for the next page load.
    }
}

let themeRequest = 0;

async function applyTheme() {
    const request = ++themeRequest;

    if (settings.accentMode === 'custom') {
        applyPalette(paletteFor(hexToHsl(settings.accentColor)), { mode: 'custom' });
        return;
    }

    if (settings.accentMode === 'background') {
        const source = await getBackgroundSource();
        if (request !== themeRequest) return;
        const cached = readCache();
        if (source && cached?.mode === 'background' && cached.backgroundKey === source.key) {
            applyPalette(cached.vars, cached); // Same background as last time: no need to analyse it again.
            return;
        }
        let accent = null;
        try {
            accent = source ? await accentFromImage(source.src) : null;
        } catch (error) {
            console.error('Could not read the background colours:', error);
        }
        if (request !== themeRequest) return;
        // A mostly grey image has no colour to match, so it keeps the gold theme.
        applyPalette(accent ? paletteFor(accent) : null, { mode: 'background', backgroundKey: source?.key });
        return;
    }

    applyPalette(null);
}

export function initTheme() {
    applyTheme();
    onSettingsChanged((changed) => {
        if ('accentMode' in changed || 'accentColor' in changed) applyTheme();
    });
    onBackgroundChanged(() => {
        if (settings.accentMode === 'background') applyTheme();
    });
}
