export const state = {
    abortController: new AbortController(),
    userFocusedInput: false,
    expandedGroups: new Set(),
    originalUserQuery: '',
    isDisplayingInitialSuggestions: false,
    // The query the displayed suggestions were fetched for (used to highlight matches).
    suggestionQuery: '',
    // Inline URL completion currently shown in the search bar: { text, url }.
    inlineCompletion: null,
    // Inline completion is only offered right after the user types (not after deleting text).
    allowInlineCompletion: false
};
