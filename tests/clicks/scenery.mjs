// „Tiefsee“ auswählen: Nachfrage, Laden mit Anzeige, Abbrechen, kaputtes Paket, fertig, wieder löschen.
// node tests/clicks/scenery.mjs de [Größe]
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import http from 'node:http';
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', size = '1400x850'] = process.argv;

// Ein winziges Paket, das genauso gebaut ist wie das echte, vom eigenen Rechner und langsam ausgeliefert
const pack = execFileSync(process.env.PYTHON ?? 'python', ['-c', `
import io, os, sys, tarfile
out = io.BytesIO()
with tarfile.open(fileobj=out, mode='w:xz') as t:
    for name, body in (('models.json', b'{}'), ('noise.bin', os.urandom(1500000))):
        entry = tarfile.TarInfo(name); entry.size = len(body); t.addfile(entry, io.BytesIO(body))
sys.stdout.buffer.write(out.getvalue())`], { maxBuffer: 1 << 24 });
let mode = 'slow';
const web = http.createServer(async (_, answer) => {
  const body = mode === 'broken' ? Buffer.alloc(pack.length, 7) : pack, step = i => (mode !== 'slow' ? 400000 : i < body.length * 0.4 ? 9000 : 300);   // langsam heißt: ab 40 % tröpfelt es nur noch. So ist es nie fertig, bevor jemand abbricht
  for (let i = 0; i < body.length && !answer.destroyed; i += step(i)) { answer.write(body.subarray(i, i + step(i))); await sleep(100); }
  answer.end();
}).listen(0, '127.0.0.1');
await new Promise(done => web.on('listening', done));
process.env.WHILE_SUBMERGED_SCENERY = `http://127.0.0.1:${web.address().port}`;
process.env.SCENERY_TEST = `test.tar.xz ${pack.length} ${crypto.createHash('sha256').update(pack).digest('hex')}`;

const { ev, click, shot, say, bad, close } = await open({ name: `scenery_${lang}_${size}`, lang, speed: '1', size, minutes: 6 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = s => ev(`document.querySelector(${JSON.stringify(s)})?.innerText ?? ''`), shown = s => ev(`document.querySelector(${JSON.stringify(s)}).checkVisibility()`);
const choose = name => ev(`(() => { const s = document.querySelector('#quality'); s.value = '${name}'; s.dispatchEvent(new Event('change')); })()`);
await until(() => shown('#play'), 30000);
T('Ohne Paket ist nichts vom Laden zu sehen', !(await shown('#scenery')));
await ev(`document.querySelector('#start-photo').click()`);
T('Im Fotomodus geht ein einzelnes Foto', await until(() => shown('#photo-long'), 5000));
await sleep(700);
await click('#photo-long');
T('Auch dort wird zuerst nach dem Paket gefragt', await until(async () => /(jeder Rechner|Any computer)/.test(await text('#dialog')), 5000), await text('#dialog'));
await sleep(400);
await shot('foto');
await click('#dialog [data-cancel]');
await click('#photo-close');
await sleep(900);
await ev(`document.querySelector('#menu').hidden = false`);
await choose('beyond');
T('Erst wird gefragt', await until(() => ev(`document.querySelector('#dialog').open`), 5000));
T('Die Größe steht dabei', /2 MB/.test(await text('#dialog')), await text('#dialog'));
await sleep(400);
await shot('frage');
await click('#dialog [data-cancel]');
T('Nein: Es bleibt alles, wie es war', await until(async () => !(await shown('#scenery')) && (await ev(`document.querySelector('#quality').value`)) !== 'beyond', 3000));
await choose('beyond');
await until(() => ev(`document.querySelector('#dialog').open`), 5000);
await click('#dialog .primary');
T('Der Ladebildschirm sagt, was fehlt', await until(async () => (await shown('#supply')) && /zusätzliche Ressourcen|additional resources/.test(await text('#supply')), 5000), await text('#supply'));
T('Und wie weit es ist', await until(async () => /[012] (von|of) 2 MB/.test(await text('#supply .supply-note')) && (await ev(`document.querySelector('#supply progress').value`)) > 0.1, 20000), await text('#supply'));
T('Der Ladebildschirm passt ins Fenster', await ev(`(() => { const s = document.querySelector('#supply'); return s.scrollWidth <= s.clientWidth && s.scrollHeight <= s.clientHeight; })()`));
await sleep(300); await shot('ladebildschirm');
await click('#supply .primary');
T('Weiterspielen schließt ihn, es lädt weiter', await until(async () => !(await shown('#supply')) && (await shown('#scenery')), 3000));
T('Es lädt, und man sieht wie weit', await until(async () => /[01] (von|of) 2 MB/.test(await text('#scenery')) && (await ev(`document.querySelector('#scenery progress').value`)) > 0.1, 20000), await text('#scenery'));
T('Solange bleibt die alte Stufe', (await ev(`document.querySelector('#quality').value`)) !== 'beyond');
await shot('laden');
await click('#scenery button');
T('Abbrechen', await until(async () => !(await shown('#scenery')), 10000), await text('#scenery'));
mode = 'broken';
await choose('beyond');
await until(() => ev(`document.querySelector('#dialog').open`), 5000);
await click('#dialog .primary');
T('Kaputt angekommen: Es sagt Bescheid', await until(async () => /beschädigt|damaged/.test(await text('#supply')), 20000), await text('#supply'));
await shot('kaputt');
mode = 'fast';
await ev(`import('/js/scene.js').then(({ Scene }) => { Scene.prototype.setQuality = (name) => { window.picked = name; }; })`);   // das kleine Paket hat keine Bilder
await click('#supply .primary');
T('Noch einmal: Danach ist die Stufe da', await until(() => ev(`window.picked === 'beyond' && document.querySelector('#quality').value === 'beyond'`), 20000), await text('#scenery'));
T('Danach geht der Ladebildschirm von selbst zu', await until(async () => !(await shown('#supply')), 5000));
T('Es lässt sich wieder löschen', await until(async () => /geladen|installed/.test(await text('#scenery')), 5000), await text('#scenery'));
await shot('fertig');
await click('#scenery button');
await until(() => ev(`document.querySelector('#dialog').open`), 5000);
await click('#dialog .primary');
T('Gelöscht, und es geht mit „Ultra“ weiter', await until(async () => !(await shown('#scenery')) && (await ev(`window.picked`)) === 'ultra', 10000), await text('#scenery'));
web.close();
await close();
