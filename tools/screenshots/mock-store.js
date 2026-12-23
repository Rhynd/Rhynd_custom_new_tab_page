// Sample data for the store screenshots, in place of the chrome.* extension APIs (English or French, following
// the language saved in localStorage). Loaded before the page's modules.
(function () {
    const log = (...args) => console.log('[mock]', ...args);
    const day = 24 * 3600 * 1000;
    const now = Date.now();

    // Wrap a promise-returning implementation so it also supports the callback style.
    const api = (impl) => (...args) => {
        const cb = typeof args[args.length - 1] === 'function' ? args.pop() : null;
        const p = Promise.resolve().then(() => impl(...args));
        if (cb) { p.then(cb); return undefined; }
        return p;
    };
    const event = () => {
        const ls = new Set();
        return { addListener: f => ls.add(f), removeListener: f => ls.delete(f), _fire: (...a) => ls.forEach(f => f(...a)) };
    };

    const h = 3600e3;
    const fr = localStorage.getItem('language') === 'fr';
    const milkyWay = fr
        ? { url: 'https://fr.wikipedia.org/wiki/Voie_lact%C3%A9e', title: 'Voie lactée — Wikipédia' }
        : { url: 'https://en.wikipedia.org/wiki/Milky_Way', title: 'Milky Way - Wikipedia' };
    let history = [
        { url: 'https://www.youtube.com/', title: 'YouTube', visitCount: 120, typedCount: 40, lastVisitTime: now - 1 * h },
        { url: 'https://www.youtube.com/watch?v=a1', title: 'Lofi hip hop radio - beats to relax/study to - YouTube', visitCount: 6, typedCount: 0, lastVisitTime: now - 2 * h },
        { url: 'https://www.youtube.com/watch?v=b2', title: 'How the James Webb telescope works - YouTube', visitCount: 2, typedCount: 0, lastVisitTime: now - 5 * h },
        { url: 'https://music.youtube.com/', title: 'YouTube Music', visitCount: 30, typedCount: 6, lastVisitTime: now - 3 * h },
        { url: 'https://www.yourdictionary.com/', title: 'YourDictionary', visitCount: 3, typedCount: 0, lastVisitTime: now - 9 * h },
        { url: 'https://github.com/', title: 'GitHub', visitCount: 60, typedCount: 20, lastVisitTime: now - 4 * h },
        { ...milkyWay, visitCount: 4, typedCount: 0, lastVisitTime: now - 6 * h },
    ].map((x, i) => ({ id: String(i + 1), ...x }));

    const bookmarks = [
        { id: 'b1', title: 'YouTube Studio', url: 'https://studio.youtube.com/' },
        { id: 'b2', title: 'Google Drive', url: 'https://drive.google.com/' },
    ];

    const topSites = [
        { url: 'https://www.youtube.com/', title: 'YouTube' },
        { url: 'https://mail.google.com/', title: 'Gmail' },
        { url: 'https://github.com/', title: 'GitHub' },
        { url: 'https://www.reddit.com/', title: 'Reddit' },
        fr ? { url: 'https://fr.wikipedia.org/', title: 'Wikipédia' } : { url: 'https://en.wikipedia.org/', title: 'Wikipedia' },
        { url: 'https://open.spotify.com/', title: 'Spotify' },
        { url: 'https://robertsspaceindustries.com/', title: 'Roberts Space Industries' },
        { url: 'https://www.twitch.tv/', title: 'Twitch' },
        { url: 'https://www.amazon.com/', title: 'Amazon' },
        { url: 'https://www.netflix.com/', title: 'Netflix' },
    ];

    const sec = Math.floor(now / 1000);
    let closed = [
        { lastModified: sec - 120, tab: { sessionId: 's1', ...milkyWay } },
        { lastModified: sec - 1500, window: { sessionId: 'w1', tabs: [
            { url: 'https://www.reddit.com/r/space', title: 'r/space' },
            { url: 'https://www.nasa.gov/', title: 'NASA' },
            { url: 'https://www.esa.int/', title: 'ESA' },
        ] } },
        { lastModified: sec - 5400, tab: { sessionId: 's2', url: 'https://www.yr.no/', title: fr ? 'Météo - Yr' : 'Weather forecast - Yr' } },
    ];

    const makeArea = (name) => {
        const key = 'mock-storage-' + name;
        const read = () => JSON.parse(localStorage.getItem(key) || '{}');
        const write = (d) => localStorage.setItem(key, JSON.stringify(d));
        return {
            get: api((keys) => {
                const d = read();
                if (keys == null) return d;
                const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
                const out = {};
                for (const k of list) if (k in d) out[k] = d[k];
                return out;
            }),
            set: api((items) => {
                const d = read(); const changes = {};
                for (const [k, v] of Object.entries(items)) { changes[k] = { oldValue: d[k], newValue: v }; d[k] = v; }
                write(d); setTimeout(() => storageChanged._fire(changes, name));
            }),
            remove: api((keys) => {
                const d = read(); const changes = {};
                for (const k of [].concat(keys)) { changes[k] = { oldValue: d[k] }; delete d[k]; }
                write(d); setTimeout(() => storageChanged._fire(changes, name));
            }),
        };
    };
    const storageChanged = event();
    const sessionsChanged = event();

    window.__mock = { get history() { return history; }, get closed() { return closed; }, calls: [] };
    const record = (name, arg) => { window.__mock.calls.push([name, arg]); log(name, JSON.stringify(arg)); };

    window.chrome = {
        runtime: { getURL: (p) => '/' + p.replace(/^\//, ''), lastError: undefined, id: 'mock', onMessage: { _l: [], addListener(f) { this._l.push(f); } } },
        storage: { local: makeArea('local'), sync: makeArea('sync'), onChanged: storageChanged },
        history: {
            search: api(({ text = '', startTime, maxResults = 100 }) => {
                const from = startTime ?? now - day;
                const t = text.toLowerCase();
                return history
                    .filter(h => h.lastVisitTime >= from && (h.url.toLowerCase().includes(t) || h.title.toLowerCase().includes(t)))
                    .sort((a, b) => b.lastVisitTime - a.lastVisitTime)
                    .slice(0, maxResults || 100)
                    .map(h => ({ ...h }));
            }),
            deleteUrl: api(({ url }) => { record('history.deleteUrl', url); history = history.filter(h => h.url !== url); }),
            addUrl: api(({ url }) => { record('history.addUrl', url); }),
        },
        bookmarks: { search: api((q) => bookmarks.filter(b => (b.title + b.url).toLowerCase().includes(String(q).toLowerCase()))) },
        topSites: { get: api(() => topSites.map(s => ({ ...s }))) },
        tabs: {
            create: api((o) => record('tabs.create', o)),
            update: api((a, b) => record('tabs.update', b ?? a)),
            getCurrent: api(() => ({ id: 1 })),
        },
        sessions: {
            getRecentlyClosed: api(({ maxResults = 25 } = {}) => closed.slice(0, maxResults)),
            restore: api((id) => { record('sessions.restore', id); closed = closed.filter(c => (c.tab ?? c.window).sessionId !== id); setTimeout(() => sessionsChanged._fire()); }),
            onChanged: sessionsChanged,
        },
        // Google's suggestions are granted at install; the answer to requests is set with __mock.permissionAnswer.
        permissions: {
            contains: async ({ origins }) => origins.every(o => window.__mock.granted.has(o)),
            request: async ({ origins }) => {
                record('permissions.request', origins.join());
                if (window.__mock.permissionAnswer) origins.forEach(o => window.__mock.granted.add(o));
                return window.__mock.permissionAnswer;
            },
        },
    };
    // The Chrome Web Store build (?chrome) searches with the browser's own engine and asks for Google's suggestions too.
    const chromeStore = new URLSearchParams(location.search).has('chrome');
    window.chrome.search = { query: api((o) => record('search.query', o)) };
    window.chrome.runtime.getManifest = () => (chromeStore ? {} : { host_permissions: ['https://suggestqueries.google.com/*'] });
    window.__mock.granted = new Set(chromeStore ? [] : ['https://suggestqueries.google.com/*']);
    window.__mock.permissionAnswer = true;
    window.__mock.sendMessage = (msg) => new Promise(res => { let answered = false; for (const f of window.chrome.runtime.onMessage._l) f(msg, {}, (r) => { answered = true; res(r); }); if (!answered) res(undefined); });

    // Fake Google suggestions (the real endpoint has no CORS headers for a normal page).
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
        const url = String(input);
        const engines = { 'suggestqueries.google.com': 'google', 'api.bing.com': 'bing', 'duckduckgo.com': 'ddg', 'search.brave.com': 'brave', 'ac.ecosia.org': 'ecosia' };
        const host = url.startsWith('https://') ? new URL(url).hostname : '';
        if (engines[host]) {
            record('fetch', url);
            const params = new URL(url).searchParams;
            const q = params.get('q') ?? params.get('query');
            const tag = engines[host];
            const known = fr
                ? { you: ['youtube', 'youtube musique', 'youtube kids', 'youtube mp3'] }
                : { you: ['youtube', 'youtube music', 'youtube tv', 'youtube kids'] };
            const list = known[q.toLowerCase()] ?? [q, `${q} news`, `${q} near me`];
            const body = JSON.stringify(tag === 'bing'
                ? { AS: { Query: q, Results: [{ Type: 'AS', Suggests: list.map(Txt => ({ Txt })) }] } }
                : [q, list]);
            return new Promise((resolve, reject) => {
                const t = setTimeout(() => resolve(new Response(body)), 150);
                init?.signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); });
            });
        }
        return realFetch(input, init);
    };

    // Don't actually leave the page when the extension navigates.
    window.__navigations = [];
    log('mock chrome ready');
})();
