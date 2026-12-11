import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toNavigableUrl } from '../script/utils.js';

describe('toNavigableUrl', () => {
    it('returns null for empty input or queries with whitespace', () => {
        assert.equal(toNavigableUrl(''), null);
        assert.equal(toNavigableUrl('   '), null);
        assert.equal(toNavigableUrl('http status codes'), null);
        assert.equal(toNavigableUrl('example.com search'), null);
    });

    it('keeps explicit supported schemes as-is', () => {
        assert.equal(toNavigableUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
        assert.equal(toNavigableUrl('http://example.com'), 'http://example.com');
        assert.equal(toNavigableUrl('edge://flags'), 'edge://flags');
        assert.equal(toNavigableUrl('chrome://extensions'), 'chrome://extensions');
        assert.equal(toNavigableUrl('about:blank'), 'about:blank');
        assert.equal(toNavigableUrl('file:///C:/Users/test.txt'), 'file:///C:/Users/test.txt');
        assert.equal(toNavigableUrl('mailto:user@example.com'), 'mailto:user@example.com');
    });

    it('treats email addresses as searches', () => {
        assert.equal(toNavigableUrl('user@example.com'), null);
    });

    it('uses http:// for localhost, IPv4, IPv6, and intranet hosts', () => {
        assert.equal(toNavigableUrl('localhost'), 'http://localhost');
        assert.equal(toNavigableUrl('localhost:3000/dashboard'), 'http://localhost:3000/dashboard');
        assert.equal(toNavigableUrl('127.0.0.1'), 'http://127.0.0.1');
        assert.equal(toNavigableUrl('192.168.1.10:8080/admin'), 'http://192.168.1.10:8080/admin');
        assert.equal(toNavigableUrl('[::1]:8000'), 'http://[::1]:8000');
        assert.equal(toNavigableUrl('nas:5000'), 'http://nas:5000');
        assert.equal(toNavigableUrl('router/'), 'http://router/');
        assert.equal(toNavigableUrl('router'), null);
    });

    it('uses https:// for standard domains and rejects common file extensions', () => {
        assert.equal(toNavigableUrl('example.com'), 'https://example.com');
        assert.equal(toNavigableUrl('sub.example.co.uk/path?q=1#top'), 'https://sub.example.co.uk/path?q=1#top');
        assert.equal(toNavigableUrl('node.js'), null);
        assert.equal(toNavigableUrl('index.html'), null);
        assert.equal(toNavigableUrl('config.yaml'), null);
        assert.equal(toNavigableUrl('report.pdf'), null);
    });
});
