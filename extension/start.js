// Startseite: zeigt das Dienste-Menü und, falls ein Dienst nicht geladen werden konnte
// (background.js leitet dann hierher um), den Grund. Prüft, ob die Jellyfin-Server erreichbar sind.
(() => {
    'use strict';

    const CHECK_INTERVAL = 5000;
    const CHECK_TIMEOUT = 4000;

    const Services = self.JellyfinDeckServices;
    const switcher = window.JellyfinDeckSwitcher;

    function errorMessage(params) {
        const error = params.get('error');
        if (!error) return '';
        const service = Services.byId(params.get('service'));
        if (service && service.type === 'jellyfin') {
            return `${service.name} unter ${service.base} ist nicht erreichbar (${error}). ` +
                'Hat sich die Adresse geändert? Dann unter ⚙ Einstellungen anpassen.';
        }
        const name = service ? service.name : 'Die Seite';
        return `${name} konnte nicht geladen werden (${error}). Bitte die Internetverbindung prüfen.`;
    }

    async function reachable(base) {
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), CHECK_TIMEOUT);
        try {
            const res = await fetch(`${base}/System/Info/Public`, { signal: abort.signal, cache: 'no-store' });
            return res.ok;
        } catch (e) {
            return false;
        } finally {
            clearTimeout(timer);
        }
    }

    function checkJellyfin() {
        if (document.hidden) return;
        for (const s of Services.list.filter((x) => x.type === 'jellyfin')) {
            reachable(s.base).then((ok) => switcher.setNote(s.id, ok ? '' : 'nicht erreichbar'));
        }
    }

    Services.ready.then(() => {
        const params = new URLSearchParams(location.search);
        switcher.setMessage(errorMessage(params));
        switcher.open();
        checkJellyfin();
        setInterval(checkJellyfin, CHECK_INTERVAL);
    });
})();
