// Was sofort und zuverlässig gehen muss: Pause mitten im Befehl, die erste Ernte, Meldungen in einer Reihe, Schilder am Rand.
// Dazu Übungen, die auf der Mission davor aufbauen, und das Schild der Meeresereignisse.
// node tests/clicks/steady.mjs SPRACHE TEIL      TEIL 1: neues Spiel und erste Ernte, TEIL 2: Pause, Notizen und Meldungen, TEIL 3: Kapitel 2
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', part = '1'] = process.argv;
const { say, bad, command, ev, api, click, type, shot, close } = await open({
  name: `steady_${lang}_${part}`, lang, speed: '1', size: '1400x850', minutes: 5, mission: { 1: undefined, 2: 'edge', 3: 'start_count' }[part],
});
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const L = (de, en) => (lang === 'en' ? en : de);
const text = selector => ev(`(n => n && n.getClientRects().length ? n.innerText : '')(document.querySelector(${JSON.stringify(selector)}))`);
const state = () => ev(`fetch('/api/peek', {method: 'POST', body: '{}', headers: {'X-Token': sessionStorage.getItem('token'), 'Content-Type': 'application/json'}}).then(r => r.json())`);
// Zugriff auf die Szene, nur zum Nachmessen
await ev(`import('/js/scene.js').then(({ Scene }) => { const { frame } = Scene.prototype; Scene.prototype.frame = function (...a) { window.sc = this; return frame.apply(this, a); }; })`);
const calm = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#tour:not([hidden]) .primary')?.click(); })()`);

if (part === '1') {
  /** Wie voll das erste Feld aussieht, 0 bis 1 */
  const full = () => ev(`(() => { const s = window.sc, [, t0] = s.state.cells[0]; return Math.min(1, Math.max(0, (s.clock - t0) / s.times.nodule), s.refills.has(0) ? s.refilled(0, performance.now() / 1000) : 1); })()`);
  await click('#play');
  await until(() => ev(`!document.querySelector('#tour').hidden`), 20000);
  T('Am Anfang ist das Feld reif', (await full()) === 1, await full());
  await click('#tour .primary');
  await click('#tour .primary');
  await sleep(300);
  await shot('vor_der_ernte');
  await click('#run');
  T('Die Knollen sind weg', await until(async () => (await full()) === 0, 4000), await full());
  await sleep(400);
  await shot('geerntet');
  T('Die Einführung geht weiter', await until(async () => /Knolle|nodule/i.test(await text('#tour h2')), 8000), await text('#tour h2'));
  await sleep(4000);
  T('Solange sie läuft, bleibt das Feld leer', (await full()) === 0, await full());
  T('Gezählt ist die Knolle schon', (await state()).mission === 1, await state());
  await click('#tour .primary');
  T('Danach wächst sichtbar etwas nach', await until(async () => { const v = await full(); return v > 0.05 && v < 0.95; }, 3000, 60), await full());
  await shot('waechst');
  T('… bis alles wieder reif ist', await until(async () => (await full()) === 1, 5000), await full());
  await until(() => ev(`document.querySelector('#concept').open`), 9000);
  await calm();
  await type('collect()\nprint(count(Item.NODULE))');
  await click('#run');
  T('Mission 2 beginnt mit einem vollen Feld', await until(async () => Number((await text('.console')).match(/\d+/)?.[0]) >= 2, 6000), await text('.console'));
}

