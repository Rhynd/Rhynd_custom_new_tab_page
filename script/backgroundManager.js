import { settings, onSettingsChanged } from './settings.js';
import { t } from './i18n.js';

const STORAGE_KEY = 'customBackground';
const listeners = new Set();

function getLayer() {
    return document.getElementById('background');
}

function setLayerImage(dataUrl) {
    const layer = getLayer();
    if (layer) layer.style.backgroundImage = dataUrl ? `url("${dataUrl}")` : '';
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

export function initBackgroundManager() {
    applyBackgroundEffects();
    onSettingsChanged((changed) => {
        if ('backgroundDim' in changed || 'backgroundBlur' in changed) {
            applyBackgroundEffects();
        }
    });

    if (!chrome.storage?.local) return;
    chrome.storage.local.get(STORAGE_KEY, (result) => {
        if (result?.[STORAGE_KEY]) {
            setLayerImage(result[STORAGE_KEY]);
            notify(true);
        }
    });
}

export async function hasCustomBackground() {
    if (!chrome.storage?.local) return false;
    const result = await chrome.storage.local.get(STORAGE_KEY);
    return Boolean(result?.[STORAGE_KEY]);
}

/** Reads an image file, shows it as the background and saves it locally. */
export function setCustomBackground(file) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) {
            reject(new Error(t('imageNotImage')));
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = async () => {
            const dataUrl = reader.result;
            setLayerImage(dataUrl);
            try {
                await chrome.storage?.local.set({ [STORAGE_KEY]: dataUrl });
                notify(true);
                resolve();
            } catch (error) {
                console.error('Error saving background:', error);
                reject(error);
            }
        };
        reader.readAsDataURL(file);
    });
}

/** Restores the default Star Citizen wallpaper. */
export async function resetBackground() {
    setLayerImage(null);
    await chrome.storage?.local.remove(STORAGE_KEY);
    notify(false);
}

/** Registers a callback receiving whether a custom background is set, whenever that changes. */
export function onBackgroundChanged(listener) {
    listeners.add(listener);
}
