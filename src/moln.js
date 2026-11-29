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

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Ladda upp ett foto taget i spelet. Returnerar 'moln', 'ingen-kod' eller 'fel'. */
export async function uploadPhoto(blob, by, version) {
  const code = getCode();
  if (!code) return 'ingen-kod';
  try {
    const res = await rpc('spara_bild', { p_kod: code, p_version: version, p_sort: 'foto', p_av: by, p_bild: await blobToDataUrl(blob) });
    return res?.ok ? 'moln' : 'fel';
  } catch { return 'fel'; }
}
