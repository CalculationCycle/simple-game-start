// Bygger varje gammal version till dist/historik/vN/, så att den går att spela från historiksidan.
// Versionerna och deras commits hämtas från molnet. Utan moln, eller utan nät, hoppas steget över.
import { execSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { nyckel } from '../src/nyckel.js';

const root = process.cwd();
const { url, key } = JSON.parse(readFileSync('public/moln.json', 'utf8'));
if (!url || !key) {
  console.log('Molnet är inte inställt (public/moln.json). Inga gamla versioner byggs.');
  process.exit(0);
}

const spel = nyckel(readFileSync('src/spel.js', 'utf8').match(/NAMN = '([^']+)'/)[1]);
let versions = [];
try {
  const res = await fetch(`${url}/rest/v1/versioner?select=version,sha&spel=eq.${encodeURIComponent(spel)}&order=version`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  versions = await res.json();
} catch (error) {
  console.log(`Kunde inte läsa versionsloggen (${error.message}). Inga gamla versioner byggs.`);
  process.exit(0);
}

const head = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });
for (const v of versions) {
  if (!v.sha || v.sha === head) continue; // den senaste är själva spelet
  const dir = resolve(root, `.historik-bygge/v${v.version}`);
  try {
    rmSync(dir, { recursive: true, force: true });
    run(`git worktree add --detach "${dir}" ${v.sha}`, root);
    run('npm ci --no-audit --no-fund', dir);
    run(`npx vite build --base ./ --outDir "${resolve(root, `dist/historik/v${v.version}`)}" --emptyOutDir`, dir);
    run(`git worktree remove --force "${dir}"`, root);
  } catch (error) {
    console.log(`Version ${v.version} gick inte att bygga, hoppar över den: ${error.message}`);
  }
}
