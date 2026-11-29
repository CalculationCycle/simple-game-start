// Molnet (Supabase). Adress och publik nyckel ligger i public/moln.json.
// Familjekoden skrivs in under Inställningar i spelet och sparas i webbläsaren.
import { NYCKEL } from './spel.js';

const KOD = `${NYCKEL}-kod`;
let config;

async function getConfig() {
  config ??= await fetch('./moln.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}));
  return config.url && config.key ? config : null;
}

async function rpc(name, args) {
  const cfg = await getConfig();
  if (!cfg) return null;
  return fetch(`${cfg.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
}

export const getCode = () => { try { return localStorage.getItem(KOD) ?? ''; } catch { return ''; } };
export function setCode(code) {
  try { if (code) localStorage.setItem(KOD, code); else localStorage.removeItem(KOD); } catch { /* privat läge */ }
}

/** Stämmer koden? Provar att ta bort en bild som inte finns: det går bara med rätt kod. */
export async function checkCode(code) {
  try {
    const res = await rpc('ta_bort_bild', { p_kod: code, p_id: -1 });
    return res ? (res.ok ? 'ok' : 'fel') : 'inget-moln';
  } catch { return 'inget-nat'; }
}

const HINK = NYCKEL; // varje spel har en egen hink i Supabase Storage, med spelets namn

/**
 * Ladda upp ett foto taget i spelet. Returnerar 'moln', 'ingen-kod' eller 'fel'.
 * Först anmäls bilden i loggen (det kräver familjekoden), och svaret är filnamnet
 * som själva bildfilen sedan laddas upp under i spelets hink, till exempel
 * jans-spel_version_0018_foto-20261127-213805-k3f.jpg
 */
export async function uploadPhoto(blob, by, version) {
  const code = getCode();
  if (!code) return 'ingen-kod';
  try {
    const cfg = await getConfig();
    // Bildnamnet blir tidpunkten plus några slumpade tecken, t.ex. foto-20261127-213805-k3f.
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    const namn = `foto-${stamp}-${Math.random().toString(36).slice(2, 5)}`;
    const res = await rpc('ny_bild', { p_kod: code, p_spel: NYCKEL, p_version: version, p_sort: 'foto', p_av: by, p_namn: namn, p_typ: 'jpg' });
    if (!res?.ok) return 'fel';
    const path = await res.json();
    const up = await fetch(`${cfg.url}/storage/v1/object/${HINK}/${path}`, {
      method: 'POST',
      headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'image/jpeg' },
      body: blob,
    });
    return up.ok ? 'moln' : 'fel';
  } catch { return 'fel'; }
}
