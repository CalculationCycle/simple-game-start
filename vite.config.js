import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { nyckel } from './src/nyckel.js';

// Relativa sökvägar så att spelet fungerar i en undermapp på GitHub Pages.
// version.json skrivs vid bygget: spelet använder den för att upptäcka nya versioner,
// och historiksidan för att veta vad spelet heter.
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'version-json',
      generateBundle() {
        const version = Number(readFileSync('src/version.js', 'utf8').match(/VERSION = (\d+)/)[1]);
        const namn = readFileSync('src/spel.js', 'utf8').match(/NAMN = '([^']+)'/)[1];
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, namn, nyckel: nyckel(namn) }) });
      },
    },
  ],
});
