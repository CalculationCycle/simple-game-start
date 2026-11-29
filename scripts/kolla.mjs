// Kontrollerar att molnet är rätt inställt för det här spelet.
//
//   node scripts/kolla.mjs
//
// Läser bara, förutom ett försök att ladda upp en fil utan anmälan (som ska stoppas).
import { existsSync, readFileSync } from 'node:fs';
import { nyckel } from '../src/nyckel.js';

const spel = nyckel(readFileSync('src/spel.js', 'utf8').match(/NAMN = '([^']+)'/)[1]);
const { url, key } = JSON.parse(readFileSync('public/moln.json', 'utf8'));
const env = existsSync('.env') ? readFileSync('.env', 'utf8').match(/^SPEL_KOD=(.*)$/m)?.[1]?.trim() : undefined;
const kod = process.env.SPEL_KOD ?? env;

let fel = 0;
const rad = (ok, text, hjalp) => {
  console.log(`${ok === true ? '  OK ' : ok === null ? '  --  ' : ' FEL '} ${text}`);
  if (ok === false) { fel += 1; if (hjalp) console.log(`       ${hjalp}`); }
};

console.log(`Spel: ${spel}`);
if (!url || !key) {
  rad(false, 'public/moln.json är inte ifylld', 'Fyll i url och key (README, steg 7).');
  process.exit(1);
}
rad(true, `public/moln.json pekar på ${new URL(url).host}`);
if (/secret|service_role/i.test(key)) rad(false, 'Nyckeln ser ut att vara hemlig', 'I moln.json ska den PUBLIKA nyckeln stå. Byt den, och byt ut den hemliga i Supabase.');

const headers = { apikey: key, Authorization: `Bearer ${key}` };
const rpc = (name, args) => fetch(`${url}/rest/v1/rpc/${name}`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });

try {
  // 1. Går molnet att nå, och finns tabellerna?
  const versioner = await fetch(`${url}/rest/v1/versioner?select=version&spel=eq.${spel}&order=version`, { headers });
  if (versioner.status === 401 || versioner.status === 403) rad(false, 'Nyckeln godtas inte', 'Kontrollera key i public/moln.json (README, steg 7).');
  else if (!versioner.ok) rad(false, 'Tabellen "versioner" finns inte', 'Kör supabase/setup.sql i SQL Editor (README, steg 6).');
  else {
    const lista = await versioner.json();
    rad(true, `Tabellerna finns. ${lista.length} version(er) i loggen för det här spelet${lista.length ? `, senast ${lista.at(-1).version}` : ''}.`);
    const bilder = await fetch(`${url}/rest/v1/bilder?select=sort&spel=eq.${spel}`, { headers }).then((r) => r.json());
    rad(true, `${bilder.filter((b) => b.sort === 'skarmbild').length} skärmbild(er) och ${bilder.filter((b) => b.sort === 'foto').length} foto(n) i loggen.`);

    // 2. Finns spelets hink i Storage?
    const hink = await rpc('finns_hink', { p_spel: spel });
    if (!hink.ok) rad(false, 'Funktionen finns_hink saknas', 'Kör den senaste supabase/setup.sql igen. Den går att köra flera gånger.');
    else if (await hink.json()) {
      rad(true, `Hinken "${spel}" finns i Storage.`);
      // 3. Stoppas uppladdning utan anmälan?
      const forsok = await fetch(`${url}/storage/v1/object/${spel}/${spel}_version_0000_kontroll-${Date.now()}.jpg`, { method: 'POST', headers: { ...headers, 'Content-Type': 'image/jpeg' }, body: 'x' });
      rad(!forsok.ok, forsok.ok ? 'Uppladdning utan familjekod gick igenom' : 'Uppladdning utan familjekod stoppas.', 'Reglerna i Storage saknas. Kör supabase/setup.sql igen.');
    } else rad(null, `Hinken "${spel}" finns inte än. Den skapas vid första släppet eller första fotot.`);

    // 4. Stämmer familjekoden?
    if (!kod) rad(null, 'SPEL_KOD är inte satt, så familjekoden kan inte kontrolleras (README, steg 8).');
    else {
      const res = await rpc('ta_bort_bild', { p_kod: kod, p_id: -1 }); // tar inte bort något: bild -1 finns inte
      rad(res.ok, res.ok ? 'Familjekoden i SPEL_KOD stämmer.' : 'Familjekoden i SPEL_KOD stämmer inte', 'Jämför med koden i tabellen "hemligt" i Supabase.');
    }
  }
} catch (error) {
  rad(false, `Molnet går inte att nå: ${error.message}`, 'Kontrollera adressen i public/moln.json och nätet.');
}
console.log(fel ? `\n${fel} sak(er) att rätta.` : '\nAllt som gick att kontrollera ser bra ut.');
process.exit(fel ? 1 : 0);
