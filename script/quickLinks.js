// Shortcut tiles under the search bar: most visited sites, plus the user's own pinned/added shortcuts.
//
// Model: `pinned` shortcuts are shown first, in the user's order. The remaining slots are filled with
// most visited sites that are neither pinned nor `hidden`. Stored in chrome.storage.sync.

import { t, onLanguageChanged } from './i18n.js';
import { settings, onSettingsChanged } from './settings.js';
import { toNavigableUrl, performSearch } from './utils.js';

const STORAGE_AREA = globalThis.chrome?.storage?.sync ? 'sync' : 'local';
const STORAGE_KEY = 'quickLinks';
const MAX_HIDDEN = 200;
// Stay safely under chrome.storage.sync's 8,192-byte QUOTA_BYTES_PER_ITEM limit (including the key name).
const SYNC_QUOTA_BUDGET = 7500;
const textEncoder = new TextEncoder();

let model = { pinned: [], hidden: [] };
let allTiles = []; // Pinned + most visited, in display order (not limited to the visible count).
let visibleCount = 0;
let topSiteUrls = new Set();
let renderToken = 0;
let dragIndex = null;
let menuTileIndex = null;

const listeners = new Set();

function getGrid() {
    return document.getElementById('quick-links-grid');
}

export function sanitizeModel(value) {
    const pinned = Array.isArray(value?.pinned)
        ? value.pinned.filter(link => typeof link?.url === 'string').map(link => ({ url: link.url, title: String(link.title ?? '') }))
        : [];
    const hidden = Array.isArray(value?.hidden) ? value.hidden.filter(url => typeof url === 'string') : [];
    return { pinned, hidden };
}

/** Keeps the model within chrome.storage.sync's per-item byte limit by trimming the oldest hidden URLs. */
export function trimModelToQuota(value, maxBytes = SYNC_QUOTA_BUDGET) {
    const pinned = value.pinned.slice();
    const hidden = value.hidden.slice(-MAX_HIDDEN);
    const result = { pinned, hidden };
    while (hidden.length > 0 && textEncoder.encode(JSON.stringify(result)).length > maxBytes) {
        hidden.shift();
    }
    return result;
}

async function loadModel() {
    if (!chrome.storage) return;
    try {
        model = sanitizeModel((await chrome.storage[STORAGE_AREA].get(STORAGE_KEY))[STORAGE_KEY]);
    } catch (error) {
        console.error('Error loading shortcuts:', error);
    }
}

/** Saves the model and re-renders; the returned promise resolves once the grid is updated. */
function saveModel() {
    model = trimModelToQuota(model);
    listeners.forEach(listener => listener());
    chrome.storage?.[STORAGE_AREA].set({ [STORAGE_KEY]: model })
        .catch(error => console.error('Error saving shortcuts:', error));
    return render();
}

function focusTileMenuButton(index) {
    const grid = getGrid();
    const button = grid?.querySelector(`.link-tile[data-index="${index}"] .link-menu-button`)
        ?? grid?.querySelector('.link-menu-button, .add-link-item');
    button?.focus();
}

function hostnameOf(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url;
    }
}

function faviconUrl(pageUrl) {
    return chrome.runtime.getURL(`_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=32`);
}

// --- Rendering ---

function createTile(tile, index) {
    const wrapper = document.createElement('div');
    wrapper.className = 'link-tile';
    wrapper.draggable = true;
    wrapper.dataset.index = String(index);

    const link = document.createElement('a');
    link.className = 'link-item';
    link.href = tile.url;
    link.title = tile.title || tile.url;
    link.draggable = false; // The whole tile is dragged instead.
    if (!/^https?:/i.test(tile.url)) {
        // Extension pages can't navigate directly to browser-internal or file:// links via <a href>.
        link.addEventListener('click', (event) => {
            event.preventDefault();
            performSearch(tile.url, event.ctrlKey || event.metaKey || event.shiftKey);
        });
        link.addEventListener('auxclick', (event) => {
            if (event.button !== 1) return;
            event.preventDefault();
            performSearch(tile.url, true);
        });
    }

    const icon = document.createElement('div');
    icon.className = 'link-icon';
    const img = document.createElement('img');
    img.src = faviconUrl(tile.url);
    img.alt = '';
    icon.appendChild(img);

    const label = document.createElement('span');
    label.textContent = tile.title || hostnameOf(tile.url);

    link.append(icon, label);

    const menuButton = document.createElement('button');
    menuButton.type = 'button';
    menuButton.className = 'link-menu-button';
    menuButton.setAttribute('aria-label', t('optionsFor', { name: label.textContent }));
    menuButton.setAttribute('aria-haspopup', 'menu');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.title = t('options');
    menuButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>';
    menuButton.addEventListener('click', () => openMenu(index, menuButton));

    wrapper.append(link, menuButton);
    return wrapper;
}

