// Verständliche deutsche Fehlermeldungen für Fehler aus Eingaben und aus der Datenbank.
import { Eingabefehler } from './eingabe.js';

/** true, wenn der Fehler an der Verbindung liegt (Chrome, Firefox und Safari melden das unterschiedlich) */
export function istNetzfehler(fehler) {
  if (fehler instanceof Eingabefehler) return false;
  const text = `${fehler?.message ?? ''} ${fehler?.details ?? ''}`;
  return /Failed to fetch|NetworkError|Load failed|network/i.test(text) || !navigator.onLine;
}

/**
 * Weiß das Gerät, dass es keine Verbindung hat (zum Beispiel im Flugmodus), sofort mit einem Verbindungsfehler abbrechen.
 * Sonst wartet eine Anfrage mit abgelaufener Anmeldung bis zu etwa 30 Sekunden, bis Supabase aufgibt.
 */
export function pruefeVerbindung() {
  if (!navigator.onLine) throw new Error('NetworkError: das Gerät ist offline');
}

/**
 * Meldung für einen Verbindungsfehler. Weiß das Gerät selbst, dass es offline ist, liegt es an der
 * Internetverbindung. Ist das Gerät online und die Anfrage scheitert trotzdem, liegt es am Server
 * (zum Beispiel ein pausiertes Projekt). Dann nicht zum Prüfen der Internetverbindung auffordern.
 */
export function verbindungstext() {
  return navigator.onLine
    ? 'Der Server antwortet gerade nicht. Bitte es später noch einmal versuchen.'
    : 'Keine Verbindung. Bitte die Internetverbindung prüfen.';
}

export function fehlertext(fehler) {
  if (fehler instanceof Eingabefehler) return fehler.message;

  const text = `${fehler?.message ?? ''} ${fehler?.details ?? ''}`;

  if (istNetzfehler(fehler)) return verbindungstext();
  if (fehler?.code === '23514') {
    // Prüfregel in der Datenbank verletzt
    if (text.includes('mietpositionen_anteil_nicht_hoeher')) {
      return 'Dein Anteil kann nicht höher sein als der Gesamtbetrag.';
    }
    return 'Ein Wert ist nicht zulässig. Bitte die Eingaben prüfen.';
  }
  if (fehler?.code === '23505') {
    if (text.includes('programme_name_eindeutig')) return 'Ein Programm mit diesem Namen gibt es schon.';
    return 'Diesen Eintrag gibt es schon.';
  }
  if (fehler?.code === 'PGRST301' || fehler?.code === 'PGRST303' || /JWT/i.test(text)) {
    return 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.';
  }
  return 'Das hat nicht geklappt. Bitte erneut versuchen.';
}
