// Startet das Spiel und einen unsichtbaren Edge und bedient beides mit echter Maus und Tastatur.
// Protokoll und Bilder landen in tests/results/NAME/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PYTHON = process.env.PYTHON ?? 'python';
const EDGE = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]
  .map(folder => path.join(folder ?? '', 'Microsoft/Edge/Application/msedge.exe'))
  .find(file => fs.existsSync(file));

export const sleep = ms => new Promise(done => setTimeout(done, ms));

// Wartet, bis check() etwas liefert, höchstens ms. Die Rechner bei GitHub sind manchmal minutenlang bis zu fünfmal langsamer.
// Braucht eine Abfrage deshalb ungewöhnlich lange, zählt sie nur zum Teil. Antwortet alles normal, gilt die Grenze genau.
export async function until(check, ms, step = 150) {
  const last = Date.now() + ms * 8;
  for (let spent = 0; ;) {
    const begin = Date.now(), value = await check();
    if (value) return value;
    if (spent > ms || Date.now() > last) return null;
    await sleep(step);
    spent += Math.min(Date.now() - begin, step + 100);
  }
}

export async function open({ name, lang, mission, speed, size = '1400x850', minutes, before, prepare, asked = 'end', film = false }) {
  const [width, height] = size.split('x').map(Number);
  const results = path.join(HERE, '../results', name),
    data = fs.mkdtempSync(path.join(os.tmpdir(), 'submerged-'));
  fs.rmSync(results, { recursive: true, force: true });
  fs.mkdirSync(results, { recursive: true });
  let problems = 0,
    closing = false;
  const say = (...words) => {
    const line = words.join(' ');
    console.log(line);
    fs.appendFileSync(path.join(results, 'log.txt'), line + '\n');
  };
  const bad = (...words) => {
    problems++;
    say('FEHLER', ...words);
  };

  const script = [...['-B', '-X', 'utf8'], path.join(HERE, 'server.py')];
  execFileSync(PYTHON, [...script, 'save', data, lang, ...(mission === undefined ? [] : [mission])], { stdio: 'inherit' });
  prepare?.(data);
  const server = spawn(PYTHON, [...script, 'run', speed], { env: { ...process.env, SUBMERGED_DATA: data } });
  let url = '';
  server.stdout.on('data', text => (url += text));
  server.stderr.on('data', text => bad('Server:', text));
  server.on('exit', code => closing || bad('Server beendet', code));
  const browser = spawn(
    EDGE,
    [
      '--headless=new',
      ...(process.env.NO_GPU || process.env.SOFT_GPU ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu']),
      '--remote-debugging-port=0',
      `--user-data-dir=${path.join(data, 'edge')}`,
      `--window-size=${width},${height}`,
      '--mute-audio',
      '--no-first-run',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  /** Beendet Spiel und Browser, danach kann es im selben Ablauf weitergehen */
  async function stop() {
    clearTimeout(limit);
    closing = true;
    if (socket) command('Browser.close');
    await sleep(1000);
    for (const { pid } of [browser, server])
      try {
        execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore' });
      } catch {}
    try {
      fs.rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    } catch {}
    say(problems ? `${problems} FEHLER` : 'ALLES OK');
    return problems;
  }
  async function close() {
    process.exit((await stop()) ? 1 : 0);
  }
  let socket,
    id = 0;
  const waiting = {};
  /** Eigene Zuhörer für Ereignisse des Browsers: heard['Page.screencastFrame'] = (params) => … */
  const heard = {};
  const limit = setTimeout(async () => {
    bad('Zeit um');
    if (socket) await Promise.race([shot('zeit_um'), sleep(5000)]);
    close();
  }, minutes * 60000 * (process.env.CI ? 3 : 1));
  process.on('unhandledRejection', error => {
    bad(error?.stack ?? error);
    close();
  });
  process.on('uncaughtException', error => {
    bad(error?.stack ?? error);
    close();
  });

  const ports = path.join(data, 'edge/DevToolsActivePort');
  const target = await until(async () => {
    try {
      const port = fs.readFileSync(ports, 'utf8').split('\n')[0];
      return (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(page => page.type === 'page');
    } catch {}
  }, 60000);
  if (!target || !(await until(() => url.includes('\n'), 30000))) {
    bad(target ? 'Spiel startet nicht' : 'Browser startet nicht');
    return close();
  }
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(done => (socket.onopen = done));
  // 400 ist die normale Antwort auf falsche Eingaben, etwa einen doppelten Dateinamen. Testrechner haben oft keine Soundkarte.
  socket.onmessage = event => {
    const m = JSON.parse(event.data);
    if (m.id) waiting[m.id]?.(m.result ?? {});
    else if (heard[m.method]) heard[m.method](m.params);
    else if (m.method === 'Runtime.exceptionThrown') bad('JavaScript', JSON.stringify(m.params.exceptionDetails).slice(0, 400));
    else if (
      m.method === 'Log.entryAdded' &&
      m.params.entry.level === 'error' &&
      !/status of 400|AudioContext encountered an error/.test(m.params.entry.text)
    )
      bad('Konsole', m.params.entry.text, m.params.entry.url);
  };

  const command = (method, params = {}) =>
    new Promise(done => {
      waiting[++id] = done;
      socket.send(JSON.stringify({ id, method, params }));
    });
  // Ob ein Fenster auf den Bildschirm passt, sieht man erst, wenn es ganz aufgegangen ist
  const opening = `[...document.querySelectorAll('dialog[open]')].some((d) => d.getAnimations().some((a) => a.playState === 'running' && a.timeline === document.timeline && a.effect.getComputedTiming().endTime !== Infinity))`;
  const ev = async expression => {
    if (expression.includes('innerHeight')) await until(async () => !(await command('Runtime.evaluate', { expression: opening, returnByValue: true })).result?.value, 2000, 50);
    const { result, exceptionDetails } = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) bad('Auswertung', expression.slice(0, 80), exceptionDetails.exception?.description?.slice(0, 200));
    return result?.value;
  };
  const api = (name, body = {}) =>
    ev(`fetch('/api/${name}', {method: 'POST', body: JSON.stringify(${JSON.stringify(body)}),
    headers: {'X-Token': sessionStorage.getItem('token'), 'Content-Type': 'application/json'}}).then(r => r.json())`);
  // Klickt nur, was ein Mensch auch treffen würde: sichtbar, eingeschaltet, nicht verdeckt.
  // settled(): Hat sich der Klick inzwischen erledigt? Dann ist es kein Fehler, wenn er nicht mehr geht
  // Geht ein Fenster gerade erst auf, bewegt sich der Knopf noch und der Klick ginge daneben.
  // Der weiche Rand an Listen zählt nicht: Er hängt am Rollen und nicht an der Zeit, läuft also immer
  const still = selector => until(() => ev(`(() => { const b = document.querySelector(${JSON.stringify(selector)});
    return !b || !document.getAnimations().some((a) => a.playState === 'running' && a.timeline === document.timeline && a.effect.getComputedTiming().endTime !== Infinity && a.effect.target?.contains(b)); })()`), 2000);
  const skipFilm = async (patience = 0) => {
    if (film || !(await until(() => ev(`document.querySelector('#prologue')?.hidden === false`), patience))) return;
    await ev(`document.querySelector('#skip').click()`);
    if (!(await until(() => ev(`document.querySelector('#prologue').hidden`), 20000))) bad('Der Film lässt sich nicht überspringen');
  };
  const click = async (selector, settled) => {
    await still(selector);
    const spot = await ev(`(() => {
      const b = document.querySelector(${JSON.stringify(selector)});
      if (!b) return 'fehlt';
      b.scrollIntoView({block: 'nearest', inline: 'nearest'});
      if (b.disabled) return 'ausgeschaltet';
      const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y);
      return b.contains(hit) ? [x, y] : 'verdeckt von ' + (hit && (hit.id || hit.className || hit.tagName));
    })()`);
    if (!Array.isArray(spot)) {
      if (await settled?.()) return false;
      bad('nicht klickbar:', selector, spot);
      return false;
    }
    for (const type of ['mousePressed', 'mouseReleased'])
      await command('Input.dispatchMouseEvent', { type, x: spot[0], y: spot[1], button: 'left', buttons: 1, clickCount: 1 });
    // Ein ganz neues Spiel beginnt mit dem Film. Den prüft opening.mjs, alle anderen überspringen ihn
    if (selector === '#play') await skipFilm();
    return true;
  };
  const type = async text => {
    await ev(`document.querySelector('.cm-content').focus()`);
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'a',
      code: 'KeyA',
      windowsVirtualKeyCode: 65,
      modifiers: 2,
      commands: ['selectAll'],
    });
    await command('Input.insertText', { text });
  };
  const shot = async title => {
    if (process.env.NO_GPU)
      await ev(
        // Nach einem Ruckler macht das Spiel eine Pause, bevor es wieder zeichnet. Erst wenn ein ganzes Bild da ist, wird fotografiert
        `new Promise(done => { window.drawing = true; window.drawn = 0; let left = 90, after = 2; const next = () => (left-- && (!window.drawn || after--) ? requestAnimationFrame(next) : done()); next(); })`,
      );
    const { data: picture } = await command('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
    if (process.env.NO_GPU) await ev('window.drawing = false');
    if (picture) fs.writeFileSync(path.join(results, `${title}.jpg`), Buffer.from(picture, 'base64'));
    return picture;
  };
  /** Wie hell der linke Rand eines Bildes ist, 0 bis 255. Dort liegt nie ein Fenster, nur die 3D-Welt. Ein schwarzes Bild meldet sonst kein Test */
  const light = picture => ev(`(async () => { const map = await createImageBitmap(new Blob([Uint8Array.from(atob('${picture}'), (c) => c.charCodeAt(0))])), n = 24, c = new OffscreenCanvas(n, n).getContext('2d');
    c.drawImage(map, 0, 0, map.width * 0.15, map.height, 0, 0, n, n); return c.getImageData(0, 0, n, n).data.reduce((sum, v, i) => sum + (i % 4 < 3 ? v : 0), 0) / n / n / 3; })()`);
  const ready = () => until(() => ev(`document.querySelector('#play')?.disabled === false`), 60000);
  /** fresh: Danach beginnt ein ganz neues Spiel, also ohne Klick mit dem Film */
  const reloaded = async (action, fresh = false) => {
    await ev('window.old = 1');
    await action();
    const back = await until(() => ev(`!window.old && document.querySelector('#play')?.disabled === false`), 60000);
    await skipFilm(fresh ? 30000 : 400);
    return back;
  };

  for (const area of ['Runtime', 'Log', 'Page']) await command(`${area}.enable`);
  await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  // Ohne Grafikkarte rechnet der Prozessor jedes 3D-Bild und bremst alles aus. Deshalb zeichnet er nur für Bilder (shot).
  if (process.env.NO_GPU) {
    const source = `(() => {
      const kinds = WebGL2RenderingContext.prototype;
      for (const name of ['drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const draw = kinds[name];
        kinds[name] = function (...values) { if (window.drawing) { window.drawn++; draw.apply(this, values); } };
      }
    })()`;
    await command('Page.addScriptToEvaluateOnNewDocument', { source });
  }
  // Die einmalige Frage nach Feedback käme sonst irgendwann mitten in einen Test
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.getItem('asked') ?? localStorage.setItem('asked', '${asked}'); } catch {}` });
  if (before) await command('Page.addScriptToEvaluateOnNewDocument', { source: before });
  await command('Page.navigate', { url: url.trim() });
  if (!(await ready())) bad('Hauptmenü wird nicht fertig');
  // SLOW=10 spielt einen überlasteten Testrechner nach
  if (process.env.SLOW) await command('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) });
  say(
    'Grafik:',
    await ev(`(() => { const gl = document.createElement('canvas').getContext('webgl2');
    return gl && gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER); })()`),
  );
  return { data, width, height, say, bad, command, heard, ev, api, click, type, shot, light, reloaded, close, stop };
}
