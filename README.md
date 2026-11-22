# Jellyfin Deck

Jellyfin als „Fernseher-App“ auf dem Steam Deck: startet aus dem Gaming-Modus direkt im Vollbild
und lässt sich komplett mit dem Controller bedienen.

Das Programm nutzt den eingebauten **TV-Modus** von Jellyfin (der auch auf Smart-TVs läuft) und
startet ihn in einem eigenen Chromium-Profil im Kiosk-Modus. Eine kleine Browser-Erweiterung
übersetzt die Controller-Eingaben in Fernbedienungs-Befehle und bringt eine eigene
Bildschirmtastatur mit.

Nach dem Start erscheint zuerst das **Dienste-Menü**; über die Taste **X** kommst du jederzeit
dorthin zurück. Damit wechselst du zu ARD Mediathek, ZDF Mediathek,
YouTube, ARTE, RTL+, Netflix, Joyn und Plex – und zu allem, was du unter **⚙ Einstellungen**
selbst einträgst (weitere Jellyfin-Server, beliebige Webseiten). Jeder Dienst läuft in einem eigenen Tab; beim Zurückwechseln
bist du wieder an derselben Stelle (die Wiedergabe wird beim Wechseln pausiert). Für YouTube werden
**uBlock Origin Lite** (Werbeblocker), **SponsorBlock** (überspringt Sponsoren-Abschnitte) und
**enhanced-h264ify** (lässt YouTube H.264 statt VP9/AV1 liefern, siehe *Probleme*) mitinstalliert.

## Installation

1. Steam Deck in den **Desktop-Modus** schalten.
2. Konsole öffnen und ausführen (Adresse durch deinen Jellyfin-Server ersetzen, ohne `/web`):

   ```bash
   git clone https://github.com/michael-hatz/steamdeck-jellyfin.git
   cd steamdeck-jellyfin
   ./install.sh http://192.168.178.20:8096
   ```

   Ohne eigenen Jellyfin-Server: `./install.sh none` – dann fehlt Jellyfin im Menü, die
   Streaming-Dienste funktionieren wie gewohnt. Server (auch mehrere) und weitere Webseiten
   lassen sich später jederzeit im Programm unter **X → ⚙ Einstellungen** eintragen.

3. Wenn Steam läuft, wird „Jellyfin“ automatisch als Nicht-Steam-Spiel eingetragen. Sonst:
   Steam → *Spiele* → *Ein Nicht-Steam-Spiel zu meiner Bibliothek hinzufügen* → „Jellyfin“.
4. Zurück in den Gaming-Modus und „Jellyfin“ aus der Bibliothek starten.

Der Steam-Eintrag bekommt eigene Bilder (Cover, Banner, Hintergrund und Logo). Sie erscheinen nach
einem Neustart von Steam; fehlte der Eintrag bei der Installation noch, werden sie beim ersten Start
von Jellyfin gesetzt. Selbst gewählte Bilder werden nicht überschrieben.

Beim ersten Start meldest du dich einmal an. Die Anmeldung bleibt gespeichert – das gilt auch
für die Streaming-Dienste (Netflix, RTL+, Joyn …), dort einmal über die Webseite anmelden.

### Automatische Updates

Chromium, uBlock Origin Lite, SponsorBlock und enhanced-h264ify werden **täglich automatisch** aktualisiert
(systemd-Timer, läuft auch im Gaming-Modus). Ein neues Chromium gilt ab dem nächsten Start von
Jellyfin; läuft Jellyfin gerade, werden die Erweiterungen beim nächsten Durchlauf getauscht.

```bash
journalctl --user -u jellyfin-deck-update          # Protokoll ansehen
systemctl --user start jellyfin-deck-update         # sofort aktualisieren
```

Wurde Chromium systemweit über Discover installiert, kann das Update ohne Rechte fehlschlagen –
dann im Desktop-Modus über Discover aktualisieren.

### Jellyfin Deck selbst aktualisieren

```bash
cd steamdeck-jellyfin
git pull
./install.sh
```

Die gespeicherte Server-Adresse wird übernommen. Dabei werden auch die Erweiterungen auf den neuesten Stand gebracht. Der
Steam-Eintrag bleibt, wie er ist (samt Controller-Einstellung).

## Steuerung

**Überall:**

