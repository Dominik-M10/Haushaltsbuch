# Prüfungen

Automatische Prüfungen für die App, mit Playwright in einem echten Chromium.

## Starten

```bash
node tests/pruefungen.js
```

Es braucht kein Benutzerkonto, kein Passwort und keine Internetverbindung:

- `tests/hilfe.js` startet einen kleinen Webserver, der die Dateien des Projekts ausliefert.
- Alle Anfragen an Supabase fängt Playwright ab und beantwortet sie aus `tests/daten.js`.
  Die Anmeldung klappt deshalb mit einem beliebigen Passwort.
- `zustand.serverAntwortet = false` lässt den Server ausfallen, wie bei einem pausierten Projekt.

## Was geprüft wird

| Abschnitt | Prüft |
|---|---|
| Fehlermeldungen | Offline rät die App zur Internetverbindung, bei stummem Server nennt sie den Server |
| Hinweis oben | Die App behauptet nicht, die Verbindung sei da, und sagt nach einem vergeblichen Versuch, woran es liegt |
| Pfeil an den Zeilen | Jede Zeile, die weiterführt, zeigt das auch sichtbar |
| Programmseite einer Quelle | Ein Programm, das selbst eine Quelle ist, zeigt statt dreimal „nein“ einen Satz. Payback ist von Amex erreichbar und behält seine Tabelle |
| Umrechner | Je Kategorie steht das höchste Ergebnis oben, die Zahlen stimmen |
| Fixkosten ohne „monatlich“ | Der Zeitraum steht am Kartenkopf, nur der jährliche Posten trägt einen Zusatz |
| Desktop-Layout | Neben einer kurzen Liste folgt gleich die nächste, statt einer großen Lücke |
| Stand erfassen steht oben | Der Knopf steht über der Ständeliste, nicht erst darunter |
| Startseite trennt Meilen und Punkte | Die Kachel addiert beide nicht zu einer Zahl |
| Programmtabelle ohne „nein“ | Felder ohne Weg sind leer, „nein“ bleibt für Screenreader; „direkt“ entfällt, „indirekt“ bleibt |
| Programmtabelle am Handy | Kein Name braucht mehr als zwei Zeilen, kein Verhältnis bricht um |

## Ausgabe

Jede Prüfung meldet `OK` oder `FEHLER`, am Ende steht die Zahl der Fehler. Der Rückgabewert ist 0,
wenn alles in Ordnung ist, sonst 1. Stürzt ein Abschnitt ab, zählt das als Fehler, und die übrigen
Abschnitte laufen trotzdem weiter.

## Eine Prüfung ergänzen

In `tests/pruefungen.js` einen neuen `abschnitt(...)` anlegen. Darin einen eigenen Browserkontext mit
`serviceWorkers: 'block'` öffnen, sonst liefert der Service Worker Dateien aus seinem Speicher.

Nach einem Seitenwechsel ist die alte Seite kurz noch im Dokument. Deshalb erst auf etwas warten, das
nur zur neuen Seite gehört (zum Beispiel `h1:text-is("Payback")`), und nicht nur auf einen Selektor,
den beide Seiten haben.

## Gegenprobe

Eine Prüfung, die auch ohne die Änderung grün bleibt, prüft nichts. Deshalb die Änderung einmal
zurückdrehen und sehen, ob genau die erwarteten Prüfungen rot werden:

```bash
git stash push -- js css
```

```bash
node tests/pruefungen.js
```

```bash
git stash pop
```
