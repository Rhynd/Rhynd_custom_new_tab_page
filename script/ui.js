import { state } from './state.js';
import { performSearch } from './utils.js';
import { scheduleHistoryDeletion } from './history.js';

export const elements = {
    get searchForm() { return document.getElementById('search-form'); },
    get searchInput() { return document.getElementById('search-input'); },
    get aiButton() { return document.getElementById('ai-button'); },
    get matchesList() { return document.getElementById('matches-list'); },
    get quickLinksGrid() { return document.getElementById('quick-links-grid'); },
    get searchContainer() { return document.querySelector('.search-container'); }
};

// --- Screen reader support ---
// The selected row is changed in several places (keyboard, mouse, deletions), so its ARIA state is kept in sync
// here by watching the list, instead of in each of those places.
let optionIdCounter = 0;

function syncListAccessibility() {
    let selected = null;
    for (const item of elements.matchesList.querySelectorAll('[role="option"]')) {
        const isSelected = item.classList.contains('selected');
        item.setAttribute('aria-selected', String(isSelected));
        if (item.classList.contains('suggestion-group')) {
            item.setAttribute('aria-expanded', String(item.classList.contains('expanded')));
        }
        if (isSelected) selected = item;
    }
    if (selected) {
        selected.id ||= `suggestion-option-${++optionIdCounter}`;
        elements.searchInput.setAttribute('aria-activedescendant', selected.id);
    } else {
        elements.searchInput.removeAttribute('aria-activedescendant');
    }
}

/** Starts keeping the suggestion list's ARIA state (selected row, expanded groups) up to date. */
export function initListAccessibility() {
    // Only class changes and added/removed rows matter; the ARIA attributes set above don't retrigger it.
    new MutationObserver(syncListAccessibility).observe(elements.matchesList, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['class']
    });
}

/** Tells screen readers how many suggestions are shown (the list itself isn't announced when it opens). */
function announce(message) {
    const announcer = document.getElementById('search-announcer');
    if (announcer && announcer.textContent !== message) announcer.textContent = message;
}

export function clearSuggestions() {
    // Cancel pending requests so a late response can't reopen the list.
    state.abortController.abort();
    state.abortController = new AbortController();
    state.isDisplayingInitialSuggestions = false;
    elements.searchContainer.classList.remove('has-suggestions');
    elements.searchForm.classList.remove('suggestions-active');
    elements.matchesList.innerHTML = '';
    elements.searchInput.setAttribute('aria-expanded', 'false');
    state.expandedGroups.clear();
    announce('');
}

export function displaySuggestions(suggestions, isInitial = false) {
    // Results can arrive after the user has left the search bar (e.g. a debounced request firing late).
    if (document.activeElement !== elements.searchInput) return;
    state.isDisplayingInitialSuggestions = isInitial;
    elements.matchesList.innerHTML = '';
    if (suggestions.length > 0) {
        elements.searchContainer.classList.add('has-suggestions');
        elements.searchForm.classList.add('suggestions-active');

        const presentGroups = new Set();

        suggestions.forEach(suggestion => {
            const item = createSuggestionItem(suggestion);

            if (suggestion.isGroup) {
                const groupKey = suggestion.url || suggestion.text;
                presentGroups.add(groupKey);
                item.dataset.groupKey = groupKey;

                if (state.expandedGroups.has(groupKey)) {
                    item.classList.add('expanded');
                }

                const sublist = document.createElement('div');
                sublist.className = 'suggestion-sublist';
                suggestion.items.forEach(subItemData => {
                    const subItem = createSuggestionItem(subItemData);
                    subItem.dataset.groupKey = groupKey;
                    sublist.appendChild(subItem);
                });
                item.appendChild(sublist);

                const arrow = item.querySelector('.suggestion-arrow');
                if (arrow) {
                    arrow.addEventListener('mousedown', (e) => {
                        e.preventDefault();
                        if (e.button !== 0) return; // Only the left button toggles the group.
                        e.stopPropagation();
                        const isCurrentlyExpanded = item.classList.contains('expanded');

                        document.querySelectorAll('.suggestion-item.expanded').forEach(otherItem => {
                            if (otherItem !== item) {
                                const otherKey = otherItem.dataset.groupKey;
                                otherItem.classList.remove('expanded');
                                if (otherKey) state.expandedGroups.delete(otherKey);
                            }
                        });

                        if (!isCurrentlyExpanded) {
                            item.classList.add('expanded');
                            state.expandedGroups.add(groupKey);
                        } else {
                            item.classList.remove('expanded');
                            state.expandedGroups.delete(groupKey);
                        }
                    });
                }
            }

            elements.matchesList.appendChild(item);
        });

        for (const key of Array.from(state.expandedGroups)) {
            if (!presentGroups.has(key)) {
                state.expandedGroups.delete(key);
            }
        }

        const count = suggestions.length;
        announce(`${count} ${count === 1 ? 'suggestion' : 'suggestions'}, use the up and down arrow keys to choose`);
    } else {
        clearSuggestions();
    }
}

