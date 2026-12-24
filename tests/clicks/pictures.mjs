// Nimmt die Bilder für README und Webseite neu auf: node tests/clicks/pictures.mjs de|en   (braucht Grafikkarte)
// docs/explain, help, upgrades, farm (1600x900), social (1280x640, Vorschau beim Teilen von Links) und hero (Titelbild der Webseite)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, sleep, until } from './browser.mjs';
import { build, closeWindows, masterFarm, ROOT, SHARP } from './stage.mjs';

const lang = process.argv[2] ?? 'en', only = process.argv[3];
if (!only) {
  for (const part of ['learn', 'farm', 'social']) execFileSync(process.execPath, [fileURLToPath(import.meta.url), lang, part], { stdio: 'inherit' });
  process.exit();
}
const { command, ev, click, type, bad, close } = await open({
  name: `pictures_${lang}_${only}`, lang, speed: '1', minutes: 4, before: SHARP,
  mission: only === 'learn' ? 'compare' : 'station', size: only === 'social' ? '1280x640' : '1600x900',
  prepare: data => only !== 'learn' && build(data, null),
});
const save = async (name, quality = 88) => {
  const { data } = await command('Page.captureScreenshot', { format: 'jpeg', quality });
  fs.writeFileSync(path.join(ROOT, `docs/${name}-${lang}.jpg`), Buffer.from(data, 'base64'));
};
const wait = async (what, check) => (await until(() => ev(check), 8000)) || bad('Kommt nicht:', what);

if (only === 'learn') {
  await click('#play');
  await wait('Erklärung', `document.querySelector('#concept').open`);
  await sleep(2500);
  await click('#concept .dialog-buttons .primary');   // davor steht das Logbuch
  await wait('Muster', `Boolean(document.querySelector('#concept .how')?.offsetParent)`);
  await sleep(1200);
  await save('explain');
  await closeWindows(ev);
  await type('while True\n    collect()\n    move(North)');
  await sleep(800);
  await click('#open-coach');
  await wait('Hilfe', `document.querySelector('.coach-body').children.length > 0`);
  await sleep(1500);
  await save('help');
  await click('#open-coach');
  await sleep(600);
  await click('#open-upgrades');
  await sleep(2500);
  await save('upgrades');
} else {
  await click('#play');
  await closeWindows(ev);
  await type(masterFarm(lang));
  await sleep(300);
  await ev(`document.querySelector('.cm-scroller').scrollTop = 0`);
  await sleep(800);
  await click('#run');
  await sleep(40000);
  // Keine Ziffer mitten im Drehen
  await ev(`Element.prototype.animate = () => ({ finished: Promise.resolve() })`);
  await sleep(500);
  if (only === 'farm') await save('farm');
}
if (only === 'social') {
  await click('#open-menu');
  await sleep(500);
  await click('#to-start');
  await sleep(500);
  // Hauptmenü ohne Knöpfe, dafür mit einem Satz, was das Spiel ist
  await ev(`(() => { const main = document.querySelector('#start'), line = main.querySelector('h1').nextElementSibling;
    for (const e of [...main.children]) if (e !== line && e.tagName !== 'H1') e.style.display = 'none';
    line.textContent = ${JSON.stringify(lang === 'de' ? 'Lerne programmieren, mit echtem Python' : 'Learn to program, with real Python')};
    line.style.fontSize = '30px'; })()`);
  await sleep(6000);
  await save('social');
  if (lang === 'en') {   // dieselbe Aussicht ohne Schrift: Titelbild der Webseite
    await command('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await ev(`document.querySelector('#start').style.visibility = 'hidden'`);
    await sleep(3000);
    const { data } = await command('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    fs.writeFileSync(path.join(ROOT, 'docs/hero.jpg'), Buffer.from(data, 'base64'));
  }
}
close();
