// Takes the store screenshots (1280 x 800, English and French) with headless Edge, using the
// page with sample data (mock-store.js) instead of real browsing data.
//
// Usage, from the project root:  node tools/screenshots/capture.mjs [output-dir] [only-shot, e.g. fr/2-suggestions]
// For the Chrome Web Store version, set STORE=chrome (output: store/screenshots/chrome/<language>/*.png).
// Output: store/screenshots/<language>/*.png by default. Site icons come from Google's public favicon service.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..', '..');
const server = spawn(process.execPath, [path.join(here, 'server-store.mjs'), projectRoot, '8766'], { stdio: 'ignore' });
process.on('exit', () => server.kill());

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const forChrome = process.env.STORE === 'chrome';
const PAGE = 'http://127.0.0.1:8766/' + (forChrome ? '?chrome' : '');
const PORT = 9333;
const outDir = path.resolve(process.argv[2] || path.join(projectRoot, 'store', 'screenshots', forChrome ? 'chrome' : ''));
const only = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms));

await sleep(500); // Server start.
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-shots-'));
const edge = spawn(EDGE, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1280,800', 'about:blank'
], { stdio: 'ignore' });

let target;
for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try {
        target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page');
    } catch { /* not up yet */ }
}
if (!target) throw new Error('Edge did not start');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let nextId = 0;
const pending = new Map();
const waiters = [];
ws.addEventListener('message', ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
        waiters.filter(w => w.method === msg.method).forEach(w => { waiters.splice(waiters.indexOf(w), 1); w.resolve(msg.params); });
    }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
});
const once = method => new Promise(resolve => waiters.push({ method, resolve }));
const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // The page closes the suggestions when it loses focus.
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

/** Loads the page with the given settings (and language), runs `setup`, then saves a screenshot. */
async function shot(name, { settings = {}, hash = '', setup = '' } = {}) {
    if (only && name !== only) return;
    // Start from a clean state: stored settings live in the mock's localStorage.
    const loaded = once('Page.loadEventFired');
    await send('Page.navigate', { url: PAGE + (forChrome ? '&setup' : '?setup') });
    await loaded;
    const language = settings.language ?? 'en';
    await evaluate(`localStorage.clear();
        localStorage.setItem('mock-storage-sync', JSON.stringify({ settings: ${JSON.stringify(settings)} }));
        localStorage.setItem('language', ${JSON.stringify(language)});`);
    const reloaded = once('Page.loadEventFired');
    await send('Page.navigate', { url: PAGE + hash });
    await reloaded;
    await sleep(1200); // Favicons, background and theme.
    if (setup) await evaluate(setup);
    await sleep(2000); // Favicons of the rows that just appeared.
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(path.join(outDir, name)), { recursive: true });
    fs.writeFileSync(path.join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
    console.log('saved', name);
}

const typeInSearch = text => `
    const input = document.getElementById('search-input');
    input.focus();
    input.value = ${JSON.stringify(text)};
    input.dispatchEvent(new Event('input', { bubbles: true }));`;

const openTileMenu = index => `
    const tile = document.querySelectorAll('.link-tile:not(.add-link-tile)')[${index}];
    tile.querySelector('.link-menu-button').click();`;

for (const language of ['en', 'fr']) {
    const prefix = `${language}/`;
    await shot(prefix + '1-new-tab', { settings: { language } });
    await shot(prefix + '2-suggestions', { settings: { language }, setup: typeInSearch('you') });
    await shot(prefix + '3-shortcut-menu', { settings: { language }, setup: openTileMenu(2) });
    await shot(prefix + '4-settings', { settings: { language }, hash: '#settings', setup: 'document.activeElement?.blur();' });
    await shot(prefix + '5-colours', {
        settings: { language, accentMode: 'background', backgroundDim: 15 },
        hash: '#settings',
        setup: `const c = document.querySelector('#settings-dialog .dialog-content'); c.scrollTop = c.scrollHeight;`
    });
}

await send('Browser.close').catch(() => {});
edge.kill();
process.exit(0);