function createAddTile() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'link-item add-link-item';
    button.title = t('addShortcut');

    const icon = document.createElement('div');
    icon.className = 'link-icon';
    icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>';

    const label = document.createElement('span');
    label.textContent = t('addShortcutTile');

    button.append(icon, label);
    button.addEventListener('click', () => openLinkDialog(null));

    const wrapper = document.createElement('div');
    wrapper.className = 'link-tile add-link-tile';
    wrapper.appendChild(button);
    return wrapper;
}

export async function render() {
    const grid = getGrid();
    if (!grid) return;
    const token = ++renderToken;
    const count = settings.quickLinksCount;

    const topSites = count > 0 && chrome.topSites ? await chrome.topSites.get() : [];
    if (token !== renderToken) return; // A newer render started meanwhile.

    closeMenu();
    topSiteUrls = new Set(topSites.map(site => site.url));
    const pinnedUrls = new Set(model.pinned.map(link => link.url));
    const hidden = new Set(model.hidden);
    const mostVisited = topSites
        .filter(site => !pinnedUrls.has(site.url) && !hidden.has(site.url))
        .map(site => ({ url: site.url, title: site.title, pinned: false }));

    allTiles = [...model.pinned.map(link => ({ ...link, pinned: true })), ...mostVisited];
    // The "Add shortcut" tile takes the last slot while there's room for another pinned shortcut,
    // so the row always shows `count` items.
    const showAddTile = count > 0 && model.pinned.length < count;
    visibleCount = Math.min(showAddTile ? count - 1 : count, allTiles.length);

    grid.hidden = count === 0;
    const tiles = allTiles.slice(0, visibleCount).map(createTile);
    if (showAddTile) {
        tiles.push(createAddTile());
    }
    grid.replaceChildren(...tiles);
}

// --- Changing the model ---

/** Removes a tile from the shortcuts; most visited sites are remembered as hidden so they don't come back. */
function removeTile(index) {
    const tile = allTiles[index];
    if (!tile) return;
    model.pinned = model.pinned.filter(link => link.url !== tile.url);
    if (!model.hidden.includes(tile.url)) model.hidden.push(tile.url);
    return saveModel();
}

function pinTile(index) {
    const tile = allTiles[index];
    if (!tile || tile.pinned) return;
    model.pinned.push({ url: tile.url, title: tile.title });
    return saveModel();
}

function unpinTile(index) {
    const tile = allTiles[index];
    if (!tile?.pinned) return;
    model.pinned = model.pinned.filter(link => link.url !== tile.url);
    return saveModel();
}

/**
 * Moves a tile to a new position. Everything from the start up to the new position becomes pinned, so the
 * arrangement the user made stays put instead of being reshuffled by visit counts.
 */
function moveTile(from, to) {
    if (from === to || !allTiles[from]) return;
    const tiles = allTiles.slice();
    const [moved] = tiles.splice(from, 1);
    to = Math.max(0, Math.min(to, tiles.length));
    tiles.splice(to, 0, moved);

    const pinnedWithoutMoved = model.pinned.length - (moved.pinned ? 1 : 0);
    const pinnedCount = Math.max(pinnedWithoutMoved, to) + 1;
    model.pinned = tiles.slice(0, pinnedCount).map(({ url, title }) => ({ url, title }));
    return saveModel();
}

function saveLink(index, { url, title }) {
    const existing = index === null ? null : allTiles[index];
    const link = { url, title };
    model.hidden = model.hidden.filter(hiddenUrl => hiddenUrl !== url);

    if (existing?.pinned) {
        model.pinned = model.pinned.map(pinned => (pinned.url === existing.url ? link : pinned));
    } else {
        // Editing a most visited site replaces it with a pinned shortcut.
        if (existing && existing.url !== url && !model.hidden.includes(existing.url)) {
            model.hidden.push(existing.url);
        }
        model.pinned = model.pinned.filter(pinned => pinned.url !== url);
        model.pinned.push(link);
    }
    return saveModel();
}