function createSuggestionIcon(suggestion) {
    if (suggestion.type === 'history' && suggestion.url) {
        const img = document.createElement('img');
        img.className = 'favicon';
        img.src = chrome.runtime.getURL(`_favicon/?pageUrl=${encodeURIComponent(suggestion.url)}&size=32`);
        img.alt = '';
        return img;
    }
    const iconName = suggestion.type === 'bookmark' ? 'bookmark' : 'search';
    const templates = document.getElementById('icon-templates').content;
    return templates.querySelector(`[data-icon="${iconName}"]`).cloneNode(true);
}

function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Appends `text` to `parent`, bolding the parts that match the query. For search suggestions, like the
 * browser's address bar, the part the suggestion adds after the typed text is bolded instead.
 */
function appendHighlighted(parent, text, query, { emphasiseCompletion = false } = {}) {
    const bold = (part) => {
        const strong = document.createElement('strong');
        strong.textContent = part;
        parent.appendChild(strong);
    };
    const q = (query || '').trim();
    if (!q) {
        parent.append(text);
        return;
    }

    if (emphasiseCompletion) {
        if (text.toLowerCase().startsWith(q.toLowerCase()) && text.length > q.length) {
            parent.append(text.slice(0, q.length));
            bold(text.slice(q.length));
        } else {
            parent.append(text);
        }
        return;
    }

    const words = q.split(/\s+/).filter(Boolean).sort((a, b) => b.length - a.length).map(escapeRegExp);
    // With a capturing group, split() puts the matches at the odd indexes.
    text.split(new RegExp(`(${words.join('|')})`, 'gi')).forEach((part, index) => {
        if (!part) return;
        if (index % 2 === 1) {
            bold(part);
        } else {
            parent.append(part);
        }
    });
}

/** Secondary text shown after a suggestion: the site for pages, the page count for site groups. */
function getSuggestionDetail(suggestion) {
    if (suggestion.isGroup) {
        return `${suggestion.items.length} pages`;
    }
    if (suggestion.url && (suggestion.type === 'history' || suggestion.type === 'bookmark')) {
        try {
            const host = new URL(suggestion.url).hostname.replace(/^www\./, '');
            // Untitled pages already show their URL as the text.
            return host && suggestion.text !== suggestion.url ? host : '';
        } catch {
            return '';
        }
    }
    return '';
}

