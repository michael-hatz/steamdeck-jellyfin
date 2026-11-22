// Läuft vor jellyfin-web: TV-Layout erzwingen (D-Pad-Navigation, große Kacheln)
// und die eingebaute Gamepad-Unterstützung abschalten, damit Eingaben nicht
// doppelt verarbeitet werden – das übernimmt gamepad.js.
// Die Server-Liste kommt asynchron aus dem Speicher; das dauert nur Millisekunden, jellyfin-web
// liest die Einstellung erst später. War die Seite doch schneller, einmal neu laden.
(() => {
    self.JellyfinDeckServices.ready.then(() => {
        const service = self.JellyfinDeckServices.forUrl(location.href);
        if (!service || service.type !== 'jellyfin') return;
        try {
            const missing = localStorage.getItem('layout') !== 'tv' || localStorage.getItem('enableGamepad') !== 'false';
            localStorage.setItem('layout', 'tv');
            localStorage.setItem('enableGamepad', 'false');
            if (missing && document.readyState !== 'loading' && !sessionStorage.getItem('jdReloaded')) {
                sessionStorage.setItem('jdReloaded', '1');
                location.reload();
            }
        } catch (e) {
            console.warn('[jellyfin-deck] localStorage nicht verfügbar', e);
        }
    });
})();
