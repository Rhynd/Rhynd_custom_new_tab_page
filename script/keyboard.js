import { state } from './state.js';
import { elements, clearSuggestions, handleDeleteGroupSuggestion, handleDeleteSuggestion } from './ui.js';
import { showInitialSuggestions, fetchSuggestions } from './api.js';
import { performSearch } from './utils.js';
import { clearInlineCompletion, getInlineCompletionUrl } from './autocomplete.js';

/** Smooth scrolling, unless the system asks for reduced motion. */
function scrollBehavior() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

export function handleSearchInputKeyDown(event) {
    const selectedItem = elements.matchesList.querySelector('.suggestion-item.selected');

    switch (event.key) {
        case 'Escape':
            if (state.inlineCompletion && !selectedItem) {
                // First Escape removes the inline completion, like the browser's address bar.
                event.preventDefault(); // Otherwise the search input clears itself on Escape.
                clearInlineCompletion({ removeText: true });
            } else if (elements.searchContainer.classList.contains('has-suggestions')) {
                // Arrowing through suggestions replaces the input text; put back what the user typed.
                if (selectedItem && !state.isDisplayingInitialSuggestions) {
                    event.preventDefault(); // Otherwise the search input clears itself on Escape.
                    elements.searchInput.value = state.originalUserQuery;
                }
                clearSuggestions();
            } else {
                elements.searchInput.blur();
            }
            break;

        case 'Enter':
            if (event.isComposing) break; // Enter confirms an IME composition, not a search.
            event.preventDefault();
            if (selectedItem?.suggestionData) {
                performSearch(selectedItem.suggestionData.url || selectedItem.suggestionData.text, event.shiftKey);
            } else if (getInlineCompletionUrl()) {
                // Open the page the completion came from (keeps http:// sites on http).
                performSearch(getInlineCompletionUrl(), event.shiftKey);
            } else if (elements.searchInput.value.trim()) {
                // Handled here rather than in the form's submit event, which has no shiftKey.
                performSearch(elements.searchInput.value, event.shiftKey);
            } else {
                showInitialSuggestions();
            }
            break;

        case 'ArrowDown':
        case 'ArrowUp':
            event.preventDefault();
            navigateSuggestions(event.key);
            break;

        case 'ArrowRight':
            if (selectedItem?.classList.contains('suggestion-group') && !selectedItem.classList.contains('expanded')) {
                event.preventDefault();
                const arrow = selectedItem.querySelector('.suggestion-arrow');
                if (arrow) arrow.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
            }
            break;

        case 'ArrowLeft':
            const group = selectedItem?.closest('.suggestion-group');
            if (group?.classList.contains('expanded')) {
                event.preventDefault();
                const arrow = group.querySelector('.suggestion-arrow');
                if (arrow) arrow.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));

                selectedItem.classList.remove('selected');
                group.classList.add('selected');

                if (!state.isDisplayingInitialSuggestions) {
                    elements.searchInput.value = group.suggestionData.text;
                }
                group.scrollIntoView({ behavior: scrollBehavior(), block: 'nearest' });
            }
            break;

        case 'Delete':
            if (selectedItem?.suggestionData?.type === 'history') {
                event.preventDefault();
                if (selectedItem.suggestionData.isGroup) {
                    handleDeleteGroupSuggestion(selectedItem.suggestionData, selectedItem);
                } else {
                    handleDeleteSuggestion(selectedItem.suggestionData, selectedItem);
                }
            }
            break;
    }
}

export function handleGlobalKeyDown(event) {
    const target = event.target;
    // Leave keys alone inside dialogs (e.g. the settings panel), so their controls work normally.
    if (target.closest?.('dialog')) return;
    const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
    const isActionKey = event.key.length === 1 || event.key === 'Enter';
    // Enter and Space activate focused links and buttons, so leave those keys to them.
    const isOnControl = Boolean(target.closest?.('a[href], button, [role="button"]'));
    const activatesControl = event.key === 'Enter' || event.key === ' ';

    if (!isTyping && isActionKey && !(isOnControl && activatesControl) && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.key === 'Enter') {
            event.preventDefault();
            elements.searchInput.focus();
            showInitialSuggestions();
        } else {
            elements.searchInput.focus();
        }
    }
}

export function navigateSuggestions(key) {
    const items = Array.from(elements.matchesList.querySelectorAll('.suggestion-item:not(.suggestion-sublist .suggestion-item), .suggestion-item.expanded .suggestion-sublist .suggestion-item'));
    if (items.length === 0) return;

    let currentIndex = items.findIndex(item => item.classList.contains('selected'));

    if (currentIndex === -1) {
        // Moving into the list drops any inline completion, so the typed text can be restored later.
        clearInlineCompletion({ removeText: true });
        state.allowInlineCompletion = false;
        state.originalUserQuery = elements.searchInput.value;
    }

    if (currentIndex !== -1) {
        items[currentIndex].classList.remove('selected');
    }

    let nextIndex;
    if (key === 'ArrowDown') {
        nextIndex = currentIndex + 1;
        if (nextIndex >= items.length) {
            if (currentIndex !== -1) items[currentIndex].classList.remove('selected');
            elements.searchInput.value = state.originalUserQuery;
            return;
        }
    } else if (key === 'ArrowUp') {
        if (currentIndex === 0) {
            items[currentIndex].classList.remove('selected');
            elements.searchInput.value = state.originalUserQuery;
            return;
        }
        nextIndex = currentIndex === -1 ? items.length - 1 : currentIndex - 1;
    }

    const newItem = items[nextIndex];
    if (newItem && newItem.suggestionData) {
        newItem.classList.add('selected');
        if (!state.isDisplayingInitialSuggestions) {
            elements.searchInput.value = newItem.suggestionData.text;
        }

        newItem.scrollIntoView({
            behavior: scrollBehavior(),
            block: 'nearest'
        });
    }
}