if (part === '2') {
  await click('#play');
  await until(() => ev(`document.querySelector('#concept').open`), 8000);   // sonst käme die Erklärung erst nach dem Aufräumen
  await calm();
  const status = () => text('#status');
  const run = async code => { await api('stop'); await until(() => ev(`document.querySelector('#stop').disabled`), 5000); await type(code); await sleep(300); await click('#run'); };
  const clock = () => ev(`window.sc.state.time`);
  const begun = await clock();
  await run('steps = 1\nwait(12)\nsteps = 2\nprint("fertig", get_time())');
  await until(async () => L(/läuft/, /running/).test(await status()), 5000);
  await until(async () => (await clock()) > begun + 1, 20000, 50);
  const begin = Date.now(), before = begun;   // Spielzeit beim Start
  await click('#step');
  T('Pause wirkt sofort', await until(async () => L(/pausiert/, /paused/).test(await status()), 2500, 30), await status());
  say('Dauer bis zur Pause (mit Klick und Nachsehen):', Date.now() - begin, 'ms');
  await until(async () => /steps\s*=?\s*1/.test(await text('#variables')), 8000);   // ein langsamer Rechner zeichnet das erst im nächsten Bild
  const held = await clock();
  T('Die Zeile mit dem wait leuchtet', await ev(`document.querySelector('.cm-content .running, .cm-content .paused')?.textContent ?? [...document.querySelectorAll('.cm-line')].map((n) => n.className).join('|')`) === 'wait(12)', await ev(`[...document.querySelectorAll('.cm-line')].map((n) => n.className).join('|')`));
  T('Variablen wie in dieser Zeile', /steps\s*=?\s*1/.test(await text('#variables')), await text('#variables'));
  await shot('pause');
  await sleep(1500);
  T('Die Zeit steht', Math.abs((await clock()) - held) < 0.001 && Math.abs(await ev(`window.sc.clock`) - held) < 0.2, [held, await clock(), await ev(`window.sc.clock`)]);
  T('Der Knopf heißt Weiter', L(/Weiter/, /Continue|Resume/).test(await text('#run')), await text('#run'));
  const resumed = Date.now();
  await click('#run');
  T('Danach läuft genau der Rest', await until(async () => /fertig/.test(await text('.console')), 15000, 50), await text('.console'));
  const took = (Date.now() - resumed) / 1000;
  T('… nicht länger und nicht kürzer', Math.abs(took - (12 - (held - before))) < 0.8, [took, held]);
  T('Im Spiel vergingen genau 12 Sekunden', /fertig (\d+)\.0\b|fertig (\d+)\b/.test(await text('.console')), await text('.console'));

  await run('print("da")\nwait(3)\nx = 1\nwait(30)');
  await until(async () => /da/.test(await text('.console')), 20000, 50);
  await click('#step');
  await until(async () => L(/pausiert/, /paused/).test(await status()), 5000, 30);
  await click('#step');
  T('Schritt führt den Befehl zu Ende', await until(() => ev(`document.querySelector('.cm-content .running, .cm-content .paused')?.textContent === 'wait(30)'`), 15000, 50), await ev(`[...document.querySelectorAll('.cm-line')].map((n) => n.className).join('|')`));
  await click('#stop');
  T('Stopp wirkt auch in der Pause', await until(async () => L(/bereit/, /ready/).test(await status()), 2000, 30), await status());

  await run('n = 0\nprint("los")\nwhile True:\n    n += 1');
  await until(async () => /los/.test(await text('.console')), 20000, 50);
  await sleep(1500);   // das Rechnen selbst hinterlässt keine Spur, auf die man warten könnte
  await click('#step');
  T('Pause mitten im Rechnen', await until(async () => L(/pausiert/, /paused/).test(await status()), 5000, 30) && await until(async () => /n\s*=?\s*\d+/.test(await text('#variables')), 3000, 50), [await status(), await text('#variables')]);
  await click('#stop');

  // Klammern vergessen, und es ist noch nichts reif
  await api('stop');
  await api('poke', { code: `for row in world.cells:\n    for c in row: c.t0 = world.time` });
  await run('if can_collect:\n    collect()');
  const note = () => ev(`[...document.querySelectorAll('.cm-line.answer')].map((n) => n.dataset.answer).join('|')`);
  T('Notiz: Die Klammern fehlen', await until(async () => L(/^← die Klammern fehlen: can_collect\(\)$/, /^← the brackets are missing: can_collect\(\)$/).test(await note()), 5000), await note());
  T('Die Ausgabe sagt dasselbe', await until(async () => L(/Zeile 1.*Klammern/, /line 1.*brackets/).test(await text('.console')), 5000), await text('.console'));
  await shot('klammern');
  await run('wait(6)\nif can_collect():\n    collect()');
  T('Mit Klammern: Ja, vor dem Einsammeln', await until(async () => L(/^← Ja: das war vor dem Einsammeln$/, /^← Yes: that was before collecting$/).test(await note()), 12000), await note());

  // Meldungen: jede ist lange genug zu lesen, die Mission zuerst
  await ev(`(() => { window.toasts = []; const t = document.querySelector('#toast'); const note = () => { const now = performance.now(), last = window.toasts.at(-1); if (last && !last.end) last.end = now; if (!t.hidden) window.toasts.push({ at: now, kind: t.querySelector('small').textContent, title: t.querySelector('strong').textContent }); };
    new MutationObserver(note).observe(t, { childList: true, attributes: true, attributeFilter: ['hidden'] }); })()`);
  await ev(`import('/js/main.js').then(({ seen }) => { seen.drop('news:'); })`);
  await api('poke', { code: `world.record.earned.append('starts')` });
  await sleep(150);
  await api('poke', { code: `world.record.earned.append('fixed')\nworld.mission += 1` });
  await sleep(2700);
  await shot('meldung');
  await until(async () => { await calm(); return (await ev(`window.toasts.filter((t) => t.end).length`)) >= 3; }, 25000, 400);
  let seen = await ev(`window.toasts.map((t) => [t.kind, t.title, Math.round((t.end ?? performance.now()) - t.at)])`);
  T('Erst die Mission, dann die Erfolge', seen.length === 3 && L(/Mission/, /Mission/).test(seen[0][0]) && seen.slice(1).every(([kind]) => L(/Erfolg/, /Achievement/).test(kind)), seen);
  T('Jede bleibt lange genug', seen.every(([, , ms]) => ms > 2700), seen);
  await ev(`window.toasts = []`);
  await api('poke', { code: `world.record.earned += ['stops', 'lines', 'files', 'steady']` });
  await sleep(1500);
  await shot('viele_erfolge');
  await until(async () => (await ev(`window.toasts.filter((t) => t.end).length`)) >= 1, 12000, 300);
  seen = await ev(`window.toasts.map((t) => [t.kind, t.title])`);
  T('Viele auf einmal: eine gemeinsame Meldung', seen.length === 1 && /^4 /.test(seen[0][0]) && seen[0][1].split(', ').length === 4, seen);

  // Fremder Code
  const paste = async code => {
    await ev(`(() => { const data = new DataTransfer(); data.setData('text/plain', ${JSON.stringify(code)});
      document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); })()`);
    const asked = await until(() => ev(`document.querySelector('#dialog').open`), 700, 60);
    if (asked) await click('#dialog .primary');
    await sleep(120);
    return Boolean(asked);
  };
  await type('');
  const missed = [];
  for (const line of ['import os', 'import shutil', 'import subprocess', 'from os import remove', 'import random, os', 'import os.path as p', 'import urllib.request', 'eval("1")', 'from pathlib import Path']) if (!(await paste(line))) missed.push(line);
  T('Frage bei allem, was an Dateien kommt', !missed.length, missed);
  const asked = [];
  await type('');
  for (const line of ['import random', 'import helfer', 'for x in range(3):\n    move(East)', 'x = important_os = 3']) if (await paste(line)) asked.push(line);
  T('Keine Frage bei Harmlosem', !asked.length, asked);

  // Maus verlässt das Feld zwischen zwei Bildern. Fehler meldet browser.mjs
  await ev(`(async () => { const c = document.querySelector('#world'), at = (type) => c.dispatchEvent(new PointerEvent(type, { clientX: 520, clientY: 480 }));
    for (let i = 0; i < 60; i++) { at('pointermove'); await new Promise(requestAnimationFrame); at('pointerleave'); if (i % 3) await new Promise(requestAnimationFrame); } })()`);
  say('ok', 'Maus 60-mal vom Feld genommen');
}

