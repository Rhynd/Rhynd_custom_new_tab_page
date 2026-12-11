// Serves the new tab page with mock-store.js (sample data) in place of the extension APIs, for the store screenshots.
// Usage: node server-store.mjs <extension-root> [port]   (capture.mjs starts it itself)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.argv[2]);
const port = Number(process.argv[3] || 8765);
const here = path.dirname(fileURLToPath(import.meta.url));
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.svg': 'image/svg+xml' };

const favicon = (pageUrl) => {
    let host = '?';
    try { host = new URL(pageUrl).hostname.replace(/^www\./, ''); } catch {}
    if (host.endsWith('.invalid') || host === 'claude.ai') return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#888"/></svg>';
    const hue = [...host].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="hsl(${hue},55%,45%)"/><text x="16" y="22" font-family="Segoe UI,Arial" font-size="17" font-weight="700" fill="#fff" text-anchor="middle">${host[0].toUpperCase()}</text></svg>`;
};

const icons = new Map();
http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/_favicon')) {
        const pageUrl = url.searchParams.get('pageUrl');
        let host = '';
        try { host = new URL(pageUrl).hostname; } catch {}
        if (!icons.has(host)) {
            icons.set(host, fetch('https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(host))
                .then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ({ type: 'image/png', body: Buffer.from(b) }))
                .catch(() => ({ type: 'image/svg+xml', body: favicon(pageUrl) })));
        }
        icons.get(host).then(({ type, body }) => { res.writeHead(200, { 'Content-Type': type }); res.end(body); });
        return;
    }
    if (url.pathname === '/mock-chrome.js') {
        res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
        return res.end(fs.readFileSync(path.join(here, 'mock-store.js')));
    }
    const rel = url.pathname === '/' ? '/new_tab.html' : decodeURIComponent(url.pathname);
    const file = path.join(root, rel);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); return res.end('not found');
    }
    let body = fs.readFileSync(file);
    if (rel === '/new_tab.html') {
        body = body.toString().replace('<link rel="stylesheet"', '<script src="/mock-chrome.js"></script>\n    <link rel="stylesheet"');
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
}).listen(port, '127.0.0.1', () => console.log(`serving ${root} on http://127.0.0.1:${port}/`));
