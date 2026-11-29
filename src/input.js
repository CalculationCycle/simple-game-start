// Två spelarplatser. Handkontroller delas ut i den ordning de trycker på en knapp,
// och spelet minns mellan omladdningar vilken kontroll som är vem.
// Tangentbord är reserv: WASD-sidan för spelare 1, piltangenterna för spelare 2.
//
// pollInput() ger för varje spelare:
//   active, source ('pad' | 'keys' | null), x, y (vänster spak, -1..1),
//   a, b, xKnapp, yKnapp, lb, rb, lt, rt (0..1), start, back
import { NYCKEL } from './spel.js';

const DEADZONE = 0.15;

const KEYS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'Space', b: 'KeyQ', xKnapp: 'KeyR', yKnapp: 'KeyF', lb: 'KeyZ', rb: 'KeyX', back: 'KeyM' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'Enter', b: 'Backspace', xKnapp: 'KeyL', yKnapp: 'KeyP', lb: 'Comma', rb: 'Period', back: 'KeyB' },
];

const held = new Set();
addEventListener('keydown', (e) => {
  held.add(e.code);
  if (KEYS.some((k) => Object.values(k).includes(e.code))) e.preventDefault();
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());

const padOfSlot = [null, null];
const keysJoined = [false, false];
const SAVED = `${NYCKEL}-kontroller`;
let remembered = [null, null];
try { remembered = JSON.parse(localStorage.getItem(SAVED)) ?? remembered; } catch { /* inget sparat */ }

function livePads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  return Array.from(pads).filter((p) => p && p.connected);
}

const axis = (v = 0) => (Math.abs(v) < DEADZONE ? 0 : (v - Math.sign(v) * DEADZONE) / (1 - DEADZONE));

export function pollInput() {
  const pads = livePads();
  for (let s = 0; s < 2; s++) {
    if (padOfSlot[s] !== null && !pads.some((p) => p.index === padOfSlot[s])) padOfSlot[s] = null;
  }
  for (const pad of pads) {
    if (padOfSlot.includes(pad.index) || !pad.buttons.some((b) => b.pressed)) continue;
    // Samma kontroll hamnar på samma plats som förra gången, om den platsen är ledig.
    const before = remembered.indexOf(pad.index);
    const free = before !== -1 && padOfSlot[before] === null ? before : padOfSlot.indexOf(null);
    if (free === -1) continue;
    padOfSlot[free] = pad.index;
    remembered = remembered.map((i) => (i === pad.index ? null : i));
    remembered[free] = pad.index;
    try { localStorage.setItem(SAVED, JSON.stringify(remembered)); } catch { /* privat läge */ }
  }

  return [0, 1].map((s) => {
    const out = { active: false, source: null, x: 0, y: 0, a: false, b: false, xKnapp: false, yKnapp: false, lb: false, rb: false, lt: 0, rt: 0, start: false, back: false, nonStandard: false };

    const pad = pads.find((p) => p.index === padOfSlot[s]);
    if (pad) {
      const b = (i) => !!pad.buttons[i]?.pressed;
      out.source = 'pad';
      out.nonStandard = pad.mapping !== 'standard';
      out.x = b(14) ? -1 : b(15) ? 1 : axis(pad.axes[0]);
      out.y = b(12) ? -1 : b(13) ? 1 : axis(pad.axes[1]);
      Object.assign(out, { a: b(0), b: b(1), xKnapp: b(2), yKnapp: b(3), lb: b(4), rb: b(5), start: b(9), back: b(8) });
      out.lt = pad.buttons[6]?.value ?? 0;
      out.rt = pad.buttons[7]?.value ?? 0;
    }

    const k = KEYS[s];
    const on = (name) => held.has(k[name]);
    if (Object.values(k).some((code) => held.has(code))) keysJoined[s] = true;
    if (keysJoined[s]) {
      out.source ??= 'keys';
      const kx = (on('right') ? 1 : 0) - (on('left') ? 1 : 0), ky = (on('down') ? 1 : 0) - (on('up') ? 1 : 0);
      if (kx) out.x = kx;
      if (ky) out.y = ky;
      for (const name of ['a', 'b', 'xKnapp', 'yKnapp', 'lb', 'rb', 'back']) out[name] ||= on(name);
    }
    out.active = out.source !== null;
    return out;
  });
}

/** Sant om någon knapp på någon handkontroll är nedtryckt (till exempel för att väcka ljud). */
export function anyPadButton() {
  return livePads().some((p) => p.buttons.some((b) => b.pressed));
}

/** Sant när Back + Start hålls in på någon handkontroll (laddar om sidan). */
export function reloadHeld() {
  return livePads().some((p) => p.buttons[8]?.pressed && p.buttons[9]?.pressed);
}