export function createSuggestionItem(suggestion) {
    const item = document.createElement('div');
    item.suggestionData = suggestion;
    item.className = 'suggestion-item';
    if (suggestion.isGroup) {
        item.classList.add('suggestion-group');
    }
    item.setAttribute('role', 'option');

    const content = document.createElement('div');
    content.className = 'suggestion-content';
    content.appendChild(createSuggestionIcon(suggestion));
    item.appendChild(content);
    const textSpan = document.createElement('span');
    textSpan.className = 'suggestion-text';
    // Long text is cut off with an ellipsis by CSS.
    appendHighlighted(textSpan, suggestion.text, state.suggestionQuery, { emphasiseCompletion: suggestion.type === 'search' });
    const detail = getSuggestionDetail(suggestion);
    if (detail) {
        const detailSpan = document.createElement('span');
        detailSpan.className = 'suggestion-detail';
        detailSpan.textContent = detail;
        textSpan.appendChild(detailSpan);
    }
    content.appendChild(textSpan);

    const rightContainer = document.createElement('div');
    rightContainer.className = 'suggestion-right-container';
    item.appendChild(rightContainer);

    if (suggestion.isGroup) {
        const arrow = document.createElement('div');
        arrow.className = 'suggestion-arrow';
        arrow.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>`;
        rightContainer.appendChild(arrow);
    }

    if (suggestion.type === 'history' && !suggestion.isGroup) {
        const deleteButton = document.createElement('button');
        deleteButton.className = 'suggestion-delete-button';
        deleteButton.type = 'button';
        deleteButton.title = 'Remove this history item';
        deleteButton.setAttribute('aria-label', 'Remove this history item');
        deleteButton.tabIndex = -1; // From the keyboard, the Delete key removes the selected row.
        deleteButton.addEventListener('mousedown', (e) => {
            e.preventDefault();
            if (e.button !== 0) return; // Only the left button deletes.
            e.stopPropagation();
            handleDeleteSuggestion(suggestion, item);
        });
        rightContainer.appendChild(deleteButton);
    }

    item.addEventListener('mousedown', (e) => {
        if (e.target.closest('.suggestion-delete-button, .suggestion-arrow')) {
            return;
        }
        e.preventDefault();
        // Left click opens, middle click opens in a new tab; ignore right click and other buttons.
        if (e.button !== 0 && e.button !== 1) return;
        e.stopPropagation();
        performSearch(suggestion.url || suggestion.text, e.button === 1 || e.ctrlKey || e.metaKey);
    });

    return item;
}

export async function handleDeleteSuggestion(suggestion, element) {
    if (suggestion.type === 'history' && suggestion.url) {
        // Deleted after a short delay, so it can still be undone from the toast.
        scheduleHistoryDeletion({ urls: [suggestion.url], message: 'Page removed from history' });
    }

    const visibleItems = Array.from(elements.matchesList.querySelectorAll('.suggestion-item:not(.suggestion-sublist .suggestion-item), .suggestion-item.expanded .suggestion-sublist .suggestion-item'));
    const deletedIndex = visibleItems.findIndex(item => item === element);

    const parentGroupElement = element.closest('.suggestion-group');
    const sublist = element.parentElement;

    element.remove();
    selectNextItemAfterDeletion(deletedIndex);

    if (parentGroupElement && sublist && sublist.classList.contains('suggestion-sublist')) {
        // Keep the group's data in sync so deleting the whole group later doesn't use stale items.
        const groupData = parentGroupElement.suggestionData;
        if (groupData?.items) {
            groupData.items = groupData.items.filter(item => item.url !== suggestion.url);
            const countLabel = parentGroupElement.querySelector(':scope > .suggestion-content .suggestion-detail');
            if (countLabel) countLabel.textContent = `${groupData.items.length} pages`;
        }

        if (sublist.childElementCount <= 1) {
            const remainingItemElement = sublist.querySelector('.suggestion-item');
            if (remainingItemElement && remainingItemElement.suggestionData) {
                // Only one page left: replace the group with a plain row and select it (and nothing else).
                const newItem = createSuggestionItem(remainingItemElement.suggestionData);
                state.expandedGroups.delete(parentGroupElement.dataset.groupKey);
                parentGroupElement.replaceWith(newItem);
                elements.matchesList.querySelectorAll('.suggestion-item.selected').forEach(el => el.classList.remove('selected'));
                newItem.classList.add('selected');
                if (!state.isDisplayingInitialSuggestions) {
                    elements.searchInput.value = newItem.suggestionData.text;
                }
                return;
            } else {
                parentGroupElement.remove();
                if (elements.matchesList.childElementCount === 0) {
                    clearSuggestions();
                }
            }
        }
    } else {
        if (elements.matchesList.childElementCount === 0) {
            clearSuggestions();
        }
    }
}

export async function handleDeleteGroupSuggestion(groupSuggestion, groupElement) {
    if (!groupSuggestion.isGroup || !groupSuggestion.items) return;

    // The group's text is the site's domain; remove all of its history, not only the pages listed.
    // Deleted after a short delay, so it can still be undone from the toast.
    scheduleHistoryDeletion({
        urls: groupSuggestion.items.map(item => item.url).filter(Boolean),
        domain: groupSuggestion.text,
        message: `All history for ${groupSuggestion.text} removed`
    });

    const visibleItems = Array.from(elements.matchesList.querySelectorAll('.suggestion-item:not(.suggestion-sublist .suggestion-item), .suggestion-item.expanded .suggestion-sublist .suggestion-item'));
    const deletedIndex = visibleItems.findIndex(item => item === groupElement);

    state.expandedGroups.delete(groupElement.dataset.groupKey);
    groupElement.remove();
    selectNextItemAfterDeletion(deletedIndex);
}

export function selectNextItemAfterDeletion(deletedIndex) {
    const newVisibleItems = Array.from(elements.matchesList.querySelectorAll('.suggestion-item:not(.suggestion-sublist .suggestion-item), .suggestion-item.expanded .suggestion-sublist .suggestion-item'));

    if (newVisibleItems.length === 0) {
        clearSuggestions();
        return;
    }

    const newIndex = Math.min(deletedIndex, newVisibleItems.length - 1);
    const itemToSelect = newVisibleItems[newIndex];

    if (itemToSelect) {
        itemToSelect.classList.add('selected');
        if (!state.isDisplayingInitialSuggestions && itemToSelect.suggestionData) {
            elements.searchInput.value = itemToSelect.suggestionData.text;
        }
    }
}
