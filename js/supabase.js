// Gemeinsamer Supabase Client für die ganze App.
// Die Bibliothek liegt als lokale Kopie in vendor/supabase.js und stellt window.supabase bereit.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

if (!window.supabase || typeof window.supabase.createClient !== 'function') {
  throw new Error('Die Supabase Bibliothek wurde nicht geladen.');
}

/**
 * Antwortet der Server mit einem Serverfehler (5xx), sind die Daten genauso wenig zu erreichen wie
 * ohne Verbindung. Das passiert zum Beispiel, wenn das Supabase Projekt pausiert wurde.
 * Ohne diese Umdeutung käme eine nichtssagende Fehlermeldung, statt dass die App den zuletzt
 * gespeicherten Stand zeigt. Die Meldung an den Benutzer kommt aus fehler.js und nennt dann
 * den Server, nicht die Internetverbindung.
 */
async function abrufen(...argumente) {
  const antwort = await fetch(...argumente);
  if (antwort.status >= 500) {
    throw new TypeError(`NetworkError: der Server antwortet mit ${antwort.status}`);
  }
  return antwort;
}

export const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
  global: { fetch: abrufen },
});
