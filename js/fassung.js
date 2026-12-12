// Holt eine neue Fassung der App, sobald eine auf dem Server liegt.
//
// Die App ist eine einzige Seite: wer darin herumtippt, lädt nichts nach. Eine neue Fassung käme
// deshalb erst beim Neuladen von Hand an. Dieses Modul nimmt das ab.
//
// Woran eine neue Fassung zu erkennen ist: GitHub Pages gibt beim Hochladen allen Dateien eine
// neue Kennung (ETag), auch den unveränderten. Ein Blick auf die Startdatei genügt deshalb, und
// es muss keine Versionsnummer im Code gepflegt werden. Gefragt wird mit HEAD: das holt nur die
// Kopfzeilen, nicht die Datei, und läuft am Service Worker vorbei, der nur GET behandelt.
//
// Wann nachgesehen wird: wenn die App wieder sichtbar wird. Während der Nutzung wird nicht
// gefragt, das wäre nur Verkehr ohne Anlass.
//
// Wann neu geladen wird: nur, wenn nichts angefangen ist. Eine begonnene Eingabe wäre sonst
// verloren, und darum bietet die App auch bei wiederkehrender Verbindung einen Knopf an statt
// selbst neu zu laden (siehe js/app.js). Ist die App gerade gesperrt, wird gewartet, bis sie
// offen ist: ein Neuladen würde die laufende Abfrage von Face ID abbrechen.
//
// Eine Endlosschleife ist nicht möglich: nach dem Neuladen wird die Kennung vom Server wieder
// zur laufenden. Nimmt der Browser die Dateien doch aus seinem eigenen Zwischenspeicher, bleibt
// es deshalb bei diesem einen Neuladen.

import { istGesperrt } from './sperre.js';

// Dämpft mehrfaches Sichtbarwerden kurz hintereinander. Eine Abfrage kostet nur Kopfzeilen,
// deshalb braucht der Abstand nicht groß zu sein.
const ABSTAND_MS = 10_000;
const STARTDATEI = new URL('./', location.href).href;

let laufend = null;   // Kennung der Fassung, die gerade läuft
let gefunden = null;  // neue Kennung, gefunden aber noch nicht geladen
let zuletzt = 0;      // wann zuletzt gefragt wurde
let laeuft = false;   // eine Abfrage ist unterwegs

/**
 * Die Kennung der Fassung auf dem Server, oder null wenn sie sich nicht feststellen lässt
 * (keine Verbindung, oder ein Server der keine Kennung mitschickt).
 *
 * Das Kennzeichen W/ für „schwach“ fällt weg: GitHub Pages schickt dieselbe Kennung je nach
 * Komprimierung als W/"abc-1" oder als "abc-1". Ohne das wäre allein ein Wechsel der
 * Komprimierung schon eine neue Fassung, und die App lüde ohne Anlass neu.
 */
async function kennungVomServer() {
  try {
    const antwort = await fetch(STARTDATEI, { method: 'HEAD', cache: 'no-store' });
    if (!antwort.ok) return null;
    const kennung = antwort.headers.get('etag') ?? antwort.headers.get('last-modified');
    return kennung ? kennung.replace(/^W\//, '') : null;
  } catch {
    return null; // ohne Verbindung beim nächsten Mal wieder
  }
}

/**
 * true, wenn der Benutzer gerade etwas eingibt oder schon etwas eingetragen hat.
 * Der Browser führt zu jedem Feld den Ausgangswert mit (defaultValue, defaultChecked,
 * defaultSelected). Weicht der jetzige davon ab, hat jemand etwas geändert.
 */
export function etwasAngefangen() {
  if (document.activeElement?.matches?.('input, select, textarea')) return true;

  for (const feld of document.querySelectorAll('input, textarea')) {
    const geaendert = feld.type === 'checkbox' || feld.type === 'radio'
      ? feld.checked !== feld.defaultChecked
      : feld.value !== feld.defaultValue;
    if (geaendert) return true;
  }
  for (const option of document.querySelectorAll('select option')) {
    if (option.selected !== option.defaultSelected) return true;
  }
  return false;
}

/** Lädt die neue Fassung, wenn der Moment dafür passt. Sonst beim nächsten Anlass noch einmal. */
function ladenWennEsPasst() {
  if (!gefunden || istGesperrt() || etwasAngefangen()) return;
  location.reload();
}

async function nachsehen() {
  if (laeuft || Date.now() - zuletzt < ABSTAND_MS) return;
  laeuft = true;
  try {
    const kennung = await kennungVomServer();
    if (kennung) {
      zuletzt = Date.now();
      // Beim ersten Mal ist das die Fassung, die gerade geladen wurde
      if (!laufend) laufend = kennung;
      else if (kennung !== laufend) gefunden = kennung;
    }
  } finally {
    laeuft = false;
  }
  ladenWennEsPasst();
}

/** Einmal beim Start aufrufen */
export function fassungVerfolgen() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') nachsehen();
  });
  // Fällt die Sperre, kann eine vorgemerkte Fassung geladen werden
  new MutationObserver(() => { if (!istGesperrt()) ladenWennEsPasst(); })
    .observe(document.body, { attributeFilter: ['class'] });

  // Die laufende Kennung erst holen, wenn die Seite steht: der Start soll nicht darauf warten
  if (document.readyState === 'complete') nachsehen();
  else window.addEventListener('load', nachsehen, { once: true });
}
