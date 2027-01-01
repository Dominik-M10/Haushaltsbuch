// Daten für den Meilenstand: Programme, Zwischenstände und Meilenziele.
import { db } from '../supabase.js';
import { datum, zahl } from '../format.js';
import { einheit, verlauf, aktuellerStand } from './programme.js';
import { abfrage, speichereZeile, loescheZeile } from './tabellen.js';
import { mitZwischenspeicher, ausSpeicher } from '../zwischenspeicher.js';
import { csvText, textZelle, zahlZelle } from '../export.js';

export { einheit };

export async function ladeMeilenDaten() {
  const [programme, staende, ziele] = await mitZwischenspeicher('meilen', () => Promise.all([
    abfrage(db.from('programme').select('*').order('name')),
    abfrage(db.from('meilenstaende').select('*').order('datum').order('erstellt_am')),
    abfrage(db.from('meilenziele').select('*').order('erstellt_am')),
  ]));
  return { programme, staende, ziele };
}

/** Die Meilendaten vom letzten Mal, ohne zu warten. null, wenn auf diesem Gerät noch nichts geladen wurde. */
export function meilenDatenAusSpeicher() {
  const roh = ausSpeicher('meilen');
  if (!roh) return null;
  const [programme, staende, ziele] = roh;
  return { programme, staende, ziele };
}

export const speichereProgramm = (werte, id) => speichereZeile('programme', werte, id);
export const loescheProgramm = (id) => loescheZeile('programme', id);
export const speichereStand = (werte, id) => speichereZeile('meilenstaende', werte, id);
export const loescheStand = (id) => loescheZeile('meilenstaende', id);
export const loescheZiel = (id) => loescheZeile('meilenziele', id);

/** Legt ein Ziel an (ohne id) oder ändert es. Ein Programm kann mehrere Ziele haben. */
export const speichereZiel = (werte, id) => speichereZeile('meilenziele', werte, id);

/** Der zuletzt angelegte oder geänderte Zwischenstand, mit Programmname */
export async function ladeLetztenStand() {
  const { data, error } = await db
    .from('meilenstaende')
    .select('datum, stand, geaendert_am, programme(name, typ)')
    .order('geaendert_am', { ascending: false })
    .order('datum', { ascending: false }) // bei gleicher Änderungszeit der jüngere Stand
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Kurzinfo für die Kachel auf der Startseite: die aktuellen Stände und der zuletzt geänderte Eintrag.
 * Meilen und Punkte werden getrennt gezählt. Eine gemeinsame Summe wäre eine Zahl ohne Bedeutung:
 * Airlines zählen in Meilen, Hotels und Bonusprogramme in Punkten.
 */
function kurzinfoAusStaenden([staende, letzter]) {
  if (!letzter) return { text: 'Noch kein Stand erfasst' };

  // Aktueller Stand je Programm ist der Eintrag mit dem jüngsten Datum
  const programmIds = [...new Set(staende.map((s) => s.programm_id))];
  const aktuelle = programmIds.map((id) => aktuellerStand(staende, id));
  const summeNach = (art) => aktuelle
    .filter((s) => einheit(s.programme?.typ) === art)
    .reduce((summe, s) => summe + s.stand, 0);

  // Daten aus einem älteren Zwischenspeicher kennen den Typ noch nicht. Dann lieber die
  // gemeinsame Summe zeigen als Beträge in den falschen Topf zu werfen.
  const typFehlt = aktuelle.some((s) => !s.programme?.typ);
  if (typFehlt) {
    return {
      beschriftung: 'Meilen und Punkte insgesamt',
      wert: zahl(aktuelle.reduce((summe, s) => summe + s.stand, 0)),
      zusatz: letzterText(letzter),
    };
  }

  const meilen = summeNach('Meilen');
  const punkte = summeNach('Punkte');
  // Geschütztes Leerzeichen zwischen Zahl und Einheit: am Handy soll die Kachel höchstens
  // am Trennpunkt umbrechen, nie zwischen "43.000" und "Punkte".
  const teile = [];
  if (meilen) teile.push(`${zahl(meilen)}\u00a0Meilen`);
  if (punkte) teile.push(`${zahl(punkte)}\u00a0Punkte`);
  return {
    beschriftung: 'Insgesamt erfasst',
    wert: teile.join(' · ') || zahl(0),
    zusatz: letzterText(letzter),
  };
}

function letzterText(letzter) {
  return `Zuletzt geändert: ${letzter.programme.name}, ${zahl(letzter.stand)} ${einheit(letzter.programme.typ)} vom ${datum(letzter.datum)}`;
}

export async function kurzinfoMeilen() {
  return kurzinfoAusStaenden(await mitZwischenspeicher('meilen-kurzinfo', () => Promise.all([
    // programme(typ) ist nötig, um Meilen und Punkte getrennt zu zählen
    abfrage(db.from('meilenstaende').select('programm_id, datum, stand, erstellt_am, programme(typ)')),
    ladeLetztenStand(),
  ])));
}

/** Dieselbe Kurzinfo aus dem Stand vom letzten Mal, ohne zu warten. null, wenn es keinen gibt. */
export function kurzinfoMeilenAusSpeicher() {
  const roh = ausSpeicher('meilen-kurzinfo');
  return roh ? kurzinfoAusStaenden(roh) : null;
}

/** CSV mit allen Zwischenständen, nach Programm und Datum sortiert (für den Export) */
export function meilenCsv({ programme, staende }) {
  if (!staende.length) return { leer: 'Noch keine Zwischenstände zum Exportieren.' };
  const zeilen = [];
  for (const p of [...programme].sort((a, b) => a.name.localeCompare(b.name, 'de'))) {
    for (const s of verlauf(staende, p.id)) {
      zeilen.push([
        textZelle(p.name), p.typ, datum(s.datum), zahlZelle(s.stand), einheit(p.typ),
        s.differenz == null ? '' : zahlZelle(s.differenz), textZelle(s.notiz),
      ]);
    }
  }
  return {
    text: csvText(['Programm', 'Typ', 'Datum', 'Stand', 'Einheit', 'Differenz zum vorherigen', 'Notiz'], zeilen),
  };
}
