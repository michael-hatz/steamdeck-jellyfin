// Dienste-Menü (Taste X): Kacheln für die Jellyfin-Server, eigene Webseiten, die Streaming-Seiten
// und die Einstellungen. gamepad.js leitet Eingaben hierher um, solange das Menü offen ist.
// Auf der Startseite (start.html) ist das Menü immer offen und lässt sich nicht schließen.
(() => {
    'use strict';

    const COLUMNS = 4;
    const Services = self.JellyfinDeckServices;
    const services = Services.list;
    const startPage = !!window.JD_START_PAGE;

    let root = null;
    let index = 0;
    let message = '';
    const notes = {};

    function currentService() {
        return Services.forUrl(location.href);
    }

    function build() {
        root = document.createElement('div');
        root.id = 'jellyfin-deck-switcher';
        root.innerHTML = `
            <div class="jds-panel">
                <div class="jds-title">Dienst wählen</div>
                <div class="jds-message"></div>
                <div class="jds-grid"></div>
                <div class="jds-hints">
                    <span><b>A</b> Öffnen</span>
                    ${startPage
                        ? '<span><b>View</b> + <b>Start</b> halten: Beenden</span>'
                        : '<span><b>B</b> / <b>X</b> Schließen</span>'}
                </div>
            </div>`;
        root.querySelector('.jds-message').textContent = message;
        const grid = root.querySelector('.jds-grid');
        const current = currentService();
        services.forEach((s, i) => {
            const tile = document.createElement('div');
            tile.className = 'jds-tile';
            tile.style.setProperty('--jds-color', s.color);
            tile.dataset.service = s.id;
            tile.innerHTML = '<span class="jds-name"></span><span class="jds-current">Aktuell</span><span class="jds-note"></span>';
            tile.querySelector('.jds-name').textContent = s.name;
            tile.querySelector('.jds-note').textContent = notes[s.id] || '';
            if (current && current.id === s.id) tile.classList.add('jds-is-current');
            tile.addEventListener('click', () => {
                index = i;
                select();
            });
            grid.appendChild(tile);
        });
        if (startPage) root.classList.add('jds-start');
        root.addEventListener('click', (e) => {
            if (e.target === root) close();
        });
        document.documentElement.appendChild(root);
    }

    function render() {
        root.querySelectorAll('.jds-tile').forEach((t, i) => {
            t.classList.toggle('jds-focus', i === index);
            if (i === index) t.scrollIntoView({ block: 'nearest' });
        });
    }

    function open() {
        if (!root) build();
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        const cur = currentService();
        index = Math.max(0, cur ? services.findIndex((s) => s.id === cur.id) : 0);
        root.classList.add('jds-open');
        render();
    }

    function close() {
        if (startPage) return;
        if (root) root.classList.remove('jds-open');
    }

    function isOpen() {
        return !!root && root.classList.contains('jds-open');
    }

    function select() {
        const service = services[index];
        if (!service) return;
        close();
        const current = currentService();
        if (current && current.id === service.id) return;
        // Von der Startseite aus wird ihr Tab zum Tab des Dienstes
        chrome.runtime.sendMessage({ type: 'switch', service: service.id, replace: startPage });
    }

    function move(delta) {
        index = Math.min(services.length - 1, Math.max(0, index + delta));
        render();
    }

    function handle(action) {
        switch (action) {
            case 'up': move(-COLUMNS); break;
            case 'down': move(COLUMNS); break;
            case 'left': move(-1); break;
            case 'right': move(1); break;
            case 'select': select(); break;
            case 'back': close(); break;
        }
    }

    // Kurzer Hinweis auf einer Kachel, z. B. „nicht erreichbar“ (leer: ausblenden)
    function setNote(serviceId, text) {
        notes[serviceId] = text || '';
        if (!root) build();
        const tile = root.querySelector(`.jds-tile[data-service="${CSS.escape(serviceId)}"]`);
        if (tile) tile.querySelector('.jds-note').textContent = text || '';
    }

    // Meldung über den Kacheln, z. B. warum ein Dienst nicht geladen werden konnte
    function setMessage(text) {
        message = text || '';
        if (!root) build();
        root.querySelector('.jds-message').textContent = message;
    }

    // Dienste geändert (Einstellungen): Kacheln neu aufbauen, offenes Menü bleibt offen
    function refresh() {
        if (!root) return;
        const wasOpen = isOpen();
        const focused = root.querySelector('.jds-tile.jds-focus');
        const focusedId = focused && focused.dataset.service;
        root.remove();
        root = null;
        if (!wasOpen) return;
        build();
        root.classList.add('jds-open');
        const i = services.findIndex((s) => s.id === focusedId);
        index = Math.min(services.length - 1, Math.max(0, i));
        render();
    }

    Services.onChange(refresh);
    Services.ready.then(refresh);

    window.JellyfinDeckSwitcher = { open, close, isOpen, handle, setNote, setMessage };
})();
