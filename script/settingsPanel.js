import { settings, updateSettings, resetSettings, onSettingsChanged, SEARCH_ENGINES, AI_ASSISTANTS } from './settings.js';
import { setCustomBackground, resetBackground, hasCustomBackground, onBackgroundChanged } from './backgroundManager.js';

const SELECT_OPTIONS = {
    searchEngine: SEARCH_ENGINES,
    aiAssistant: AI_ASSISTANTS
};

function getControls(dialog) {
    return Array.from(dialog.querySelectorAll('[data-setting]'));
}

function formatRangeValue(input) {
    return `${input.value}${input.dataset.unit ?? ''}`;
}

/** Shows the current settings in the panel's controls. */
function syncControls(dialog) {
    for (const control of getControls(dialog)) {
        const value = settings[control.dataset.setting];
        if (control.type === 'checkbox') {
            control.checked = value;
        } else {
            control.value = String(value);
        }
        if (control.type === 'range') {
            const output = control.parentElement.querySelector('output');
            if (output) output.value = formatRangeValue(control);
        }
    }
}

function readControlValue(control) {
    if (control.type === 'checkbox') return control.checked;
    if (control.type === 'range') return Number(control.value);
    return control.value;
}

function bindControls(dialog) {
    for (const control of getControls(dialog)) {
        const key = control.dataset.setting;

        if (control.tagName === 'SELECT' && SELECT_OPTIONS[key]) {
            for (const [value, { name }] of Object.entries(SELECT_OPTIONS[key])) {
                control.add(new Option(name, value));
            }
        }

        if (control.type === 'range') {
            // Preview while dragging, save once released.
            control.addEventListener('input', () => {
                const output = control.parentElement.querySelector('output');
                if (output) output.value = formatRangeValue(control);
                updateSettings({ [key]: readControlValue(control) }, { persist: false });
            });
        }

        control.addEventListener('change', () => {
            updateSettings({ [key]: readControlValue(control) });
        });
    }
}

function bindBackgroundControls(dialog) {
    const uploadButton = dialog.querySelector('#bg-upload-btn');
    const resetButton = dialog.querySelector('#bg-reset-btn');
    const fileInput = dialog.querySelector('#bg-upload');
    const status = dialog.querySelector('#bg-status');

    const setStatus = (message) => {
        if (status) status.textContent = message;
    };
    const updateResetButton = (hasCustom) => {
        resetButton.disabled = !hasCustom;
    };

    hasCustomBackground().then(updateResetButton);
    onBackgroundChanged(updateResetButton);

    uploadButton.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        // Reset so the same file can be chosen again.
        fileInput.value = '';
        if (!file) return;
        try {
            await setCustomBackground(file);
            setStatus('');
        } catch (error) {
            setStatus(error.message || 'The image could not be saved.');
        }
    });

    resetButton.addEventListener('click', async () => {
        await resetBackground();
        setStatus('');
    });
}

export function initSettingsPanel() {
    const dialog = document.getElementById('settings-dialog');
    const openButton = document.getElementById('settings-btn');
    if (!dialog || !openButton) return;

    bindControls(dialog);
    bindBackgroundControls(dialog);
    syncControls(dialog);
    onSettingsChanged(() => syncControls(dialog));

    openButton.addEventListener('click', () => {
        syncControls(dialog);
        dialog.showModal();
    });

    dialog.querySelector('#settings-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('#settings-reset').addEventListener('click', () => resetSettings());

    // The content fills the dialog, so a click whose target is the dialog itself landed on the backdrop.
    // Also require the press to start there, so dragging a slider out of the panel doesn't close it.
    let pressedOnBackdrop = false;
    dialog.addEventListener('mousedown', (event) => {
        pressedOnBackdrop = event.target === dialog;
    });
    dialog.addEventListener('click', (event) => {
        if (pressedOnBackdrop && event.target === dialog) dialog.close();
        pressedOnBackdrop = false;
    });
}
