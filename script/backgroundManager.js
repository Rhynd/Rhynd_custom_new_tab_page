import { settings, onSettingsChanged } from './settings.js';
import { t } from './i18n.js';

const LEGACY_STORAGE_KEY = 'customBackground';
const PRELOAD_FLAG_KEY = 'hasCustomBackground';
const DB_NAME = 'newTabBackgrounds';
const STORE_NAME = 'backgrounds';
const RECORD_KEY = 'custom';
const MAX_WIDTH = 3840;
const MAX_HEIGHT = 2160;
const WEBP_QUALITY = 0.9;

const listeners = new Set();
let currentObjectUrl = null;
let currentCustomKey = null;
let readyPromise = null;

function getLayer() {
    return document.getElementById('background');
}

function setPreloadFlag(hasCustom) {
    try {
        if (hasCustom) localStorage.setItem(PRELOAD_FLAG_KEY, '1');
        else localStorage.removeItem(PRELOAD_FLAG_KEY);
    } catch {
        // Storage unavailable; preload optimization is skipped.
    }
}

function applyBlobToLayer(blob, key) {
    const layer = getLayer();
    if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl);
        currentObjectUrl = null;
    }
    if (blob) {
        currentObjectUrl = URL.createObjectURL(blob);
        currentCustomKey = key;
        if (layer) layer.style.backgroundImage = `url("${currentObjectUrl}")`;
        setPreloadFlag(true);
    } else {
        currentCustomKey = null;
        if (layer) layer.style.backgroundImage = '';
        setPreloadFlag(false);
    }
    document.documentElement.classList.remove('custom-background');
}

/** Applies the dim and blur settings to the background layer. */
function applyBackgroundEffects() {
    const root = document.documentElement.style;
    root.setProperty('--bg-dim', String(settings.backgroundDim / 100));
    root.setProperty('--bg-blur', `${settings.backgroundBlur}px`);
    // Blurring softens the edges of the image, so zoom in slightly to keep them off-screen.
    root.setProperty('--bg-scale', String(1 + settings.backgroundBlur * 0.004));
}

function notify(hasCustom) {
    listeners.forEach(listener => listener(hasCustom));
}

function openDb() {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB unavailable'));
            return;
        }
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function idbGet() {
    const db = await openDb();
    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
            req.onsuccess = () => resolve(req.result ?? null);
            req.onerror = () => reject(req.error);
        });
    } finally {
        db.close();
    }
}

async function idbSet(record) {
    const db = await openDb();
    try {
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } finally {
        db.close();
    }
}

async function idbDelete() {
    const db = await openDb();
    try {
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).delete(RECORD_KEY);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } finally {
        db.close();
    }
}

/**
 * Downscales large images to fit within 4K and encodes them as WebP to keep load time and storage small.
 * Animated GIFs and SVGs are kept as-is.
 */
async function prepareImageBlob(file) {
    if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
        return file;
    }
    try {
        const bitmap = await createImageBitmap(file);
        try {
            const scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height);
            const width = Math.max(1, Math.round(bitmap.width * scale));
            const height = Math.max(1, Math.round(bitmap.height * scale));
            const canvas = typeof OffscreenCanvas !== 'undefined'
                ? new OffscreenCanvas(width, height)
                : Object.assign(document.createElement('canvas'), { width, height });
            const ctx = canvas.getContext('2d');
            ctx.drawImage(bitmap, 0, 0, width, height);

            const compressed = typeof canvas.convertToBlob === 'function'
                ? await canvas.convertToBlob({ type: 'image/webp', quality: WEBP_QUALITY })
                : await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY));

            if (compressed && (scale < 1 || compressed.size < file.size)) {
                return compressed;
            }
            return file;
        } finally {
            bitmap.close();
        }
    } catch {
        // Fall back to the original file if decoding or WebP encoding fails.
        return file;
    }
}

/**
 * Turns a data: URL into a Blob. (fetch() can't do it here: the extension's content security policy only lets the
 * page connect to itself and the suggestion servers, so fetching a data: URL is blocked.)
 */
function dataUrlToBlob(dataUrl) {
    const comma = dataUrl.indexOf(',');
    const header = dataUrl.slice(5, comma); // After "data:", e.g. "image/png;base64"
    const type = header.split(';')[0] || 'application/octet-stream';
    const body = dataUrl.slice(comma + 1);
    if (!header.endsWith(';base64')) return new Blob([decodeURIComponent(body)], { type });
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type });
}

/** Loads the custom background from IndexedDB, migrating any legacy chrome.storage.local entry once. */
async function loadStoredBackground() {
    try {
        const record = await idbGet();
        if (record?.blob) return record;
    } catch (error) {
        console.error('Error reading background from IndexedDB:', error);
    }

    if (chrome.storage?.local) {
        try {
            const result = await chrome.storage.local.get(LEGACY_STORAGE_KEY);
            const dataUrl = result?.[LEGACY_STORAGE_KEY];
            if (dataUrl) {
                const blob = dataUrlToBlob(dataUrl);
                const record = { blob, key: `custom:${blob.size}:${Date.now()}` };
                try {
                    await idbSet(record);
                    await chrome.storage.local.remove(LEGACY_STORAGE_KEY);
                } catch (migrationError) {
                    console.error('Error migrating background to IndexedDB:', migrationError);
                }
                return record;
            }
        } catch (error) {
            console.error('Error reading legacy background:', error);
        }
    }

    return null;
}

export function initBackgroundManager() {
    applyBackgroundEffects();
    onSettingsChanged((changed) => {
        if ('backgroundDim' in changed || 'backgroundBlur' in changed) {
            applyBackgroundEffects();
        }
    });

    readyPromise = loadStoredBackground().then((record) => {
        if (record?.blob) {
            applyBlobToLayer(record.blob, record.key);
            notify(true);
        } else {
            applyBlobToLayer(null, null);
        }
    });
}

export async function hasCustomBackground() {
    if (readyPromise) await readyPromise;
    return Boolean(currentObjectUrl);
}

/** Returns the active background URL and cache key for theme colour extraction. */
export async function getBackgroundSource() {
    if (readyPromise) await readyPromise;
    if (currentObjectUrl && currentCustomKey) {
        return { src: currentObjectUrl, key: currentCustomKey };
    }
    const layer = getLayer();
    const match = layer && getComputedStyle(layer).backgroundImage.match(/url\("?(.*?)"?\)/);
    return match ? { src: match[1], key: `default:${match[1]}` } : null;
}

/** Reads and compresses an image file, shows it as the background, and saves it in IndexedDB. */
export async function setCustomBackground(file) {
    if (!file || !file.type.startsWith('image/')) {
        throw new Error(t('imageNotImage'));
    }
    const blob = await prepareImageBlob(file);
    const key = `custom:${blob.size}:${Date.now()}`;
    await idbSet({ blob, key });
    await chrome.storage?.local?.remove(LEGACY_STORAGE_KEY).catch(() => {});
    applyBlobToLayer(blob, key);
    notify(true);
}

/** Restores the default Star Citizen wallpaper. */
export async function resetBackground() {
    applyBlobToLayer(null, null);
    await idbDelete().catch(() => {});
    await chrome.storage?.local?.remove(LEGACY_STORAGE_KEY).catch(() => {});
    notify(false);
}

/** Registers a callback receiving whether a custom background is set, whenever that changes. */
export function onBackgroundChanged(listener) {
    listeners.add(listener);
}