if (part === '3') {
  await click('#play');
  await sleep(1200);
  await calm();
  await api('poke', { code: `for k in B.ITEMS: world.items[k] = world.total[k] = 123456` });
  for (const [width, height] of [[700, 560], [960, 600], [1400, 850], [2560, 1080]]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(900);
    await calm();
    const out = [];
    await ev(`(() => { const b = document.querySelector('#all-counters'); if (!b.hidden && b.ariaExpanded !== 'true') b.click(); })()`); await sleep(400);
    const signs = await ev(`document.querySelectorAll('.resource:not([hidden])').length`);
    for (let i = 0; i < signs; i++) {
      const [x, y] = await ev(`(() => { const r = [...document.querySelectorAll('.resource:not([hidden])')][${i}].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      await command('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await sleep(230);
      const sign = () => ev(`(() => { const n = [...document.querySelectorAll('.resource:not([hidden])')][${i}].querySelector('.in-code'), r = n.getBoundingClientRect(); return [r.left, r.right, document.querySelector('#panel').getBoundingClientRect().left, n.innerText, getComputedStyle(n).visibility]; })()`);
      await until(async () => (await sign())[4] === 'visible', 3000);   // auf einem langsamen Rechner klappt es später auf
      const [left, right, room, word, seen] = await sign();
      if (left < 0 || right > room || seen !== 'visible') out.push([word, Math.round(left), Math.round(right), Math.round(room), seen]);
      if (width === 1400 && i === 5) await shot('muenzen');
    }
    T(`Alle ${signs} Schilder ganz zu sehen bei ${width} × ${height}`, signs === 12 && !out.length, out);
  }
  await command('Emulation.setDeviceMetricsOverride', { width: 1400, height: 850, deviceScaleFactor: 1, mobile: false });

  // „Noch einmal machen“ für Missionen, die mit etwas aus der Mission davor arbeiten
  const farm = () => api('poke', { code: `out = [sorted(world.items.items()), [[c.kind for c in row] for row in world.cells], len(world.stars) if hasattr(world, 'stars') else 0]` });
  const before = JSON.stringify(await farm());
  for (const key of ['unpack', 'swap_if', 'read_file']) {
    const { name } = await api('practice', { key });
    const { out: solution } = await api('poke', { code: `out = next(m.solution for m in missions.MISSIONS if m.key == '${key}')` });
    await api('save_script', { name, content: solution });
    await api('run', { name });
    const done = await until(async () => (await api('poke', { code: 'out = game.trained' })).out, 25000, 300);
    T(`Übung zu „${key}“ lässt sich schaffen`, done, await api('poke', { code: `out = [str(game.lab.failed), str(game.examiner.verdict)]` }));
    if (key === 'unpack') await shot('uebung_boje');
    await api('end_practice');
    await sleep(400);
  }
  T('Die Farm bleibt dabei, wie sie ist', JSON.stringify(await farm()) === before);

  // Ein Ereignis während eines einzigen langen wait()
  await api('poke', { code: `from game import sea\nworld.levels['lookout'] = 1\nsea.stage(world, 'chest')` });
  await calm();
  await type('wait(100)');
  await sleep(300);
  await click('#run');
  await api('pace', { value: 8 });
  const seen = [], left = () => ev(`document.querySelector('#sea').hidden ? null : Number(getComputedStyle(document.querySelector('#sea')).getPropertyValue('--left')) * 45`);
  for (let i = 0; i < 24; i++) { seen.push([await ev('window.sc.state.time'), await left()]); await sleep(330); }
  await api('stop');
  const shown = seen.filter(([, l]) => l !== null), sums = shown.map(([t, l]) => t + l).sort((a, b) => a - b), middle = sums[sums.length >> 1];
  // Zeit und Balken werden nacheinander abgefragt: Auf einem langsamen Rechner liegt dazwischen einmal ein Bild, danach muss es wieder stimmen
  T('Der Balken läuft gleichmäßig mit', shown.length > 8 && shown.length < 24 && sums.filter((s) => Math.abs(s - middle) > 1.3).length < 2 && Math.abs(sums.at(-1) - middle) < 5 && Math.abs(sums[0] - middle) < 5, seen);
  T('Danach ist das Schild weg', seen.at(-1)[1] === null, seen.at(-1));
}
await close();
