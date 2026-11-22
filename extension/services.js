// Liste der Dienste im Dienste-Menü (X). Wird von background.js, den Content-Scripts und den
// eigenen Seiten (start.html, settings.html) geladen.
//
// Eingebaute Dienste stehen hier fest; Jellyfin-Server und weitere Webseiten werden in der
// Einstellungsseite gepflegt und in chrome.storage.local (Schlüssel jdConfig) gespeichert:
//   { jellyfin: [{ id, name, url }], sites: [{ id, name, url, color }], hidden: [id …], seededUrl }
// Die Adresse aus der Konfigurationsdatei (config.js, von jellyfin-deck.sh geschrieben) wird
// als Server mit der ID „jellyfin“ übernommen, sobald sie sich ändert (z. B. ./install.sh <Adresse>).
(() => {
    'use strict';

    const STORAGE_KEY = 'jdConfig';
    const SETTINGS_ID = 'settings';

    const BUILTIN = [
        { id: 'ard', name: 'ARD Mediathek', url: 'https://www.ardmediathek.de/', hosts: ['ardmediathek.de'], color: '#003480' },
        { id: 'zdf', name: 'ZDF Mediathek', url: 'https://www.zdf.de/', hosts: ['zdf.de'], color: '#fa7d19' },
        { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/', hosts: ['youtube.com'], color: '#ff0000' },
        { id: 'arte', name: 'ARTE', url: 'https://www.arte.tv/de/', hosts: ['arte.tv'], color: '#fd4600' },
        { id: 'rtlplus', name: 'RTL+', url: 'https://plus.rtl.de/', hosts: ['plus.rtl.de'], color: '#e4002b' },
        { id: 'netflix', name: 'Netflix', url: 'https://www.netflix.com/browse', hosts: ['netflix.com'], color: '#b20710' },
        { id: 'joyn', name: 'Joyn', url: 'https://www.joyn.de/', hosts: ['joyn.de'], color: '#5b2bd8' },
        { id: 'plex', name: 'Plex', url: 'https://app.plex.tv/desktop/', hosts: ['plex.tv'], color: '#e5a00d' }
    ];

    const JELLYFIN_COLOR = '#00a4dc';
    // Farben für eigene Webseiten (in der Einstellungsseite durchschaltbar)
    const COLORS = ['#2e7d32', '#00838f', '#1565c0', '#6a1b9a', '#ad1457', '#c62828', '#ef6c00', '#5d4037', '#455a64'];

    const seedUrl = normalizeJellyfinUrl(self.JD_JELLYFIN_URL || '');
    const list = [];
    const listeners = [];
    let config = applySeed(undefined).config;

    // Wie install.sh: Schema ergänzen, /web/… und abschließende Slashes entfernen
    function normalizeJellyfinUrl(input) {
        let url = String(input || '').trim();
        if (!url) return '';
        if (!/^https?:\/\//i.test(url)) url = `http://${url}`;
        let parsed;
        try {
            // wie location.href: Schema und Host klein, Standard-Port entfernt
            parsed = new URL(url);
        } catch (e) {
            return '';
        }
        const path = parsed.pathname.replace(/\/web(\/.*)?$/, '').replace(/\/+$/, '');
        return `${parsed.origin}${path}`;
    }

    function normalizeSiteUrl(input) {
        let url = String(input || '').trim();
        if (!url) return '';
        if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
        try {
            return new URL(url).href;
        } catch (e) {
            return '';
        }
    }

    function hostOf(url) {
        try {
            return new URL(url).hostname.replace(/^www\./, '');
        } catch (e) {
            return '';
        }
    }

    function newId(prefix) {
        return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    }

    function clean(stored) {
        const c = stored && typeof stored === 'object' ? stored : {};
        return {
            jellyfin: Array.isArray(c.jellyfin) ? c.jellyfin.filter((s) => s && s.id && s.url) : [],
            sites: Array.isArray(c.sites) ? c.sites.filter((s) => s && s.id && s.url) : [],
            hidden: Array.isArray(c.hidden) ? c.hidden.filter((id) => typeof id === 'string') : [],
            seededUrl: typeof c.seededUrl === 'string' ? c.seededUrl : ''
        };
    }

    // Übernimmt eine geänderte Adresse aus der Konfigurationsdatei. changed: muss gespeichert werden
    function applySeed(stored) {
        const c = clean(stored);
        const fresh = !stored;
        if (!fresh && seedUrl === c.seededUrl) return { config: c, changed: false };
        const own = c.jellyfin.find((s) => s.id === 'jellyfin');
        if (seedUrl) {
            const same = c.jellyfin.find((s) => s.url === seedUrl);
            if (own) own.url = seedUrl;
            else if (!same) c.jellyfin.unshift({ id: 'jellyfin', name: 'Jellyfin', url: seedUrl });
        } else if (own && !fresh) {
            // ./install.sh none: eigener Server entfällt
            c.jellyfin = c.jellyfin.filter((s) => s !== own);
        }
        c.seededUrl = seedUrl;
        return { config: c, changed: true };
    }

    function settingsUrl() {
        try {
            return chrome.runtime.getURL('settings.html');
        } catch (e) {
            return '';
        }
    }

    function rebuild() {
        const next = [
            ...config.jellyfin.map((s) => ({
                id: s.id, type: 'jellyfin', name: s.name || 'Jellyfin', base: normalizeJellyfinUrl(s.url) || s.url,
                url: `${normalizeJellyfinUrl(s.url) || s.url}/web/index.html`, color: JELLYFIN_COLOR
            })),
            ...config.sites.map((s, i) => ({
                id: s.id, type: 'site', name: s.name || hostOf(s.url), url: s.url,
                hosts: [hostOf(s.url)].filter(Boolean), color: s.color || COLORS[i % COLORS.length]
            })).filter((s) => s.hosts.length),
            ...BUILTIN.filter((s) => !config.hidden.includes(s.id)).map((s) => ({ ...s, type: 'builtin' })),
            { id: SETTINGS_ID, type: 'settings', name: '⚙ Einstellungen', url: settingsUrl(), color: '#3a3f4b' }
        ];
        list.splice(0, list.length, ...next);
    }

    function hostMatches(host, domain) {
        return host === domain || host.endsWith(`.${domain}`);
    }

    function serviceForUrl(url) {
        if (!url) return null;
        const jellyfin = list.find((s) => s.type === 'jellyfin' && (url.startsWith(`${s.base}/`) || url === s.base));
        if (jellyfin) return jellyfin;
        const settings = list.find((s) => s.id === SETTINGS_ID);
        if (settings && settings.url && url.startsWith(settings.url)) return settings;
        let target;
        try {
            target = new URL(url);
        } catch (e) {
            return null;
        }
        // Passender Host (eigene Seiten: auch gleicher Port); bei mehreren gewinnt der Eintrag,
        // dessen Adresse den längsten passenden Pfad hat, sonst der erste in der Liste
        let best = null;
        let bestScore = -Infinity;
        for (const s of list) {
            if (!s.hosts || !s.hosts.some((d) => hostMatches(target.hostname, d))) continue;
            let score = 0;
            if (s.type === 'site') {
                const own = new URL(s.url);
                if (own.port !== target.port) continue;
                const prefix = own.pathname.replace(/\/+$/, '');
                // Pfad passt nicht: nur nehmen, wenn kein anderer Dienst zu dem Host passt
                if (prefix) score = target.pathname === prefix || target.pathname.startsWith(`${prefix}/`) ? prefix.length : -1;
            }
            if (score > bestScore) {
                best = s;
                bestScore = score;
            }
        }
        return best;
    }

    async function load() {
        let stored;
        try {
            stored = (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY];
        } catch (e) {
            // Nicht als Neuinstallation werten – sonst würden die Einstellungen überschrieben
            console.warn('[jellyfin-deck] Einstellungen nicht lesbar', e);
            rebuild();
            return { config: clean(config), changed: false };
        }
        const result = applySeed(stored);
        config = result.config;
        rebuild();
        return result;
    }

    // Übernimmt die Änderung sofort (nicht erst über storage.onChanged), damit direkt folgende
    // Aktionen auf dem neuen Stand arbeiten
    async function save(next) {
        const value = { ...clean(next), seededUrl: config.seededUrl };
        await chrome.storage.local.set({ [STORAGE_KEY]: value });
        config = clean(value);
        rebuild();
    }

    rebuild();
    const ready = load().then(() => undefined);

    try {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area !== 'local' || !changes[STORAGE_KEY]) return;
            config = clean(changes[STORAGE_KEY].newValue);
            rebuild();
            for (const fn of listeners) {
                try {
                    fn();
                } catch (e) {
                    console.warn('[jellyfin-deck]', e);
                }
            }
        });
    } catch (e) {
        // ohne Erweiterungs-Kontext (sollte nicht vorkommen)
    }

    self.JellyfinDeckServices = {
        list,
        ready,
        builtin: BUILTIN,
        colors: COLORS,
        byId: (id) => list.find((s) => s.id === id),
        forUrl: serviceForUrl,
        config: () => clean(JSON.parse(JSON.stringify(config))),
        save,
        load,
        onChange: (fn) => listeners.push(fn),
        normalizeJellyfinUrl,
        normalizeSiteUrl,
        hostOf,
        newId
    };
})();
