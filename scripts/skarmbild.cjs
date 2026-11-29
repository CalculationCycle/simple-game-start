// Tar skärmbilder av spelet i en osynlig webbläsare, med två låtsade handkontroller.
//
//   npm run build && node scripts/skarmbild.cjs
//
// Bilderna hamnar i skarmbilder/vN-1.jpg, vN-2.jpg ... (N = versionen i src/version.js).
// Vad som händer före varje bild bestäms av scenariot längst ner. Skriv om det för varje
// version, så att bilden visar det som är nytt. Skriptet avslutas med fel om sidan kraschar,
// så det fungerar också som ett enkelt test av att spelet startar.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { mkdirSync, readFileSync } = require('node:fs');

const PORT = 4173;
const version = Number(readFileSync('src/version.js', 'utf8').match(/VERSION = (\d+)/)[1]);

// Knappnummer enligt webbläsarens standardlayout.
const KNAPP = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UPP: 12, NER: 13, VANSTER: 14, HOGER: 15 };

async function main() {
  mkdirSync('skarmbilder', { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fel = [];
  let antal = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => fel.push(e.message));
    page.on('console', (m) => m.type() === 'error' && fel.push(m.text()));
    await page.addInitScript(() => {
      const ny = (i) => ({ index: i, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
      window.__pads = [ny(0), ny(1), null, null];
      navigator.getGamepads = () => window.__pads;
    });
    await page.goto(`http://localhost:${PORT}/#debug`);
    await page.waitForTimeout(2000);

    // Hjälpare för scenariot
    const h = {
      page,
      KNAPP,
      vanta: (ms) => page.waitForTimeout(ms),
      /** Håll ner en knapp på kontroll 0 eller 1 en stund. */
      tryck: async (pad, knapp, ms = 250) => {
        await page.evaluate(([p, k]) => { window.__pads[p].buttons[k] = { pressed: true, value: 1 }; }, [pad, knapp]);
        await page.waitForTimeout(ms);
        await page.evaluate(([p, k]) => { window.__pads[p].buttons[k] = { pressed: false, value: 0 }; }, [pad, knapp]);
        await page.waitForTimeout(150);
      },
      /** Ställ vänster spak på kontroll 0 eller 1 (x och y mellan -1 och 1). */
      spak: (pad, x, y) => page.evaluate(([p, sx, sy]) => { window.__pads[p].axes = [sx, sy, 0, 0]; }, [pad, x, y]),
      /** Spara en skärmbild. */
      bild: async () => {
        antal += 1;
        const fil = `skarmbilder/v${version}-${antal}.jpg`;
        await page.screenshot({ path: fil, type: 'jpeg', quality: 85 });
        console.log(fil);
      },
    };

    await scenario(h);
  } finally {
    await browser.close();
    server.kill();
  }
  if (fel.length) {
    console.error('Fel på sidan:\n' + fel.join('\n'));
    process.exit(1);
  }
}

// --- Scenariot: skriv om för varje version ------------------------------------
async function scenario(h) {
  await h.tryck(0, h.KNAPP.A); // spelare 1 går med
  await h.tryck(1, h.KNAPP.A); // spelare 2 går med
  await h.spak(0, -0.8, 0.6);
  await h.spak(1, 0.7, -0.5);
  await h.vanta(900);
  await h.spak(0, 0, 0);
  await h.spak(1, 0, 0);
  await h.tryck(0, h.KNAPP.A, 120); // hopp
  await h.bild();
}

main();