| Taste                 | Funktion                                       |
|-----------------------|------------------------------------------------|
| X                     | Dienste-Menü (Jellyfin, ARD, ZDF, YouTube, ARTE, RTL+, Netflix, Joyn, Plex, eigene Seiten, ⚙ Einstellungen) |
| Start (≡)             | Wiedergabe: Play/Pause                         |
| LB / RB               | Wiedergabe: 10 s zurück / 30 s vor             |
| View + Start halten   | Beenden (1,5 s gedrückt halten)                |

**In Jellyfin:**

| Taste                 | Funktion                                       |
|-----------------------|------------------------------------------------|
| D-Pad / linker Stick  | Navigieren (gedrückt halten zum Scrollen)      |
| A                     | Auswählen; in Textfeldern öffnet sich die Tastatur |
| B                     | Zurück                                         |
| Y                     | Suche                                          |
| View (⧉)              | Startseite                                     |

**Auf den anderen Seiten** (Mediatheken, YouTube, Netflix …):

| Taste                 | Funktion                                       |
|-----------------------|------------------------------------------------|
| D-Pad / linker Stick  | Zum nächsten Element springen (blauer Rahmen); im Video-Vollbild 10 s zurück/vor |
| A                     | Anklicken; in Textfeldern öffnet sich die Tastatur |
| B                     | Vollbild verlassen / Zurück                    |
| Y                     | Im Video: Vollbild an/aus; sonst Suche         |
| View (⧉)              | Startseite des Dienstes                        |
| Rechter Stick         | Mauszeiger – A klickt dann an der Zeigerposition (für alles, was das D-Pad nicht erreicht) |

Die Webseiten sind nicht für Controller gebaut. Das D-Pad springt zum nächstgelegenen
anklickbaren Element; klappt das irgendwo nicht (z. B. bei manchen Cookie-Bannern oder
Karussells), hilft der Mauszeiger auf dem rechten Stick.

**Bildschirmtastatur** (öffnet sich mit A in einem Textfeld, z. B. Suche oder Login):

| Taste      | Funktion                     |
|------------|------------------------------|
| D-Pad      | Taste wählen                 |
| A          | Tippen                       |
| X          | Löschen                      |
| Y          | Leerzeichen                  |
| LB         | Umschalt (Großbuchstaben/Sonderzeichen) |
| Start      | Fertig (auf Webseiten wird die Eingabe abgeschickt, z. B. die Suche) |
| B          | Schließen                    |

Alternativ funktioniert auch die Steam-Tastatur (Xbox-Taste + X).

## Einstellungen

### Im Programm (X → ⚙ Einstellungen)

- **Jellyfin-Server:** beliebig viele – den eigenen und z. B. die von Freunden oder Familie.
  Jeder Server bekommt eine eigene Kachel im Dienste-Menü. Beim Speichern wird die Verbindung
  geprüft; bleibt der Name leer, wird der Name des Servers übernommen.
- **Weitere Webseiten:** beliebige Seiten (weitere Streaming-Dienste, Mediatheken …) mit Name,
  Adresse und Kachelfarbe. Sie werden wie die eingebauten Dienste behandelt: eigener Tab,
  Controller-Navigation, Bildschirmtastatur.
- **Eingebaute Dienste:** einzeln aus dem Menü ausblenden (und wieder einblenden).

Einträge lassen sich bearbeiten, im Menü nach vorne/hinten schieben und löschen. Texte gibst du
mit der Bildschirmtastatur ein (A im Feld, *Start* = Fertig und weiter zum nächsten Feld).

Die Einstellungen liegen im Chromium-Profil der App. Die Adresse aus `./install.sh <Adresse>`
wird als Server „Jellyfin“ übernommen – und erneut, sobald du dort eine andere Adresse angibst
(`./install.sh none` entfernt ihn). Sonst gilt, was im Programm eingestellt ist.

### Datei

`~/.config/jellyfin-deck/config`:

```bash
JELLYFIN_URL="http://192.168.178.20:8096"   # eigener Server; leer: ohne Jellyfin
SCALE="1"      # z. B. 1.25 oder 1.5, wenn die Oberfläche am TV zu klein ist
```

## Fehlerbehebung

