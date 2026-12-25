// Bühne für Film und Bilder der README: fertige Spielstände und die Meisterfarm
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sleep, until } from './browser.mjs';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
// Ausgebaute Upgrades (siehe balance.py), volles Lager, keine Fenster mit Erklärungen
const PREPARE = `
import json, os, sys
sys.path.insert(0, sys.argv[1])
from game import balance, missions, world
from game.desktop import VERSION
data, levels = sys.argv[2], json.loads(sys.argv[3])
path = os.path.join(data, "save.json")
w = world.World.from_dict(json.load(open(path, encoding="utf-8")))
if levels is None:
    levels = {key: len(upgrade[3]) for key, upgrade in balance.UPGRADES.items()}
    w.mission, w.won_at, w.station_at = len(missions.MISSIONS), 40000, 80000
    w.items.update({item: 5_000_000 for item in w.items})
    w.items.update(ore=1_200_000, crystal=12_000_000)   # dann baut die Meisterfarm zuerst Bohrer, die ganze Flotte ist unterwegs
w.levels.update(levels)
w._resize(balance.SIZES[w.levels["size"]])
json.dump({"app": VERSION, "name": "Test", **w.to_dict()}, open(path, "w", encoding="utf-8"))
path = os.path.join(data, "settings.json")
settings = json.load(open(path, encoding="utf-8"))
json.dump({**settings, "experienced": True, "explain": False}, open(path, "w", encoding="utf-8"))
`;

// Feste Grafik: „Automatisch“ regelt beim Aufnehmen herunter, dann werden Bilder pixelig. Ultra ruckelt beim Filmen
export const SHARP = `try { localStorage.setItem('quality', 'high'); } catch {}`;
/** Blieb die Grafik während der Aufnahme auf „Hoch“ und in voller Auflösung? */
export async function sharp(ev, bad) {
  const [level, ratio] = await ev(`[document.querySelector('#quality').value, document.querySelector('#world').width / document.querySelector('#world').clientWidth]`);
  console.log('Grafik:', level, 'Auflösung:', ratio.toFixed(2));
  if (level !== 'high' || ratio < 0.99) bad('Die Grafik wurde beim Aufnehmen heruntergeregelt');
}

// Zeitlupe: Die Uhr der Seite geht so schnell, wie slowly() es sagt. So bleibt beim Filmen für jedes Bild genug Zeit
export const CLOCK = `(() => {
  const real = performance.now.bind(performance), next = window.requestAnimationFrame.bind(window), later = window.setTimeout.bind(window), again = window.setInterval.bind(window);
  let pace = 1, since = 0, at = 0;
  performance.now = () => at + (real() - since) * pace;
  window.requestAnimationFrame = (f) => next(() => f(performance.now()));
  window.setTimeout = (f, ms = 0, ...rest) => later(f, ms / pace, ...rest);
  window.setInterval = (f, ms = 0, ...rest) => again(f, ms / pace, ...rest);
  window.pace = (value) => { at = performance.now(); since = real(); pace = value; };
})();`;
/** Ab jetzt läuft alles times-mal langsamer: Seite, Animationen und das Spiel selbst. Braucht CLOCK in before */
export async function slowly({ command, ev, api }, times) {
  await command('Animation.enable');
  await command('Animation.setPlaybackRate', { playbackRate: 1 / times });
  await api('pace', { value: 1 / times });
  await ev(`pace(${1 / times})`);
}

/** Baut den Spielstand in data aus: Stufen einzelner Upgrades oder mit null alles. */
export const build = (data, levels) => execFileSync(process.env.PYTHON ?? 'python', ['-B', '-X', 'utf8', '-c', PREPARE, ROOT, data, JSON.stringify(levels)], { stdio: 'inherit' });

/** Die Meisterfarm ohne ihre deutschen Kommentare. */
export const masterFarm = lang => fs.readFileSync(path.join(ROOT, 'extras/meisterfarm.py'), 'utf8')
  .replace(/^ *""".*?"""\r?\n/gms, '').replace(/^ *#.*\n/gm, '').replace(/ *#.*$/gm, '').replace(/\n{2,}/g, '\n\n').trimStart()
  .replaceAll('ZIEL', lang === 'en' ? 'GOAL' : 'ZIEL');

/** Schließt Fenster wie „Das ist neu“ und die Erklärung der Mission. */
export async function closeWindows(ev) {
  await until(() => ev(`(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !d && document.body.classList.contains('wide') === false; })()`), 3000);
  await sleep(2500);
  await ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); const t = document.querySelector('#tour:not([hidden]) button'); t?.click(); })()`);
}
