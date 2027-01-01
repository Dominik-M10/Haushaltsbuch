// Prüfungen für die Punkte aus dem Designbericht vom 1. Januar 2027:
//   1. Fehlermeldungen unterscheiden zwischen fehlender Internetverbindung und stummem Server
//   2. Listenzeilen zeigen sichtbar, dass sie weiterführen
//   3. Ein Programm, das selbst eine Quelle ist, zeigt keine drei Zeilen "nein"
//   4. Der Umrechner sortiert die Ziele je Kategorie nach Ergebnis
//   5. "monatlich" steht am Kopf der Karte statt in jeder Zeile
//   6. Am Desktop bleibt neben einer langen Liste keine große Lücke
//   7. "Stand erfassen" steht über der Ständeliste
//   8. Die Startseite addiert Meilen und Punkte nicht zu einer Zahl
//   9. Die Programmtabelle zeigt leere Felder statt "nein"
//
// Start:  node tests/pruefungen.js
// Es braucht kein Konto und keine Internetverbindung, die Antworten von Supabase sind nachgebildet.

const { chromium } = require('playwright');
const { starteServer, supabaseNachbilden, anmelden, pruefer } = require('./hilfe.js');

const { ok, abschnitt, bericht } = pruefer();

/** Texte der Zeilen einer Tabelle, Gruppenüberschriften getrennt */
async function tabellenGruppen(page, auswahl) {
  return page.$$eval(auswahl, (tabellen) => {
    const tabelle = tabellen[0];
    if (!tabelle) return [];
    return [...tabelle.querySelectorAll('tbody')].map((koerper) => ({
      titel: koerper.querySelector('tr.gruppe th')?.textContent.trim() ?? '',
      zeilen: [...koerper.querySelectorAll('tr:not(.gruppe)')].map((zeile) => ({
        name: zeile.querySelector('th a')?.textContent.trim() ?? '',
        ergebnis: zeile.querySelector('td')?.textContent.trim() ?? '',
      })),
    }));
  });
}

