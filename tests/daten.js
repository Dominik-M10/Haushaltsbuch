// Testdaten für die Prüfungen. Die Programme sind ein Ausschnitt aus der Vorbelegung in
// supabase/migrations, mit denselben Verhältnissen, damit die Prüfungen mit echten Zahlen rechnen.

const BENUTZER = '11111111-2222-3333-4444-555555555555';

const programm = (name, typ, amex, revolut, payback = {}) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  user_id: BENUTZER,
  name,
  typ,
  amex: amex.art ?? 'nein',
  amex_quelle: amex.quelle ?? null,
  amex_ziel: amex.ziel ?? null,
  amex_hinweis: amex.hinweis ?? null,
  amex_ueber_payback: amex.ueberPayback ?? false,
  revolut: revolut.art ?? 'nein',
  revolut_quelle: revolut.quelle ?? null,
  revolut_ziel: revolut.ziel ?? null,
  revolut_hinweis: revolut.hinweis ?? null,
  payback: payback.art ?? 'nein',
  payback_quelle: payback.quelle ?? null,
  payback_ziel: payback.ziel ?? null,
  erstellt_am: '2026-11-18T12:00:00Z',
  geaendert_am: '2026-11-18T12:00:00Z',
});

const nein = {};

// Mit 1.000 Amex Punkten ergibt das:
//   Airlines: Air France 800, Qatar 666, Emirates 500   (alphabetisch waere Air France, Emirates, Qatar)
//   Hotels:   Radisson 2000, Hilton 1000, Marriott 666  (alphabetisch waere Hilton, Marriott, Radisson)
// Damit zeigt die Reihenfolge eindeutig, ob nach Ergebnis oder nach Name sortiert wird.
const PROGRAMME = [
  programm('Air France/KLM Flying Blue', 'Airline', { art: 'direkt', quelle: 5, ziel: 4 }, { art: 'direkt', quelle: 1, ziel: 1 }),
  programm('Emirates Skywards', 'Airline', { art: 'direkt', quelle: 2, ziel: 1 }, { art: 'direkt', quelle: 2, ziel: 1 }),
  programm('Qatar Airways Privilege Club', 'Airline', { art: 'direkt', quelle: 3, ziel: 2 }, { art: 'direkt', quelle: 1, ziel: 1 }),
  programm('Turkish Airlines Miles&Smiles', 'Airline', nein, { art: 'direkt', quelle: 1, ziel: 1 }),
  // Lange Namen, damit die Umbrueche in der Programmtabelle am Handy sichtbar werden.
  // Beide ohne Amex Weg, damit sie die Reihenfolge im Umrechner (Quelle Amex) nicht beruehren.
  programm('China Southern Sky Pearl Club', 'Airline', nein, { art: 'direkt', quelle: 1, ziel: 1 }),
  programm('Japan Airlines Mileage Bank', 'Airline', nein, { art: 'direkt', quelle: 3, ziel: 2 }),
  // Indirekt mit Hinweis: hier muss das Wort "indirekt" stehen bleiben, nur "direkt" entfaellt.
  programm('Loganair Loyalty', 'Airline', nein, { art: 'indirekt', quelle: 1, ziel: 1, hinweis: 'über Avios' }),
  programm('Hilton Honors', 'Hotel', { art: 'direkt', quelle: 1, ziel: 1 }, { art: 'direkt', quelle: 1, ziel: 1 }),
  programm('Marriott Bonvoy', 'Hotel', { art: 'direkt', quelle: 3, ziel: 2 }, nein),
  programm('Radisson Rewards', 'Hotel', { art: 'direkt', quelle: 1, ziel: 2 }, { art: 'direkt', quelle: 1, ziel: 3 }),
  // Selbst Quellen des Umrechners: ueber keine Quelle erreichbar
  programm('Amex Membership Rewards', 'Bonusprogramm', nein, nein),
  programm('Revolut RevPoints', 'Bonusprogramm', nein, nein),
  // Payback ist zwar eine Quelle, von Amex aber erreichbar. Hier darf nichts ausgeblendet werden.
  programm('Payback', 'Bonusprogramm', { art: 'direkt', quelle: 3, ziel: 1 }, nein),
];

// Ein Stand bei einer Airline und zwei bei Punkteprogrammen: damit zeigt die Kachel auf der
// Startseite beide Einheiten getrennt.
const STAENDE = [
  {
    id: 's0', user_id: BENUTZER, programm_id: 'qatar-airways-privilege-club', datum: '2026-11-20', stand: 25000,
    notiz: null, erstellt_am: '2026-11-20T10:00:00Z', geaendert_am: '2026-11-20T10:00:00Z',
  },
  {
    id: 's1', user_id: BENUTZER, programm_id: 'hilton-honors', datum: '2026-12-01', stand: 42000,
    notiz: null, erstellt_am: '2026-12-01T10:00:00Z', geaendert_am: '2026-12-01T10:00:00Z',
  },
  {
    id: 's2', user_id: BENUTZER, programm_id: 'amex-membership-rewards', datum: '2026-12-05', stand: 1000,
    notiz: null, erstellt_am: '2026-12-05T10:00:00Z', geaendert_am: '2026-12-05T10:00:00Z',
  },
];

const EINKOMMEN = [
  { id: 'e1', user_id: BENUTZER, bezeichnung: 'Gehalt', betrag: '2500.00', erstellt_am: '2026-11-18T12:00:00Z', geaendert_am: '2026-11-18T12:00:00Z' },
];

const fixkosten = (nr, bezeichnung, betrag, intervall = 'monatlich') => ({
  id: `f${nr}`, user_id: BENUTZER, bezeichnung, betrag, intervall,
  erstellt_am: `2026-11-18T12:0${nr}:00Z`, geaendert_am: `2026-11-18T12:0${nr}:00Z`,
});

// Bewusst laenger als die Einkommensliste: so zeigt sich am Desktop, ob neben der langen
// Liste eine grosse Luecke entsteht.
const FIXKOSTEN = [
  fixkosten(1, 'Strom', '60.00'),
  fixkosten(2, 'Versicherung', '240.00', 'jaehrlich'),
  fixkosten(3, 'Handy', '25.00'),
  fixkosten(4, 'Internet', '39.99'),
  fixkosten(5, 'Streaming', '12.99'),
  fixkosten(6, 'Fitnessstudio', '29.90'),
  fixkosten(7, 'Rundfunkbeitrag', '18.36'),
];

// Die Antworten des Servers je Tabelle. Alles, was die App lesen kann.
const TABELLEN = {
  programme: PROGRAMME,
  meilenstaende: STAENDE,
  meilenziele: [],
  einkommen: EINKOMMEN,
  fixkosten: FIXKOSTEN,
  sparen: [],
  mietpositionen: [],
  sparziele: [],
};

const SITZUNG = {
  access_token: 'test-zugang',
  token_type: 'bearer',
  expires_in: 3600,
  // Weit in der Zukunft, damit die Bibliothek die Anmeldung nicht erneuern will
  expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365,
  refresh_token: 'test-erneuerung',
  user: {
    id: BENUTZER,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'pruefung@beispiel.invalid',
    email_confirmed_at: '2026-11-18T12:00:00Z',
    created_at: '2026-11-18T12:00:00Z',
    updated_at: '2026-11-18T12:00:00Z',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {},
    identities: [],
  },
};

module.exports = { BENUTZER, PROGRAMME, STAENDE, TABELLEN, SITZUNG };
