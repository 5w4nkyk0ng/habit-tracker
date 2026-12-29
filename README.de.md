# Habit Tracker

Behalte bei, was dir guttut, und lass weg, was du loswerden willst. Läuft im Browser, braucht kein Konto, und nichts von deinen Einträgen verlässt dein Gerät.

[English version](README.md)

![Tagesansicht mit Kategorien, positiven Habits in Grün und schlechten in Rot](docs/today.png)

## Was die App kann

- **Eigene Kategorien und Habits.** Anlegen, umbenennen, sortieren und löschen. Löschen lässt sich ein paar Sekunden lang rückgängig machen.
- **Positive und schlechte Habits.** Positive sind grün: abhaken, wenn du sie gemacht hast. Schlechte sind rot: abhaken, wenn du sie weggelassen hast.
- **Tagesfortschritt.** `3/9 Habits geschafft`, mit einem Balken, der sich beim Abhaken füllt.
- **Faire Zählung.** Heute bleibt offen, bis der Tag vorbei ist. Erst dann zählt ein fehlendes Häkchen als nicht geschafft oder als Rückfall. Vergangene Tage kannst du nachtragen.
- **Feste Tage oder Wochenziel.** Täglich, nur an ausgewählten Wochentagen oder x-mal pro Woche an beliebigen Tagen. Ein Wochenziel gilt erst als verpasst, wenn die Woche vorbei ist. Spätere Änderungen schreiben deinen Verlauf nicht um.
- **Statistik.** Erfolgsquote pro Woche, Monat und Jahr, positive und schlechte Habits getrennt, Kalender, aktuelle und längste Serie pro Habit.
- **ADHS Mode.** Optional in den Einstellungen. Warme Farben, 10 XP pro Häkchen, die zu deinem Level fliegen, eine XP-Leiste im Pixel-Look, eine Level-Up-Explosion mit Feuerwerk und Level, die jedes Mal etwas mehr brauchen.
- **Anpassbar.** Deutsch und Englisch, hell und dunkel, Wochenbeginn Montag oder Sonntag.
- **Installierbar und offline.** Auf dem Startbildschirm abgelegt, läuft die App auch ohne Verbindung.

## Deine Daten

Alles liegt im lokalen Speicher deines Browsers. Geräte werden nicht synchronisiert. Unter **Einstellungen → Exportieren** machst du ein Backup, mit **Importieren** ziehst du auf ein anderes Gerät um.

Wer die Browserdaten löscht, löscht auch seine Habits. Safari kann außerdem Daten von Websites entfernen, die du länger nicht geöffnet hast. Leg die App dort auf den Startbildschirm und exportiere ab und zu ein Backup.

## Starten

Es gibt keinen Build-Schritt und nichts zu installieren.

```bash
python3 -m http.server 8080
```

Danach <http://localhost:8080> öffnen. Ein Doppelklick auf `index.html` funktioniert nicht, weil Browser JavaScript-Module über `file://` blockieren.

### Eigene Kopie mit GitHub Pages veröffentlichen

1. Dieses Repository forken oder in ein eigenes pushen.
2. **Settings → Pages** öffnen, **Deploy from a branch** wählen, dann `main` und `/ (root)`.
3. Kurz darauf läuft die App unter `https://<dein-name>.github.io/<repository>/`.

Wo du Texte, Farben und Logik änderst, steht in der [englischen README](README.md#change-it).

## Lizenz

[MIT](LICENSE). Enthaltene Arbeiten anderer behalten ihre eigene Lizenz, siehe [englische README](README.md#license).
