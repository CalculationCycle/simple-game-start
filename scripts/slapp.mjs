// Släpper en version: skriver in den i versionsloggen i molnet och laddar upp skärmbilderna.
//
//   node scripts/slapp.mjs "Titel" "Vad som är nytt, i en eller två meningar" skarmbilder/v2-1.jpg ...
//
// Kör det EFTER commit och push, så att loggen pekar på rätt commit.
// Familjekoden läses från miljövariabeln SPEL_KOD, eller från en rad SPEL_KOD=... i filen .env.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';

const [titel, text = '', ...bilder] = process.argv.slice(2);
if (!titel) {
  console.error('Användning: node scripts/slapp.mjs "Titel" "Text" [bild1.jpg bild2.jpg ...]');
  process.exit(1);
}

const version = Number(readFileSync('src/version.js', 'utf8').match(/VERSION = (\d+)/)[1]);
const { url, key } = JSON.parse(readFileSync('public/moln.json', 'utf8'));
if (!url || !key) {
  console.error('Molnet är inte inställt. Fyll i url och key i public/moln.json (se README, steg 7).');
  process.exit(1);
}
const env = existsSync('.env') ? readFileSync('.env', 'utf8').match(/^SPEL_KOD=(.*)$/m)?.[1]?.trim() : undefined;
const kod = process.env.SPEL_KOD ?? env;
if (!kod) {
  console.error('Familjekoden saknas. Sätt miljövariabeln SPEL_KOD, eller lägg SPEL_KOD=... i filen .env (se README, steg 8).');
  process.exit(1);
}

const sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
if (execSync('git status --porcelain', { encoding: 'utf8' }).trim()) {
  console.warn('Varning: det finns ändringar som inte är incheckade. Loggen pekar på senaste commit, inte på dem.');
}

async function rpc(name, args) {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
}

try {
  await rpc('spara_version', { p_kod: kod, p_version: version, p_titel: titel, p_text: text, p_sha: sha });
  await rpc('rensa_skarmbilder', { p_kod: kod, p_version: version });
  for (const fil of bilder) {
    const typ = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png' }[extname(fil).toLowerCase()];
    if (!typ) throw new Error(`${fil}: bara .jpg och .png går att ladda upp`);
    const data = `data:image/${typ};base64,${readFileSync(fil).toString('base64')}`;
    await rpc('spara_bild', { p_kod: kod, p_version: version, p_sort: 'skarmbild', p_av: '', p_bild: data });
  }
  console.log(`Version ${version} är inlagd i loggen: "${titel}", ${bilder.length} skärmbild(er), commit ${sha.slice(0, 7)}.`);
} catch (error) {
  console.error(`Det gick inte att släppa versionen: ${error.message}`);
  process.exit(1);
}
