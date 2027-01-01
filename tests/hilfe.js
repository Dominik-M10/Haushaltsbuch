// Gemeinsames Gerüst für die Prüfungen: ein kleiner Webserver für die Dateien der App und
// nachgebildete Antworten von Supabase. Dadurch braucht keine Prüfung ein echtes Konto,
// ein Passwort oder eine Internetverbindung.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { TABELLEN, SITZUNG } = require('./daten.js');

const WURZEL = path.resolve(__dirname, '..');

const TYPEN = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

/** Liefert die Dateien der App aus, wie ein einfacher Webserver. Gibt { adresse, schliessen } zurück. */
async function starteServer() {
  const server = http.createServer((anfrage, antwort) => {
    const pfad = decodeURIComponent(anfrage.url.split('?')[0]);
    const datei = path.join(WURZEL, pfad === '/' ? 'index.html' : pfad);
    // Nichts außerhalb des Projektordners ausliefern
    if (!datei.startsWith(WURZEL)) {
      antwort.writeHead(403).end();
      return;
    }
    fs.readFile(datei, (fehler, inhalt) => {
      if (fehler) {
        antwort.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('nicht gefunden');
        return;
      }
      antwort.writeHead(200, { 'content-type': TYPEN[path.extname(datei)] ?? 'application/octet-stream' }).end(inhalt);
    });
  });
  await new Promise((fertig) => server.listen(0, '127.0.0.1', fertig));
  return {
    adresse: `http://127.0.0.1:${server.address().port}/`,
    schliessen: () => new Promise((fertig) => server.close(fertig)),
  };
}

/**
 * Fängt alle Anfragen an Supabase ab und antwortet selbst.
 * zustand.serverAntwortet = false lässt den Server ausfallen (Antwort 503), wie ein pausiertes Projekt.
 * zustand.tabellen kann einzelne Tabellen überschreiben.
 */
async function supabaseNachbilden(page, zustand = {}) {
  const lage = { serverAntwortet: true, tabellen: {}, ...zustand };

  await page.route('**/auth/v1/**', async (route) => {
    if (!lage.serverAntwortet) {
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"Project paused"}' });
      return;
    }
    const url = route.request().url();
    if (url.includes('/token')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SITZUNG) });
      return;
    }
    if (url.includes('/user')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SITZUNG.user) });
      return;
    }
    if (url.includes('/logout')) {
      await route.fulfill({ status: 204, body: '' });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });

  await page.route('**/rest/v1/**', async (route) => {
    if (!lage.serverAntwortet) {
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"Project paused"}' });
      return;
    }
    const url = new URL(route.request().url());
    const tabelle = url.pathname.replace('/rest/v1/', '');
    let zeilen = [...(lage.tabellen[tabelle] ?? TABELLEN[tabelle] ?? [])];

    // Verknüpfte Abfrage wie select=stand,programme(typ): das Programm zur programm_id anhängen
    const verknuepft = (url.searchParams.get('select') ?? '').match(/programme\(([^)]*)\)/);
    if (verknuepft) {
      const felder = verknuepft[1].split(',').map((f) => f.trim()).filter(Boolean);
      const programme = lage.tabellen.programme ?? TABELLEN.programme;
      zeilen = zeilen.map((zeile) => {
        const p = programme.find((x) => x.id === zeile.programm_id);
        return { ...zeile, programme: p ? Object.fromEntries(felder.map((f) => [f, p[f]])) : null };
      });
    }

    // order=spalte.asc, mehrere möglich. Von hinten nach vorn sortieren ergibt die Reihenfolge,
    // die PostgREST liefert, weil sort in JavaScript stabil ist.
    const sortierungen = url.searchParams.getAll('order').flatMap((o) => o.split(','));
    for (const eintrag of [...sortierungen].reverse()) {
      const [spalte, richtung = 'asc'] = eintrag.split('.');
      const vorzeichen = richtung.startsWith('desc') ? -1 : 1;
      zeilen.sort((a, b) => String(a[spalte] ?? '').localeCompare(String(b[spalte] ?? '')) * vorzeichen);
    }

    const grenze = Number(url.searchParams.get('limit'));
    if (grenze) zeilen = zeilen.slice(0, grenze);

    // single() und maybeSingle() erwarten ein Objekt statt einer Liste
    const einzeln = (route.request().headers().accept ?? '').includes('vnd.pgrst.object');
    const koerper = einzeln ? (zeilen[0] ?? null) : zeilen;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(koerper) });
  });

  return lage;
}

/** Meldet sich an. Das Passwort ist beliebig, die Antwort kommt aus supabaseNachbilden. */
async function anmelden(page) {
  await page.fill('#login-mail', 'pruefung@beispiel.invalid');
  await page.fill('#login-passwort', 'beliebig');
  await page.click('button[type=submit]');
  await page.waitForSelector('.kachel');
}

/** Zähler für Prüfungen. Am Ende sagt bericht(), ob alles in Ordnung war. */
function pruefer() {
  let fehler = 0;
  let gesamt = 0;
  const ok = (bedingung, text) => {
    gesamt++;
    if (!bedingung) fehler++;
    console.log(`${bedingung ? 'OK    ' : 'FEHLER'}  ${text}`);
  };
  const bericht = () => {
    console.log(`--- ${gesamt} Prüfungen, ${fehler} Fehler ---`);
    return fehler === 0;
  };
  /**
   * Führt einen Abschnitt aus und fängt einen Absturz ab. Sonst verdeckt der erste Fehler
   * alle Prüfungen danach, und der Bericht sähe kürzer und besser aus, als er ist.
   */
  const abschnitt = async (name, lauf) => {
    try {
      await lauf();
    } catch (absturz) {
      gesamt++;
      fehler++;
      console.log(`FEHLER  ${name} ist abgestürzt: ${absturz.message.split('\n')[0]}`);
    }
  };
  return { ok, abschnitt, bericht };
}

module.exports = { starteServer, supabaseNachbilden, anmelden, pruefer };