(async () => {
  const server = await starteServer();
  // Der Service Worker würde Dateien aus seinem Speicher liefern und die Prüfung verfälschen
  const browser = await chromium.launch();

  // =================================================================
  // 1. Fehlermeldungen
  // =================================================================
  await abschnitt('Fehlermeldungen', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    const lage = await supabaseNachbilden(page, { serverAntwortet: false });
    await page.goto(server.adresse);
    await page.waitForSelector('#login-mail');

    // Gerät ist online, der Server antwortet nicht: nicht zur Internetverbindung raten
    await page.fill('#login-mail', 'pruefung@beispiel.invalid');
    await page.fill('#login-passwort', 'beliebig');
    await page.click('button[type=submit]');
    await page.waitForSelector('.fehlermeldung:not([hidden])', { timeout: 30_000 });
    const beiServerAus = (await page.textContent('.fehlermeldung')).trim();
    ok(beiServerAus === 'Der Server antwortet gerade nicht. Bitte es später noch einmal versuchen.',
      `Server stumm, Gerät online: "${beiServerAus}"`);
    ok(!/Internetverbindung/.test(beiServerAus), 'Server stumm: rät nicht zum Prüfen der Internetverbindung');

    // Gerät wirklich offline: jetzt ist der Rat zur Internetverbindung richtig
    await kontext.setOffline(true);
    await page.click('button[type=submit]');
    await page.waitForFunction(
      () => document.querySelector('.fehlermeldung')?.textContent.includes('Internetverbindung'),
      null, { timeout: 30_000 },
    );
    const beiOffline = (await page.textContent('.fehlermeldung')).trim();
    ok(beiOffline === 'Keine Verbindung. Bitte die Internetverbindung prüfen.',
      `Gerät offline: "${beiOffline}"`);

    await kontext.setOffline(false);
    lage.serverAntwortet = true;
    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 2. Hinweis oben, wenn die Seite gespeicherte Daten zeigt
  // =================================================================
  await abschnitt('Hinweis oben', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    const lage = await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);
    await page.waitForSelector('.kachel-wert, .kachel-beschriftung');
    await page.waitForTimeout(600); // Zeit, damit der Stand im Speicher landet

    // Jetzt fällt der Server aus. Die App zeigt den gespeicherten Stand.
    lage.serverAntwortet = false;
    await page.reload();
    await page.waitForSelector('.verbindung-hinweis', { timeout: 30_000 });
    const hinweis = (await page.textContent('.verbindung-hinweis')).trim();
    ok(/Nicht aktuell/.test(hinweis), `Server stumm, Gerät online: "${hinweis.slice(0, 60)}"`);
    ok(!/Verbindung ist wieder da/.test(hinweis), 'Behauptet nicht, die Verbindung sei wieder da');

    // Nach einem vergeblichen Versuch sagt die App, woran es liegt
    await page.click('.verbindung-hinweis button');
    await page.waitForFunction(
      () => document.querySelector('.verbindung-hinweis')?.textContent.includes('Server antwortet nicht'),
      null, { timeout: 30_000 },
    );
    const nachVersuch = (await page.textContent('.verbindung-hinweis')).trim();
    ok(/Der Server antwortet nicht/.test(nachVersuch), `Nach vergeblichem Versuch: "${nachVersuch.slice(0, 60)}"`);

    // Ohne Verbindung bleibt es bei der alten, richtigen Meldung
    await kontext.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.waitForFunction(
      () => document.querySelector('.verbindung-hinweis')?.textContent.includes('Keine Verbindung'),
      null, { timeout: 15_000 },
    );
    ok(true, 'Gerät offline: "Keine Verbindung."');

    await kontext.setOffline(false);
    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 3. Sichtbarer Hinweis, dass eine Zeile weiterführt
  // =================================================================
  await abschnitt('Pfeil an den Zeilen', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);

    await page.click('a[href="#/haushaltsbuch"]');
    await page.waitForSelector('h1:text-is("Haushaltsbuch")');
    await page.waitForSelector('.zeile');
    const zeilen = await page.$$('.zeile');
    const mitPfeil = await page.$$('.zeile > .zeile-pfeil');
    ok(zeilen.length > 0, `Haushaltsbuch zeigt ${zeilen.length} Zeilen`);
    ok(mitPfeil.length === zeilen.length, `Jede Zeile hat einen Pfeil (${mitPfeil.length} von ${zeilen.length})`);
    const sichtbar = await page.$eval('.zeile > .zeile-pfeil svg', (s) => {
      const k = s.getBoundingClientRect();
      return k.width > 8 && k.height > 8 && getComputedStyle(s).visibility === 'visible';
    });
    ok(sichtbar, 'Der Pfeil ist wirklich zu sehen');

    // Auch die Ständeliste führt weiter, dort auf die Seite des Programms
    await page.goto(`${server.adresse}#/meilenstand`);
    // Erst wenn die Karte "Meine Stände" steht, gehören die Zeilen zu dieser Seite
    await page.waitForSelector('h2:text-is("Meine Stände")');
    await page.waitForSelector('.staende-gruppen .zeile');
    const standZeilen = await page.$$('.staende-gruppen .zeile');
    const standPfeile = await page.$$('.staende-gruppen .zeile > .zeile-pfeil');
    ok(standZeilen.length > 0 && standPfeile.length === standZeilen.length,
      `Meilenstände: jede der ${standZeilen.length} Zeilen hat einen Pfeil`);

    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 4. Programmseite: ein Programm, das selbst eine Quelle ist
  // =================================================================
  await abschnitt('Programmseite einer Quelle', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);

    await page.goto(`${server.adresse}#/meilenstand/p/amex-membership-rewards`);
    // Auf die Überschrift warten, nicht nur auf .werte: beim Seitenwechsel ist die alte Karte
    // noch kurz im Dokument, sonst würde die Prüfung die Karte davor lesen.
    await page.waitForSelector('h1:text-is("Amex Membership Rewards")');
    await page.waitForSelector('.werte');
    const amexKarte = await page.$eval('.werte', (e) => e.textContent);
    ok(!/nein/.test(amexKarte), 'Amex Membership Rewards: kein "nein" mehr in der Werteliste');
    const amexText = await page.textContent('.karte.bereich:has(.werte)');
    ok(/ist im Umrechner selbst eine Quelle/.test(amexText),
      'Amex Membership Rewards: erklärt stattdessen, dass es selbst eine Quelle ist');

    // Payback ist auch eine Quelle, aber von Amex erreichbar. Hier darf nichts verschwinden.
    await page.goto(`${server.adresse}#/meilenstand/p/payback`);
    await page.waitForSelector('h1:text-is("Payback")');
    await page.waitForFunction(() => !document.body.textContent.includes('Amex Membership Rewards ist im Umrechner'));
    await page.waitForSelector('.werte');
    const paybackText = await page.textContent('.karte.bereich:has(.werte)');
    ok(/Amex Membership Rewards/.test(paybackText) && /direkt 3 : 1|direkt 3:1/.test(paybackText),
      'Payback: der Weg von Amex steht weiter da');
    ok(!/ist im Umrechner selbst eine Quelle/.test(paybackText),
      'Payback: kein falscher Satz, es ist ja erreichbar');

    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 5. Umrechner: je Kategorie das höchste Ergebnis oben
  // =================================================================
  await abschnitt('Umrechner', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);

    await page.goto(`${server.adresse}#/meilenstand/umrechner`);
    await page.waitForSelector('#umrechner-punkte');
    await page.fill('#umrechner-punkte', '1000');
    await page.waitForSelector('.alle-ziele tbody');

    const gruppen = await tabellenGruppen(page, '.alle-ziele');
    const airlines = gruppen.find((g) => g.titel === 'Airlines');
    const hotels = gruppen.find((g) => g.titel === 'Hotels');

    ok(airlines?.zeilen.map((z) => z.name).join(' | ')
      === 'Air France/KLM Flying Blue | Qatar Airways Privilege Club | Emirates Skywards',
      `Airlines nach Ergebnis: ${airlines?.zeilen.map((z) => `${z.name} ${z.ergebnis}`).join(', ')}`);

    ok(hotels?.zeilen.map((z) => z.name).join(' | ')
      === 'Radisson Rewards | Hilton Honors | Marriott Bonvoy',
      `Hotels nach Ergebnis: ${hotels?.zeilen.map((z) => `${z.name} ${z.ergebnis}`).join(', ')}`);

    // Die Zahlen selbst müssen stimmen, sonst sagt die Reihenfolge nichts
    ok(hotels?.zeilen[0].ergebnis.startsWith('2.000'),
      `Oberstes Hotel ist das beste Ergebnis: ${hotels?.zeilen[0].name} mit ${hotels?.zeilen[0].ergebnis}`);

    const hinweis = await page.textContent('.umrechner-alle .feld-hinweis');
    ok(/höchste Ergebnis oben/.test(hinweis), 'Die Tabelle sagt, wonach sie sortiert ist');

    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 5. Fixkosten: "monatlich" nicht in jeder Zeile
  // =================================================================
  await abschnitt('Fixkosten ohne "monatlich"', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);
    await page.goto(`${server.adresse}#/haushaltsbuch`);
    await page.waitForSelector('h1:text-is("Haushaltsbuch")');
    await page.waitForSelector('.karte:has(h2:text-is("Fixkosten")) .zeile');

    const karte = '.karte:has(h2:text-is("Fixkosten"))';
    const kopf = await page.textContent(`${karte} .bereich-summe`);
    ok(/pro Monat/.test(kopf), `Der Kartenkopf sagt den Zeitraum: "${kopf.trim()}"`);

    const text = await page.textContent(karte);
    ok(!/monatlich/.test(text), 'Das Wort "monatlich" steht in keiner Zeile mehr');

    const strom = await page.$eval(`${karte} .zeile:has-text("Strom")`,
      (e) => e.textContent.replace(/\s+/g, ' ').trim());
    ok(!/monatlich/.test(strom), `Monatlicher Posten ohne Zusatz: "${strom}"`);

    const versicherung = await page.$eval(`${karte} .zeile:has-text("Versicherung")`,
      (e) => e.textContent.replace(/\s+/g, ' ').trim());
    ok(/jährlich 240,00/.test(versicherung), `Jährlicher Posten nennt den Jahresbetrag: "${versicherung}"`);

    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 6. Desktop: keine große Lücke neben der langen Liste
  // =================================================================
  await abschnitt('Desktop-Layout', async () => {
    const kontext = await browser.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);
    await page.goto(`${server.adresse}#/haushaltsbuch`);
    await page.waitForSelector('h1:text-is("Haushaltsbuch")');
    await page.waitForSelector('.listen .zeile');

    const masse = async (titel) => page.$eval(`.karte:has(h2:text-is("${titel}"))`, (e) => {
      const r = e.getBoundingClientRect();
      return { links: Math.round(r.left), oben: Math.round(r.top), unten: Math.round(r.bottom) };
    });
    const einkommen = await masse('Einkommen');
    const fixkosten = await masse('Fixkosten');

    ok(einkommen.links === fixkosten.links,
      `Einkommen und Fixkosten stehen in derselben Spalte (x = ${einkommen.links} und ${fixkosten.links})`);

    const luecke = fixkosten.oben - einkommen.unten;
    ok(luecke >= 0 && luecke < 40,
      `Unter dem kurzen Einkommen folgt gleich die nächste Liste (Abstand ${luecke} px)`);

    const sparen = await masse('Sparen');
    ok(sparen.links > einkommen.links, `Sparen steht daneben (x = ${sparen.links})`);

    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 7. "Stand erfassen" über der Liste
  // =================================================================
  await abschnitt('Stand erfassen steht oben', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);
    await page.goto(`${server.adresse}#/meilenstand`);
    await page.waitForSelector('h2:text-is("Meine Stände")');
    await page.waitForSelector('.staende-gruppen .zeile');

    const knopfOben = await page.$eval('button:text-is("+ Stand erfassen")',
      (e) => Math.round(e.getBoundingClientRect().top));
    const ersteZeile = await page.$eval('.staende-gruppen .zeile',
      (e) => Math.round(e.getBoundingClientRect().top));
    ok(knopfOben < ersteZeile,
      `Der Knopf steht über der ersten Zeile (${knopfOben} px gegen ${ersteZeile} px)`);

    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 8. Startseite: Meilen und Punkte getrennt
  // =================================================================
  await abschnitt('Startseite trennt Meilen und Punkte', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);
    await page.waitForSelector('.kachel:has-text("Meilenstand") .kachel-wert');

    const kachel = await page.$eval('.kachel:has-text("Meilenstand")',
      (e) => e.textContent.replace(/\s+/g, ' ').trim());
    ok(/25\.000 Meilen/.test(kachel), `Die Meilen stehen für sich: "${kachel}"`);
    ok(/43\.000 Punkte/.test(kachel), 'Die Punkte stehen für sich');
    ok(!/68\.000/.test(kachel), 'Meilen und Punkte sind nicht zu einer Zahl addiert');

    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 9. Programmtabelle: leere Felder statt "nein"
  // =================================================================
  await abschnitt('Programmtabelle ohne "nein"', async () => {
    const kontext = await browser.newContext({ serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);
    await page.goto(`${server.adresse}#/meilenstand/programme`);
    await page.waitForSelector('.programmtabelle tbody tr');

    // "nein" darf nur noch im weggeblendeten Text stehen. innerText liest den mit, deshalb
    // zählt hier die Geometrie: ein weggeblendeter Span ist 1 px breit, ein sichtbarer mehr.
    const neinTexte = await page.$$eval('.programmtabelle td span', (spannen) => spannen
      .filter((s) => s.textContent.trim() === 'nein')
      .map((s) => Math.round(s.getBoundingClientRect().width)));
    ok(neinTexte.length > 0, `Für Screenreader steht "nein" weiterhin da (${neinTexte.length} Zellen)`);
    const zuSehen = neinTexte.filter((breite) => breite > 1).length;
    ok(zuSehen === 0, `Kein "nein" ist zu sehen (${zuSehen} von ${neinTexte.length} sichtbar)`);

    // "direkt" ist der Normalfall und entfällt, "indirekt" muss bleiben
    const zeilenText = async (name, spalte) => page.$eval(
      `.programmtabelle tbody tr:has(a:text-is("${name}")) td:nth-child(${spalte})`,
      (e) => [...e.querySelectorAll('span')]
        .filter((s) => Math.round(s.getBoundingClientRect().width) > 1)
        .map((s) => s.textContent.trim()).join(' '));

    const amex = await zeilenText('Air France/KLM Flying Blue', 2);
    ok(amex === '5:4', `Direkter Weg zeigt nur das Verhältnis: "${amex}"`);

    const loganair = await zeilenText('Loganair Loyalty', 3);
    ok(/^indirekt 1:1/.test(loganair), `Indirekter Weg bleibt ausgeschrieben: "${loganair}"`);

    const hinweis = await page.textContent('.karte.bereich:has(.programmtabelle) .feld-hinweis');
    ok(/direkter Transfer/.test(hinweis), 'Ein Hinweis erklärt, was eine bloße Zahl bedeutet');

    await page.close();
    await kontext.close();
  });

  // =================================================================
  // 10. Programmtabelle am Handy: keine vierzeiligen Namen
  // =================================================================
  await abschnitt('Programmtabelle am Handy', async () => {
    const { devices } = require('playwright');
    const kontext = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    const page = await kontext.newPage();
    await supabaseNachbilden(page);
    await page.goto(server.adresse);
    await anmelden(page);
    await page.goto(`${server.adresse}#/meilenstand/programme`);
    await page.waitForSelector('.programmtabelle tbody tr');

    // Eine Zeile Text ist gut 20 px hoch. Der längste Name darf höchstens zwei Zeilen brauchen.
    const hoechste = await page.$$eval('.programmtabelle tbody th', (zellen) => {
      const werte = zellen.map((z) => ({
        name: z.innerText.replace(/\s+/g, ' ').trim(),
        zeilen: Math.round(z.querySelector('a').getBoundingClientRect().height / 20),
      }));
      return werte.sort((a, b) => b.zeilen - a.zeilen)[0];
    });
    ok(hoechste.zeilen <= 2, `Längster Name auf höchstens zwei Zeilen: "${hoechste.name}" auf ${hoechste.zeilen}`);

    // Das Verhältnis gehört zusammen und darf nicht umbrechen
    const wertZeilen = await page.$$eval('.programmtabelle td > span:not(.zelle-hinweis):not(.unsichtbar)',
      (spannen) => spannen.map((s) => Math.round(s.getBoundingClientRect().height / 20)));
    ok(wertZeilen.every((z) => z <= 1), `Kein Verhältnis bricht um (höchste Zeilenzahl ${Math.max(...wertZeilen)})`);

    await page.close();
    await kontext.close();
  });

  await browser.close();
  await server.schliessen();
  process.exit(bericht() ? 0 : 1);
})().catch((fehler) => {
  console.error('ABBRUCH', fehler);
  process.exit(1);
});
