import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../script/strings.js';

function placeholders(str) {
    return Array.from(str.matchAll(/\{(\w+)\}/g), m => m[1]).sort();
}

describe('i18n parity', () => {
    it('keeps STRINGS.en and STRINGS.fr keys, types, and placeholders in sync', () => {
        const enKeys = Object.keys(STRINGS.en).sort();
        const frKeys = Object.keys(STRINGS.fr).sort();
        assert.deepEqual(frKeys, enKeys);

        for (const key of enKeys) {
            const enVal = STRINGS.en[key];
            const frVal = STRINGS.fr[key];
            assert.equal(typeof frVal, typeof enVal, `Type mismatch for key "${key}"`);
            if (typeof enVal === 'string') {
                assert.deepEqual(placeholders(frVal), placeholders(enVal), `Placeholder mismatch for key "${key}"`);
            } else {
                assert.equal(typeof enVal({ count: 1 }), 'string');
                assert.equal(typeof frVal({ count: 1 }), 'string');
                assert.equal(typeof enVal({ count: 2 }), 'string');
                assert.equal(typeof frVal({ count: 2 }), 'string');
            }
        }
    });

    it('keeps _locales/en and _locales/fr messages.json keys in sync', () => {
        const en = JSON.parse(readFileSync(new URL('../_locales/en/messages.json', import.meta.url), 'utf8'));
        const fr = JSON.parse(readFileSync(new URL('../_locales/fr/messages.json', import.meta.url), 'utf8'));
        assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort());
        for (const key of Object.keys(en)) {
            assert.ok(en[key]?.message?.length > 0, `Empty en message for "${key}"`);
            assert.ok(fr[key]?.message?.length > 0, `Empty fr message for "${key}"`);
        }
    });
});
