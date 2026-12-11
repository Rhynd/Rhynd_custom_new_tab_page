import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeModel, trimModelToQuota } from '../script/quickLinks.js';

describe('quickLinks model helpers', () => {
    it('sanitizes malformed stored models safely', () => {
        assert.deepEqual(sanitizeModel(null), { pinned: [], hidden: [] });
        assert.deepEqual(
            sanitizeModel({
                pinned: [{ url: 'https://a.com', title: 123 }, { title: 'missing url' }],
                hidden: ['https://b.com', 42, null]
            }),
            {
                pinned: [{ url: 'https://a.com', title: '123' }],
                hidden: ['https://b.com']
            }
        );
    });

    it('trims oldest hidden URLs to stay within the sync storage byte budget', () => {
        const longHidden = Array.from({ length: 80 }, (_, i) => `https://example.com/${'x'.repeat(120)}/${i}`);
        const model = {
            pinned: [{ url: 'https://keep.me/', title: 'Keep' }],
            hidden: longHidden
        };
        const trimmed = trimModelToQuota(model, 1000);
        const bytes = new TextEncoder().encode(JSON.stringify(trimmed)).length;

        assert.ok(bytes <= 1000, `Expected <= 1000 bytes, got ${bytes}`);
        assert.deepEqual(trimmed.pinned, model.pinned);
        assert.ok(trimmed.hidden.length > 0 && trimmed.hidden.length < longHidden.length);
        // Keeps the most recently hidden entries (tail of array).
        assert.equal(trimmed.hidden.at(-1), longHidden.at(-1));
    });
});
