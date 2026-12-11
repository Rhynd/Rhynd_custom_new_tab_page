import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { groupHistoryItems } from '../script/api.js';

describe('groupHistoryItems', () => {
    const now = Date.now();

    it('deduplicates URLs and groups multiple pages under the same domain', () => {
        const items = [
            { id: '1', url: 'https://www.example.com/about', title: 'About', visitCount: 2, typedCount: 0, lastVisitTime: now - 1000 },
            { id: '2', url: 'https://www.example.com/', title: 'Home', visitCount: 5, typedCount: 1, lastVisitTime: now - 2000 },
            { id: '3', url: 'https://www.example.com/about', title: 'About dup', visitCount: 1, typedCount: 0, lastVisitTime: now - 3000 },
            { id: '4', url: 'https://solo.org/page', title: 'Solo', visitCount: 3, typedCount: 0, lastVisitTime: now }
        ];

        const grouped = groupHistoryItems(items);
        assert.equal(grouped.length, 2);
        // Without a query, sorted by most recent visit: solo.org first, then example.com group.
        assert.equal(grouped[0].url, 'https://solo.org/page');
        assert.equal(grouped[0].isGroup, undefined);

        assert.equal(grouped[1].isGroup, true);
        assert.equal(grouped[1].text, 'example.com');
        // Prefers the root "/" URL for the group.
        assert.equal(grouped[1].url, 'https://www.example.com/');
        assert.equal(grouped[1].items.length, 2);
    });

    it('sorts by frecency score when a query is provided', () => {
        const items = [
            { id: '1', url: 'https://other.com/foo', title: 'Recent other', visitCount: 1, typedCount: 0, lastVisitTime: now },
            { id: '2', url: 'https://foobar.com/', title: 'Foobar', visitCount: 20, typedCount: 5, lastVisitTime: now - 5000 }
        ];
        const grouped = groupHistoryItems(items, 'foo');
        assert.equal(grouped[0].url, 'https://foobar.com/');
    });
});