- **Controller reagiert nicht oder bewegt die Maus:** In Steam bei „Jellyfin“ auf das
  Controller-Symbol → Layout **„Gamepad“** wählen (nicht „Webbrowser“ oder „Maus“).
- **Nur ein später verbundener Controller funktioniert:** Der Launcher gibt Chromium dafür
  `/run/udev` frei. Bei älteren Installationen `./install.sh` erneut ausführen.
- **Oberfläche ist nicht im TV-Modus:** Wird beim Start automatisch gesetzt. Notfalls in Jellyfin
  unter *Einstellungen → Anzeige → Anzeigemodus* „TV“ wählen.
- **Video ruckelt:** Jellyfin transkodiert dann wahrscheinlich. In der Wiedergabe unter
  *Einstellungen → Qualität* eine niedrigere Bitrate wählen oder den Server prüfen.
- **Netflix, RTL+ oder Joyn zeigen einen Abspielfehler (DRM):** Diese Dienste brauchen das
  Kopierschutz-Modul *Widevine*. Chromium lädt es normalerweise selbst nach – nach dem ersten
  Start ein paar Minuten warten und neu starten. Netflix spielt in Linux-Browsern höchstens in 720p.
- **YouTube zeigt doch Werbung / SponsorBlock fehlt:** `systemctl --user start jellyfin-deck-update`
  ausführen (oder `./install.sh` erneut); dabei werden uBlock Origin Lite und SponsorBlock in der
  neuesten Version geladen. (Das klassische
  uBlock Origin läuft im aktuellen Chromium nicht mehr, daher die Lite-Version.)
- **Bildfehler auf YouTube (Blöcke, grüne Flächen, Schlieren):** Das ist ein Fehler der
  Hardware-Dekodierung von VP9/AV1, nicht im Video. enhanced-h264ify verhindert ihn, indem YouTube
  H.264 liefert (höchstens 1080p – für den Deck-Bildschirm reicht das). Fehlt die Erweiterung, wie
  oben beschrieben das Update anstoßen.
- **Neue Server-Adresse:** Im Programm unter *X → ⚙ Einstellungen* den Server auswählen und die
  Adresse ändern (oder `./install.sh <neue-adresse>` erneut ausführen). Ist Jellyfin nicht erreichbar, steht im Dienste-Menü
  „nicht erreichbar“ auf der Kachel; die anderen Dienste lassen sich trotzdem nutzen.
- **Ein Dienst lädt nicht:** Statt der Fehlerseite des Browsers erscheint wieder das
  Dienste-Menü mit dem Grund (z. B. kein WLAN nach dem Standby) – einfach erneut auswählen.

## Deinstallation

```bash
./uninstall.sh
```

Danach den Eintrag „Jellyfin“ in Steam entfernen.

## Dateien

| Datei                    | Zweck                                              |
|--------------------------|----------------------------------------------------|
| `install.sh`             | Installiert Chromium (Flatpak), uBlock Origin Lite, SponsorBlock, enhanced-h264ify, Launcher, Steam-Eintrag |
| `jellyfin-deck.sh`       | Launcher: startet Chromium im Kiosk-Modus mit dem Dienste-Menü |
| `update.sh`              | Aktualisiert Chromium und die Erweiterungen         |
| `steam/*`                | Bilder für die Steam-Bibliothek (PNG, Quellen als SVG) und `set-artwork.py`, das sie einträgt |
| `systemd/*`              | Timer, der `update.sh` täglich ausführt             |
| `extension/services.js`  | Liste der Dienste im Dienste-Menü                   |
| `extension/config.js`    | Jellyfin-Adresse (schreibt der Launcher bei jedem Start) |
| `extension/prelude.js`   | Erzwingt den TV-Modus von Jellyfin                  |
| `extension/gamepad.js`   | Controller-Eingaben → Jellyfin bzw. Webseiten       |
| `extension/spatnav.js`   | D-Pad-Navigation auf normalen Webseiten             |
| `extension/switcher.js`  | Dienste-Menü (X)                                    |
| `extension/start.html/.js` | Startseite: Dienste-Menü direkt nach dem Start    |
| `extension/osk.js/.css`  | Bildschirmtastatur                                  |
| `extension/deck.css`     | Dienste-Menü, Fokus-Rahmen, Mauszeiger              |
| `extension/background.js`| Tab-Wechsel, echte Klicks/Vollbild, Beenden         |
