// Der Umzug an Tag 9: Im kleinen Boot gehen die Lichter aus, in der Zentrale der Meridian gehen sie nacheinander an.
// Getauscht wird nur das Material (siehe :root.skiff in surfaces.css), jeder Knopf bleibt an seinem Platz.
import { tr } from './lang.js';

/** Was nacheinander angeht: Stelle, wann in ms, Ton */
const LIGHTS = [['#deck', 0, 1], ['#seep', 330, 0.92], ['#mission', 640, 1.06], ['#editor', 900, 0.97], ['.controls', 1120, 1.1]];
const DARK = 1150, LAST = 2100;   // so lange ist es dunkel, so lange dauert das Angehen
const root = document.documentElement;

/** Die Bilder der anderen Zentrale vorher holen, sonst fehlen sie beim Angehen */
const ready = () => Promise.all([...getComputedStyle(root)].filter((name) => name.startsWith('--i-')).map((name) => {
  const file = getComputedStyle(root).getPropertyValue(name).match(/url\("?(.*?)"?\)/)?.[1];
  if (!file) return null;
  const image = new Image();
  image.src = new URL(file, new URL('surfaces.css', document.baseURI));
  return image.decode().catch(() => null);
}));

/** Sofort umziehen, ohne Licht aus */
export const dress = (small) => root.classList.toggle('skiff', small);

/** small: ins kleine Boot zurück. sound: { off(), on(Tonhöhe) }. dark: Es ist schon dunkel, der Film (boarding.js) ging gerade zu Ende. Erfüllt sich, wenn wieder alles hell ist. Klick oder Taste überspringt */
export async function move(small, { calm = false, sound = null, dark = false } = {}) {
  if (root.classList.contains('skiff') === small) return;
  const box = Object.assign(document.createElement('div'), { id: 'blackout', className: `${calm ? 'calm' : ''} ${dark ? 'dark' : ''}` }), sign = document.createElement('p');
  sign.setAttribute('role', 'status');
  if (!dark) sign.textContent = small ? tr('Zurück im kleinen Boot', 'Back in the small boat') : tr('Tag 9. Umzug in die Meridian', 'Day 9. Moving into the Meridian');
  const parts = LIGHTS.map(([place, at, pitch]) => {
    const { left, top, width, height } = document.querySelector(place).getBoundingClientRect(), part = document.createElement('i');
    Object.assign(part.style, { left: `${left - 40}px`, top: `${top - 40}px`, width: `${width + 80}px`, height: `${height + 80}px`, animationDelay: `${at}ms` });
    return { part, at, pitch };
  });
  box.append(sign);
  document.body.append(box);
  let skip;
  const skipped = new Promise((done) => { skip = () => { box.dataset.skipped = ''; done(); }; }), wait = (ms) => Promise.race([skipped, new Promise((done) => setTimeout(done, ms))]);
  box.onpointerdown = skip;
  addEventListener('keydown', skip, { capture: true });
  if (!calm && !dark) sound?.off();
  await wait(dark ? 60 : calm ? 420 : 620);
  dress(small);
  await Promise.all([ready(), wait(dark ? 250 : calm ? 900 : DARK)]);
  if (!('skipped' in box.dataset)) {
    if (!calm) box.append(...parts.map(({ part }) => part));
    box.classList.add('light');
    if (!calm) for (const { at, pitch } of parts) setTimeout(() => { if (box.isConnected) sound?.on(pitch); }, at);
    await wait(calm ? 700 : LAST);
  }
  removeEventListener('keydown', skip, { capture: true });
  box.remove();
}
