import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scoreHistoryItem, findInlineCompletion } from '../script/autocomplete.js';

const DAY = 24 * 60 * 60 * 1000;

describe('scoreHistoryItem', () => {
    it('weights typed visits higher than regular visits', () => {
        const now = Date.now();
        const regular = { url: 'https://a.com/', title: 'A', visitCount: 5, typedCount: 0, lastVisitTime: now };
        const typed = { url: 'https://b.com/', title: 'B', visitCount: 5, typedCount: 3, lastVisitTime: now };
        assert.ok(scoreHistoryItem(typed) > scoreHistoryItem(regular));
    });

    it('decays score for older visits', () => {
        const now = Date.now();
        const recent = { url: 'https://a.com/', title: 'A', visitCount: 5, typedCount: 0, lastVisitTime: now - DAY };
        const older = { url: 'https://a.com/', title: 'A', visitCount: 5, typedCount: 0, lastVisitTime: now - 40 * DAY };
        assert.ok(scoreHistoryItem(recent) > scoreHistoryItem(older));
    });

    it('boosts host prefix matches above title word matches', () => {
        const now = Date.now();
        const hostMatch = { url: 'https://www.github.com/', title: 'Code', visitCount: 5, typedCount: 0, lastVisitTime: now };
        const titleMatch = { url: 'https://example.com/', title: 'GitHub Guide', visitCount: 5, typedCount: 0, lastVisitTime: now };
        assert.ok(scoreHistoryItem(hostMatch, 'git') > scoreHistoryItem(titleMatch, 'git'));
    });
});

describe('findInlineCompletion', () => {
    const now = Date.now();
    const items = [
        { url: 'https://www.youtube.com/watch?v=123', title: 'Video', visitCount: 10, typedCount: 2, lastVisitTime: now },
        { url: 'https://github.com/rhynd/repo', title: 'Repo', visitCount: 5, typedCount: 1, lastVisitTime: now },
        { url: 'https://rare.example.com/', title: 'Rare', visitCount: 1, typedCount: 0, lastVisitTime: now },
        { url: 'edge://settings', title: 'Settings', visitCount: 20, typedCount: 5, lastVisitTime: now }
    ];

    it('completes hostnames for frequently visited or typed sites', () => {
        const match = findInlineCompletion('you', items);
        assert.deepEqual(match, { text: 'youtube.com', url: 'https://www.youtube.com/' });
    });

    it('completes paths once the user types a slash', () => {
        const match = findInlineCompletion('github.com/rh', items);
        assert.deepEqual(match, { text: 'github.com/rhynd/repo', url: 'https://github.com/rhynd/repo' });
    });

    it('ignores low-visit untyped entries, spaces, and non-http(s) URLs', () => {
        assert.equal(findInlineCompletion('rare', items), null);
        assert.equal(findInlineCompletion('you tube', items), null);
        assert.equal(findInlineCompletion('edge', items), null);
    });
});
