// Einstellungsseite (settings.html): Jellyfin-Server und weitere Webseiten hinzufügen, bearbeiten,
// sortieren und löschen; eingebaute Dienste ein- und ausblenden. Gespeichert wird über
// services.js in chrome.storage.local – Dienste-Menü und Hintergrund-Dienst übernehmen
// Änderungen sofort.
//
// Steuerung: gamepad.js ruft die Funktionen aus window.JellyfinDeckPage auf
// (D-Pad, A, B, Y, View); Texte werden mit der Bildschirmtastatur eingegeben.
(() => {
    'use strict';

    const CHECK_TIMEOUT = 4000;
    const JELLYFIN_COLOR = '#00a4dc';

    const Services = self.JellyfinDeckServices;
    const osk = window.JellyfinDeckOSK;
    const switcher = window.JellyfinDeckSwitcher;

    const dom = {
        title: document.querySelector('.jdset-title'),
        message: document.querySelector('.jdset-message'),
        rows: document.querySelector('.jdset-rows'),
        hints: document.querySelector('.jdset-hints')
    };

    let view = 'list';
    let rows = [];
    let index = 0;
    // Bearbeitung: { kind: 'jellyfin' | 'site', id (null: neu), name, url, color, confirmDelete }
    let edit = null;
    let busy = false;
    let message = { text: '', error: false };
    // Erreichbarkeit der Jellyfin-Server: id → { ok, name }
    const status = {};

    function setMessage(text, error) {
        message = { text: text || '', error: !!error };
        dom.message.textContent = message.text;
        dom.message.classList.toggle('jdset-error', message.error);
    }

    // ---------- Daten ----------

    async function serverInfo(base) {
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), CHECK_TIMEOUT);
        try {
            const res = await fetch(`${base}/System/Info/Public`, { signal: abort.signal, cache: 'no-store' });
            if (!res.ok) return null;
            const info = await res.json().catch(() => ({}));
            return info && typeof info === 'object' ? info : {};
        } catch (e) {
            return null;
        } finally {
            clearTimeout(timer);
        }
    }

    function checkServers() {
        for (const s of Services.config().jellyfin) {
            serverInfo(s.url).then((info) => {
                status[s.id] = { ok: !!info, url: s.url };
                if (view === 'list') render();
            });
        }
    }

    function listOf(c, kind) {
        return kind === 'jellyfin' ? c.jellyfin : c.sites;
    }

    function siteColor(site, i) {
        const service = Services.byId(site.id);
        return (service && service.color) || site.color || Services.colors[i % Services.colors.length];
    }

    // ---------- Zeilen ----------

    function statusValue(server) {
        const st = status[server.id];
        if (!st || st.url !== server.url) return { value: 'wird geprüft …', valueClass: '' };
        return st.ok
            ? { value: 'erreichbar', valueClass: 'jdset-ok' }
            : { value: 'nicht erreichbar', valueClass: 'jdset-bad' };
    }

    function listRows() {
        const c = Services.config();
        const r = [];
        r.push({ section: 'Jellyfin-Server' });
        c.jellyfin.forEach((s) => r.push({
            key: `jellyfin:${s.id}`, label: s.name || 'Jellyfin', sub: s.url, swatch: JELLYFIN_COLOR,
            ...statusValue(s), action: () => startEdit('jellyfin', s)
        }));
        r.push({ key: 'jellyfin:add', cls: 'jdset-add', label: '+ Jellyfin-Server hinzufügen', action: () => startEdit('jellyfin', null) });

        r.push({ section: 'Weitere Webseiten' });
        c.sites.forEach((s, i) => r.push({
            key: `site:${s.id}`, label: s.name || Services.hostOf(s.url), sub: s.url, swatch: siteColor(s, i),
            action: () => startEdit('site', s)
        }));
        r.push({ key: 'site:add', cls: 'jdset-add', label: '+ Webseite hinzufügen', action: () => startEdit('site', null) });

        r.push({ section: 'Eingebaute Dienste' });
        for (const b of Services.builtin) {
            const hidden = c.hidden.includes(b.id);
            r.push({
                key: `builtin:${b.id}`, label: b.name, sub: b.url, swatch: b.color,
                value: hidden ? 'ausgeblendet' : 'im Menü', valueClass: hidden ? 'jdset-bad' : 'jdset-ok',
                action: () => toggleBuiltin(b.id)
            });
        }
        return r;
    }

    function editRows() {
        const c = Services.config();
        const items = listOf(c, edit.kind);
        const pos = edit.id ? items.findIndex((s) => s.id === edit.id) : -1;
        const r = [];
        r.push({ key: 'name', input: 'name', label: 'Name', placeholder: edit.kind === 'jellyfin' ? 'leer: Name des Servers' : 'leer: Adresse der Seite' });
        r.push({
            key: 'url', input: 'url', label: 'Adresse',
            placeholder: edit.kind === 'jellyfin' ? 'z. B. http://192.168.178.20:8096' : 'z. B. https://www.example.com'
        });
        if (edit.kind === 'site') {
            r.push({
                key: 'color', label: 'Farbe der Kachel', swatch: edit.color, value: '◀ ▶ / A wechseln',
                action: () => cycleColor(1), left: () => cycleColor(-1), right: () => cycleColor(1)
            });
        }
        r.push({
            key: 'save', cls: 'jdset-button',
            label: edit.kind === 'jellyfin' ? '✓ Speichern (Verbindung wird geprüft)' : '✓ Speichern',
            action: saveEdit
        });
        if (pos > 0) r.push({ key: 'up', cls: 'jdset-button', label: '▲ Im Menü nach vorne', action: () => moveEntry(-1) });
        if (pos >= 0 && pos < items.length - 1) r.push({ key: 'down', cls: 'jdset-button', label: '▼ Im Menü nach hinten', action: () => moveEntry(1) });
        if (pos >= 0) {
            r.push({
                key: 'delete', cls: 'jdset-button jdset-danger',
                label: edit.confirmDelete ? 'Wirklich löschen? Zum Bestätigen A drücken' : '✕ Löschen',
                action: deleteEntry
            });
        }
        r.push({ key: 'cancel', cls: 'jdset-button', label: 'Abbrechen', action: cancelEdit });
        return r;
    }

    // ---------- Aktionen ----------

    function startEdit(kind, entry) {
        const c = Services.config();
        edit = {
            kind,
            id: entry ? entry.id : null,
            name: entry ? entry.name || '' : '',
            url: entry ? entry.url : '',
            color: kind === 'site'
                ? (entry ? siteColor(entry, c.sites.findIndex((s) => s.id === entry.id)) : Services.colors[c.sites.length % Services.colors.length])
                : null,
            confirmDelete: false
        };
        view = 'edit';
        index = 0;
        setMessage('');
        render();
    }

    function backToList(focusKey, text, error) {
        view = 'list';
        edit = null;
        setMessage(text, error);
        rows = listRows();
        const i = rows.findIndex((r) => r.key === focusKey);
        if (i >= 0) index = i;
        render();
    }

    function cancelEdit() {
        const key = edit.id ? `${edit.kind}:${edit.id}` : `${edit.kind}:add`;
        backToList(key, '');
    }

    function cycleColor(delta) {
        const colors = Services.colors;
        const i = colors.indexOf(edit.color);
        edit.color = colors[((i < 0 ? 0 : i) + delta + colors.length) % colors.length];
        render();
    }

    async function saveEdit() {
        let c = Services.config();
        let items = listOf(c, edit.kind);
        const name = edit.name.trim();
        let entry;
        if (edit.kind === 'jellyfin') {
            const url = Services.normalizeJellyfinUrl(edit.url);
            if (!url || !Services.hostOf(url)) {
                setMessage('Bitte die Adresse des Servers eingeben, z. B. http://192.168.178.20:8096', true);
                return;
            }
            if (items.some((s) => s.url === url && s.id !== edit.id)) {
                setMessage('Dieser Server ist schon eingetragen.', true);
                return;
            }
            setMessage(`Prüfe Verbindung zu ${url} …`);
            const info = await serverInfo(url);
            if (!edit) return;
            // Während der Prüfung kann sich die Konfiguration geändert haben (anderer Tab)
            c = Services.config();
            items = listOf(c, edit.kind);
            entry = { id: edit.id || Services.newId('jellyfin'), name: name || (info && info.ServerName) || 'Jellyfin', url };
            status[entry.id] = { ok: !!info, url };
        } else {
            const url = Services.normalizeSiteUrl(edit.url);
            if (!url || !Services.hostOf(url)) {
                setMessage('Bitte die Adresse der Webseite eingeben, z. B. https://www.example.com', true);
                return;
            }
            if (items.some((s) => s.url === url && s.id !== edit.id)) {
                setMessage('Diese Webseite ist schon eingetragen.', true);
                return;
            }
            entry = { id: edit.id || Services.newId('site'), name: name || Services.hostOf(url), url, color: edit.color };
        }
        const pos = items.findIndex((s) => s.id === entry.id);
        if (pos >= 0) items[pos] = entry;
        else items.push(entry);
        try {
            await Services.save(c);
        } catch (e) {
            setMessage(`Speichern fehlgeschlagen: ${e.message || e}`, true);
            return;
        }
        const unreachable = edit.kind === 'jellyfin' && !status[entry.id].ok;
        backToList(`${edit.kind}:${entry.id}`,
            unreachable
                ? `„${entry.name}“ gespeichert – der Server ist unter ${entry.url} aber gerade nicht erreichbar.`
                : `„${entry.name}“ gespeichert.`,
            unreachable);
    }

    async function moveEntry(delta) {
        const c = Services.config();
        const items = listOf(c, edit.kind);
        const pos = items.findIndex((s) => s.id === edit.id);
        const to = pos + delta;
        if (pos < 0 || to < 0 || to >= items.length) return;
        [items[pos], items[to]] = [items[to], items[pos]];
        await Services.save(c);
        // Bearbeitung bleibt offen, Fokus auf derselben Aktion (sofern noch vorhanden)
        const key = rows[index] && rows[index].key;
        rows = editRows();
        const i = rows.findIndex((r) => r.key === key);
        index = i >= 0 ? i : rows.findIndex((r) => r.key === 'save');
        render();
    }

    async function deleteEntry() {
        if (!edit.confirmDelete) {
            edit.confirmDelete = true;
            render();
            return;
        }
        const c = Services.config();
        const items = listOf(c, edit.kind);
        const pos = items.findIndex((s) => s.id === edit.id);
        const removed = items[pos];
        if (pos >= 0) items.splice(pos, 1);
        await Services.save(c);
        const next = items[pos] || items[pos - 1];
        backToList(next ? `${edit.kind}:${next.id}` : `${edit.kind}:add`, removed ? `„${removed.name}“ gelöscht.` : '');
    }

    async function toggleBuiltin(id) {
        const c = Services.config();
        c.hidden = c.hidden.includes(id) ? c.hidden.filter((h) => h !== id) : [...c.hidden, id];
        await Services.save(c);
        render();
    }

    // ---------- Darstellung ----------

    function focusable(i) {
        return !!rows[i] && !rows[i].section;
    }

    function clampIndex() {
        if (focusable(index)) return;
        for (let d = 1; d < rows.length; d++) {
            if (focusable(index + d)) { index += d; return; }
            if (focusable(index - d)) { index -= d; return; }
        }
        index = 0;
    }

    function inputFor(row) {
        return dom.rows.querySelector(`input[data-field="${row.input}"]`);
    }

    function render() {
        rows = view === 'list' ? listRows() : editRows();
        clampIndex();
        const kindName = edit && (edit.kind === 'jellyfin' ? 'Jellyfin-Server' : 'Webseite');
        dom.title.textContent = view === 'list' ? 'Einstellungen' : `${kindName} ${edit.id ? 'bearbeiten' : 'hinzufügen'}`;
        dom.rows.innerHTML = '';
        rows.forEach((r, i) => {
            if (r.section) {
                const h = document.createElement('div');
                h.className = 'jdset-section';
                h.textContent = r.section;
                dom.rows.appendChild(h);
                return;
            }
            const row = document.createElement('div');
            row.className = `jdset-row ${r.cls || ''}`;
            if (i === index) row.classList.add('jdset-focus');
            if (r.swatch) {
                const sw = document.createElement('span');
                sw.className = 'jdset-swatch';
                sw.style.background = r.swatch;
                row.appendChild(sw);
            }
            const main = document.createElement('div');
            main.className = 'jdset-main';
            const label = document.createElement('div');
            label.className = 'jdset-label';
            label.textContent = r.label;
            main.appendChild(label);
            if (r.input) {
                const input = document.createElement('input');
                input.type = 'text';
                input.dataset.field = r.input;
                input.value = edit[r.input];
                input.placeholder = r.placeholder || '';
                input.spellcheck = false;
                input.autocomplete = 'off';
                input.addEventListener('input', () => { if (edit) edit[r.input] = input.value; });
                // Maus/Tastatur: nur fokussieren, nicht neu zeichnen (sonst wäre das Feld weg)
                input.addEventListener('focus', () => setFocusIndex(i));
                main.appendChild(input);
            } else {
                const sub = document.createElement('div');
                sub.className = 'jdset-sub';
                sub.textContent = r.sub || '';
                main.appendChild(sub);
            }
            row.appendChild(main);
            if (r.value) {
                const value = document.createElement('span');
                value.className = `jdset-value ${r.valueClass || ''}`;
                value.textContent = r.value;
                row.appendChild(value);
            }
            row.addEventListener('click', (e) => {
                if (e.target.tagName === 'INPUT') return;
                index = i;
                activate();
            });
            dom.rows.appendChild(row);
        });
        dom.hints.innerHTML = view === 'list'
            ? '<span><b>A</b> Bearbeiten / Ein-Aus</span><span><b>X</b> Dienste-Menü</span>'
            : '<span><b>A</b> Eingeben / Auswählen</span><span><b>B</b> Abbrechen</span><span><b>Start</b> Tastatur: Fertig</span>';
        scrollToFocus();
    }

    function setFocusIndex(i) {
        index = i;
        dom.rows.querySelectorAll('.jdset-row').forEach((row) => row.classList.remove('jdset-focus'));
        const focusedRows = [...dom.rows.children];
        // Abschnittsüberschriften zählen in rows mit, im DOM ebenfalls – gleiche Reihenfolge
        if (focusedRows[i]) focusedRows[i].classList.add('jdset-focus');
    }

    function scrollToFocus() {
        const first = rows.findIndex((r) => !r.section);
        if (index <= first) {
            window.scrollTo({ top: 0 });
            return;
        }
        const el = dom.rows.children[index];
        if (el) el.scrollIntoView({ block: 'nearest' });
    }

    function move(delta) {
        let i = index + delta;
        while (i >= 0 && i < rows.length && !focusable(i)) i += delta;
        if (!focusable(i)) return;
        index = i;
        render();
    }

    function activate() {
        if (busy) return;
        const r = rows[index];
        if (!r || r.section) return;
        if (r.input) {
            const input = inputFor(r);
            // „Fertig“: weiter zur nächsten Zeile
            osk.open(input, () => {
                if (edit) edit[r.input] = input.value;
                move(1);
            });
            return;
        }
        if (!r.action) return;
        // Speichernde Aktionen nacheinander ausführen, sonst arbeitet ein schneller zweiter
        // Tastendruck noch auf dem alten Stand
        const result = r.action();
        if (result && typeof result.then === 'function') {
            busy = true;
            result.catch((e) => setMessage(`Fehler: ${e.message || e}`, true)).finally(() => { busy = false; });
        }
    }

    function back() {
        if (busy) return;
        if (view === 'edit') {
            if (edit.confirmDelete) {
                edit.confirmDelete = false;
                render();
            } else {
                cancelEdit();
            }
            return;
        }
        switcher.open();
    }

    // Wird von gamepad.js aufgerufen
    window.JellyfinDeckPage = {
        navigate(dir) {
            if (busy) return;
            const r = rows[index];
            if (dir === 'up') move(-1);
            else if (dir === 'down') move(1);
            else if (dir === 'left' && r && r.left) r.left();
            else if (dir === 'right' && r && r.right) r.right();
        },
        a: activate,
        b: back,
        y() {},
        view() {
            if (view === 'list') {
                index = 0;
                render();
            }
        }
    };

    // Tastatur (z. B. im Desktop-Modus zum Ausprobieren); in Textfeldern nur Enter/Escape
    document.addEventListener('keydown', (e) => {
        if (osk.isOpen() || switcher.isOpen()) return;
        const inInput = e.target && e.target.tagName === 'INPUT';
        const page = window.JellyfinDeckPage;
        const keys = inInput
            ? { Enter: () => { e.target.blur(); move(1); }, Escape: () => e.target.blur() }
            : {
                ArrowUp: () => page.navigate('up'), ArrowDown: () => page.navigate('down'),
                ArrowLeft: () => page.navigate('left'), ArrowRight: () => page.navigate('right'),
                Enter: activate, Escape: back, Backspace: back
            };
        if (keys[e.key]) {
            e.preventDefault();
            keys[e.key]();
        }
    });

    // Änderungen aus einem anderen Tab übernehmen
    Services.onChange(() => {
        if (view === 'list') render();
    });

    Services.ready.then(() => {
        render();
        checkServers();
    });
})();