// --- Options menu ---

function getMenu() {
    return document.getElementById('link-menu');
}

function openMenu(index, anchor) {
    const menu = getMenu();
    const tile = allTiles[index];
    if (!menu || !tile) return;

    if (menuTileIndex === index && !menu.hidden) {
        closeMenu();
        return;
    }
    closeMenu();
    menuTileIndex = index;

    const item = (action) => menu.querySelector(`[data-action="${action}"]`);
    item('pin').hidden = tile.pinned;
    // Unpinning a shortcut that isn't a most visited site would make it vanish; offer Remove for that.
    item('unpin').hidden = !tile.pinned || !topSiteUrls.has(tile.url);
    item('move-left').disabled = index === 0;
    item('move-right').disabled = index >= visibleCount - 1;

    menu.hidden = false;
    const anchorRect = anchor.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const left = Math.min(anchorRect.left, window.innerWidth - menuRect.width - 8);
    const below = anchorRect.bottom + 4;
    const top = below + menuRect.height > window.innerHeight - 8 ? anchorRect.top - menuRect.height - 4 : below;
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${Math.max(8, top)}px`;

    anchor.setAttribute('aria-expanded', 'true');
    menu.anchor = anchor;
    menu.querySelector('button:not([hidden]):not(:disabled)')?.focus();
}

function closeMenu({ restoreFocus = false } = {}) {
    const menu = getMenu();
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    menuTileIndex = null;
    menu.anchor?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) menu.anchor?.focus();
    menu.anchor = null;
}

function bindMenu() {
    const menu = getMenu();
    if (!menu) return;

    menu.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button || button.disabled) return;
        const index = menuTileIndex;
        const action = button.dataset.action;
        closeMenu();

        if (action === 'edit') {
            openLinkDialog(index);
            return;
        }

        // Where the tile ends up, so keyboard focus can follow it after the grid re-renders.
        const focusIndex = { pin: model.pinned.length, 'move-left': index - 1, 'move-right': index + 1 }[action] ?? index;
        const done = {
            pin: () => pinTile(index),
            unpin: () => unpinTile(index),
            'move-left': () => moveTile(index, index - 1),
            'move-right': () => moveTile(index, index + 1),
            remove: () => removeTile(index)
        }[action]?.();
        Promise.resolve(done).then(() => focusTileMenuButton(focusIndex));
    });

    menu.addEventListener('keydown', (event) => {
        const items = Array.from(menu.querySelectorAll('button:not([hidden]):not(:disabled)'));
        const current = items.indexOf(document.activeElement);
        if (event.key === 'Escape') {
            event.preventDefault();
            closeMenu({ restoreFocus: true });
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            items[(current + step + items.length) % items.length]?.focus();
        }
    });

    // Close when focus or a click goes elsewhere.
    menu.addEventListener('focusout', (event) => {
        if (!menu.contains(event.relatedTarget)) closeMenu();
    });
    document.addEventListener('mousedown', (event) => {
        if (!menu.hidden && !menu.contains(event.target) && !menu.anchor?.contains(event.target)) closeMenu();
    });
    window.addEventListener('resize', () => closeMenu());
}

// --- Add / edit dialog ---

function openLinkDialog(index) {
    const dialog = document.getElementById('link-dialog');
    if (!dialog) return;
    const tile = index === null ? null : allTiles[index];

    dialog.editIndex = index;
    dialog.querySelector('#link-dialog-title').textContent = tile ? t('editShortcut') : t('addShortcut');
    dialog.querySelector('#link-name').value = tile?.title ?? '';
    dialog.querySelector('#link-url').value = tile?.url ?? '';
    dialog.querySelector('#link-error').textContent = '';
    dialog.showModal();
    dialog.querySelector(tile ? '#link-name' : '#link-url').focus();
}

function bindLinkDialog() {
    const dialog = document.getElementById('link-dialog');
    if (!dialog) return;
    const form = dialog.querySelector('#link-form');
    const error = dialog.querySelector('#link-error');

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const rawUrl = dialog.querySelector('#link-url').value.trim();
        const url = toNavigableUrl(rawUrl);
        if (!url) {
            error.textContent = t('linkUrlError');
            dialog.querySelector('#link-url').focus();
            return;
        }
        const title = dialog.querySelector('#link-name').value.trim() || hostnameOf(url);
        dialog.close();
        saveLink(dialog.editIndex, { url, title });
    });

    dialog.querySelector('#link-cancel').addEventListener('click', () => dialog.close());
}

// --- Drag and drop ---

function clearDropMarkers() {
    getGrid()?.querySelectorAll('.drop-before, .drop-after').forEach(el => el.classList.remove('drop-before', 'drop-after'));
}

/** Where a drop over `tile` would insert, as an index into the visible tiles (before removing the dragged one). */
function getDropPosition(event) {
    const target = event.target.closest?.('.link-tile');
    if (!target) return null;
    if (target.classList.contains('add-link-tile')) return { target, index: visibleCount, after: false };
    const rect = target.getBoundingClientRect();
    const after = event.clientX > rect.left + rect.width / 2;
    return { target, index: Number(target.dataset.index) + (after ? 1 : 0), after };
}

function bindDragAndDrop() {
    const grid = getGrid();
    if (!grid) return;

    grid.addEventListener('dragstart', (event) => {
        const tile = event.target.closest?.('.link-tile:not(.add-link-tile)');
        if (!tile) return;
        dragIndex = Number(tile.dataset.index);
        const { url } = allTiles[dragIndex];
        event.dataTransfer.effectAllowed = 'copyMove';
        event.dataTransfer.setData('text/uri-list', url); // Still lets the tile be dropped onto the tab strip.
        event.dataTransfer.setData('text/plain', url);
        tile.classList.add('dragging');
        closeMenu();
    });

    grid.addEventListener('dragover', (event) => {
        if (dragIndex === null) return;
        const position = getDropPosition(event);
        if (!position) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        clearDropMarkers();
        if (!position.target.classList.contains('add-link-tile')) {
            position.target.classList.add(position.after ? 'drop-after' : 'drop-before');
        }
    });

    grid.addEventListener('dragleave', (event) => {
        if (!grid.contains(event.relatedTarget)) clearDropMarkers();
    });

    grid.addEventListener('drop', (event) => {
        if (dragIndex === null) return;
        const position = getDropPosition(event);
        event.preventDefault();
        clearDropMarkers();
        if (!position) return;
        const to = position.index > dragIndex ? position.index - 1 : position.index;
        moveTile(dragIndex, to);
    });

    grid.addEventListener('dragend', () => {
        dragIndex = null;
        clearDropMarkers();
        grid.querySelectorAll('.dragging').forEach(el => el.classList.remove('dragging'));
    });
}

// --- Settings panel buttons ---

function bindSettingsButtons() {
    const restoreButton = document.getElementById('restore-hidden-btn');
    const resetButton = document.getElementById('reset-shortcuts-btn');

    const update = () => {
        if (restoreButton) {
            restoreButton.disabled = model.hidden.length === 0;
            restoreButton.textContent = model.hidden.length > 0
                ? t('restoreRemovedCount', { count: model.hidden.length })
                : t('restoreRemoved');
        }
        if (resetButton) resetButton.disabled = model.hidden.length === 0 && model.pinned.length === 0;
    };
    update();
    listeners.add(update);

    restoreButton?.addEventListener('click', () => {
        model.hidden = [];
        saveModel();
    });
    resetButton?.addEventListener('click', () => {
        model = { pinned: [], hidden: [] };
        saveModel();
    });
}

export async function initQuickLinks() {
    await loadModel();
    bindMenu();
    bindLinkDialog();
    bindDragAndDrop();
    bindSettingsButtons();

    onSettingsChanged((changed) => {
        if ('quickLinksCount' in changed) render();
    });
    onLanguageChanged(() => {
        listeners.forEach(listener => listener()); // Settings buttons' labels.
        render();
    });

    // Keep other open new tab pages in sync.
    chrome.storage?.onChanged.addListener((changes, areaName) => {
        if (areaName === STORAGE_AREA && changes[STORAGE_KEY]) {
            const next = sanitizeModel(changes[STORAGE_KEY].newValue);
            if (JSON.stringify(next) !== JSON.stringify(model)) {
                model = next;
                listeners.forEach(listener => listener());
                render();
            }
        }
    });

    await render();
}
