// Verbindet Server, 3D-Szene, Editor und Anzeigen.
import { Sound } from './audio.js';
import { Coach, prose } from './coach.js';
import { ConceptWindow } from './concept.js';
import { DeveloperBar } from './developer.js';
import { Editor } from './editor.js';
import { Ending } from './ending.js';
import { locale, setLanguage, tr } from './lang.js';
import { openEarlier, openHeadStart, openToolbox } from './headstart.js';
import { badge } from './badges.js';
import { swingCover, turnPage } from './leaf.js';
import { drawing, Pages } from './book.js';
import { bars, FreePlay } from './freeplay.js';
import { showProjects } from './projects.js';
import { showTakeaway } from './takeaway.js';
import { nameOf, Voice } from './voice.js';
import { dress, move } from './moving.js';
import { LAMPS, LookWindow, allowed, unlockedAt } from './look.js';
import { Riddles } from './riddles.js';
import { Played, sinceText } from './played.js';
import { duration as spell, Progress } from './progress.js';
import { Scene } from './scene.js';
import { expose, SHOTS } from './exposure.js';
import { Search } from './search.js';
import { Sights, covered } from './sights.js';
import { Tour } from './tour.js';

const $ = (selector) => document.querySelector(selector);
/** Nur schreiben, was sich ändert: Sonst melden Vorlese-Programme jedes Mal etwas Neues, und der Browser rechnet umsonst neu */
const put = (node, name, value) => { if (node[name] !== value) node[name] = value; };
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const icon = (path) => {
  const holder = document.createElement('div');
  holder.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  return holder.firstChild;
};
const number = (n) => Math.round(n).toLocaleString(locale());
/** Große Zahlen dort, wo wenig Platz ist: 1,2 Mio. */
const short = (n) => (n < 1e6 ? number(n) : `${(Math.floor(n / 1e5) / 10).toLocaleString(locale())} ${tr('Mio.', 'M')}`);
const store = {
  get: (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* dann eben nicht merken */ } },
};

// Was dieser Spielstand schon gezeigt hat: Einführung, Hinweise, Erklärungen, Logbuch, weggelegte Rätsel. Steht in seiner desk.json, siehe game/desk.py
const seen = {
  has: (name) => game.desk.seen.includes(name),
  add: (...names) => seen.keep([...game.desk.seen, ...names.filter((name) => !seen.has(name))]),
  drop: (...starts) => seen.keep(game.desk.seen.filter((name) => !starts.some((start) => name.startsWith(start)))),
  keep: (list) => {
    if (String(list) === String(game.desk.seen)) return;
    game.desk.seen = list;
    guard(() => api('desk', { seen: list }))();
  },
};

export { seen };   // für die Klicktests

const ICONS = {
  nodule: 'M9 4l5 1 3 4-2 5-6 1-4-4 1-5zM16 14l4 1 1 4-3 2-4-2v-3zM6 17l3 1v3l-3 1-2-2z',
  ore: 'M4 15l4-8h8l4 8-4 4H8zM8 7l4 8 4-8M4 15h16M12 15v4',
  crystal: 'M12 2l5 7-3 13h-4L7 9zM7 9h10M12 2v20',
  data: 'M4 18v-4M9 18V9M14 18V5M19 18v-7',
  relic: 'M8 3h8l-1 5c3 2 4 4 4 7 0 4-3 6-7 6s-7-2-7-6c0-3 1-5 4-7zM6 13h12',
  drive: 'M12 12c0-5 3-8 5-7s1 5-5 7c5 0 8 3 7 5s-5 1-7-5c0 5-3 8-5 7s-1-5 5-7c-5 0-8-3-7-5s5-1 7 5z',
  speed: 'M4 5l7 7-7 7M12 5l7 7-7 7', size: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M9 9h6v6H9z',
  nodules: 'M12 3v6M12 9c-5 0-7 3-6 8l3 3M12 9c5 0 7 3 6 8l-3 3', drills: 'M7 3h10v5H7zM8 8l8 3-7 3 6 3-3 4M9 8l3 13',
  crystals: 'M9 3l4 6-2 12H7L5 9zM16 9l3 4-1 8h-4', beacons: 'M12 10v11M8 21h8M8.500 13a5 5 0 010-7M15.500 13a5 5 0 000-7M5.500 16a9 9 0 010-13M18.500 16a9 9 0 000-13',
  sonar: 'M12 12l6-6M12 3a9 9 0 109 9M12 8a4 4 0 104 4', fleet: 'M3 8h8l3 2-3 2H3zM9 16h8l4 2-4 2H9z',
  surface: 'M12 20V5M6 11l6-6 6 6M3 21c3-2 6-2 9 0s6 2 9 0',
  pearl: 'M12 5a7 7 0 100 14 7 7 0 000-14M9 10a4 4 0 013-2', coin: 'M12 3a9 9 0 100 18 9 9 0 000-18M12 7v10M9 9.500h4.500a1.500 1.500 0 010 5H9',
  alloy: 'M3 17l3-8h12l3 8zM6 9l3 8M18 9l-3 8', glass: 'M5 4h14v16H5zM8 13l6-6M8 17l8-8',
  circuit: 'M7 7h10v10H7zM10 7V3M14 7V3M10 21v-4M14 21v-4M3 10h4M3 14h4M17 10h4M17 14h4',
  engine: 'M4 9h9l3 3h4v5h-4l-3 2H4zM7 9V5h4v4M8 12v4', module: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
  growth: 'M12 21v-9M12 12c0-5-3-7-8-7 0 5 3 7 8 7M12 14c0-4 3-6 8-6 0 4-3 6-8 6', cooling: 'M12 3v18M4 7.500l16 9M20 7.500l-16 9M9 4l3 3 3-3M9 20l3-3 3 3',
  fast_forward: 'M3 6l8 6-8 6zM12 6l8 6-8 6z', tuner: 'M8 3v7a4 4 0 008 0V3M12 14v7', mussels: 'M12 20C6 18 3 13 4 8c3-4 13-4 16 0 1 5-2 10-8 12zM12 20V6M12 20L8 6.500M12 20l4-13.500',
  market: 'M3 17l5-6 4 3 8-9M15 5h5v5', workshop: 'M14 6a4 4 0 015-1l-3 3 1 2 3-1a4 4 0 01-6 4l-7 7-3-3 7-7a4 4 0 013-4z',
  station: 'M4 18a8 8 0 0116 0zM12 10V5M9 5h6M2 21h20M9 18v-3a3 3 0 016 0v3', outer_field: 'M8 8h8v8H8zM3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5',
  lookout: 'M12 3v4M6 7h12l-2 6H8zM12 13v8M8 21h8M9 10h6',
};
const PLACES = { drive: [1, 2], speed: [1, 3], size: [2, 1], drills: [2, 2], nodules: [2, 3], crystals: [3, 2],
  cooling: [3, 1], growth: [3, 3], tuner: [4, 1], beacons: [4, 2], sonar: [5, 1], fleet: [5, 3], surface: [6, 2], fast_forward: [4, 3],
  mussels: [7, 1], market: [7, 3], workshop: [8, 2], station: [9, 2], outer_field: [10, 2], lookout: [6, 1] };

// --------------------------------------------------------------- Verbindung
let token = location.hash.slice(1);
try {
  if (token) sessionStorage.setItem('token', token); else token = sessionStorage.getItem('token') ?? '';
} catch { /* Schlüssel bleibt in der Adresse */ }

async function api(command, body = {}) {
  const reply = await fetch(`/api/${command}`, { method: 'POST', body: JSON.stringify(body),
    headers: { 'X-Token': token, 'Content-Type': 'application/json' } });
  const data = await reply.json();
  if (!reply.ok) throw new Error(data.error);
  return data;
}

/** Führt etwas aus und zeigt Fehler in der Konsole statt sie zu verschlucken. */
const guard = (action) => async (...args) => {
  try { return await action(...args); } catch (e) { log(e.message, 'error'); return undefined; }
};

// ----------------------------------------------------------------- Dialoge
/** hint: steht grau im leeren Feld. attempt(text): tut, worum es geht. Klappt das nicht, bleibt das Fenster offen und sagt, warum. */
function dialog({ title, text, ok = 'OK', cancel = tr('Abbrechen', 'Cancel'), input = null, hint = '', attempt = null, check = null, careful = false }) {
  const box = $('#dialog'), field = box.querySelector('input'), oops = $('#dialog-oops'), yes = box.querySelector('.primary');
  box.querySelector('h2').textContent = title;
  box.querySelector('p').textContent = text;
  box.querySelector('.primary').textContent = ok;
  const no = box.querySelector('[data-cancel]');
  no.textContent = cancel ?? '';
  no.hidden = cancel === null;
  field.hidden = input === null;
  field.value = input ?? '';
  field.placeholder = hint;
  field.ariaLabel = hint ? `${title}, ${tr('Vorschlag', 'suggestion')}: ${hint}` : title;
  const complain = (reason = '') => { oops.textContent = reason; oops.hidden = !reason; field.ariaInvalid = String(Boolean(reason)); };
  complain();
  field.oninput = () => complain();
  box.querySelector('form').onsubmit = attempt && (async (e) => {
    e.preventDefault();
    if (yes.disabled) return;
    yes.disabled = true;   // zweimal Enter soll nicht zweimal anlegen
    try { await attempt(field.value.trim() || hint); box.close('ok'); } catch (reason) { complain(reason.message); field.focus(); field.select(); } finally { yes.disabled = false; }
  });
  const option = box.querySelector('.check'), tick = option.querySelector('input');
  option.hidden = check === null;
  option.querySelector('span').textContent = check ?? '';
  tick.checked = false;
  box.returnValue = '';
  no.onclick = () => box.close('cancel');
  tick.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };   // sonst schickt Enter auf dem Kästchen das ganze Fenster ab
  box.showModal();
  if (input !== null) field.focus(); else if (careful) no.focus(); else box.querySelector('.primary').focus();
  return new Promise((done) => {
    box.onclose = () => {
      if (!box.open) done(box.returnValue === 'ok' ? (check !== null ? { checked: tick.checked } : input === null ? true : field.value.trim() || hint) : null);   // offen: Die Meldung gehört noch zum vorigen Dialog
    };
  });
}

/** Wie man eine natürlichere Stimme aufs Gerät holt. Windows öffnet die richtige Seite gleich selbst. */
async function betterVoice() {
  const windows = /Win/.test(navigator.platform), mac = /Mac/.test(navigator.platform);
  const go = await dialog({ title: tr('Bessere Stimmen', 'Better voices'), cancel: windows ? tr('Schließen', 'Close') : null, ok: windows ? tr('Einstellungen öffnen', 'Open settings') : 'OK',
    text: `${tr('Das Spiel liest mit den Stimmen vor, die auf deinem Computer liegen. So bleibt jeder Text bei dir. Weitere Stimmen kosten nichts.', 'The game reads with the voices installed on your computer. That way every text stays with you. More voices are free.')}\n\n${windows
      ? tr('Klick in den Windows-Einstellungen unter „Stimmen verwalten“ auf „Stimmen hinzufügen“ und such nach „Deutsch“. Starte danach das Spiel neu und wähl die Stimme hier aus.', 'In the Windows settings, find “Manage voices”, click “Add voices” and search for “English”. Then restart the game and choose the voice here.')
      : mac ? tr('Öffne in den Systemeinstellungen „Bedienungshilfen“ und dort „Gesprochene Inhalte“. Bei der Systemstimme kannst du weitere laden. Die mit „Premium“ oder „Erweitert“ klingen am natürlichsten.', 'In the system settings, open “Accessibility” and then “Spoken Content”. Next to the system voice you can download more. Those marked “Premium” or “Enhanced” sound most natural.')
        : tr('Such in den Einstellungen deines Systems nach „Sprachausgabe“. Dort lassen sich meist weitere Stimmen laden.', 'Search the settings of your system for “text to speech”. You can usually download more voices there.')}` });
  if (go && windows) await api('open_voices');
}

// ------------------------------------------------------------- Fremder Code
// Was im Spiel kopiert wurde (Handbuch, Lösungen, eigene Skripte), ist nicht fremd
const copied = [], plain = (text) => text.replace(/\s+/g, ' ').trim();
// Damit kommt ein Programm an Dateien, andere Programme oder ins Internet. Auch hinten in „import random, os“
const POWER = new RegExp(`\\b(?:import[^\\n#;]*?|from\\s+)\\b(${['os', 'shutil', 'subprocess', 'pathlib', 'glob', 'tempfile', 'fileinput', 'zipfile', 'tarfile', 'pickle', 'shelve', 'sqlite3', 'socket', 'socketserver', 'ssl', 'urllib',
  'http', 'ftplib', 'smtplib', 'imaplib', 'poplib', 'xmlrpc', 'asyncio', 'requests', 'httpx', 'aiohttp', 'webbrowser', 'ctypes', 'winreg', 'signal', 'multiprocessing', 'importlib', 'runpy', 'pty', 'nt', 'posix', 'psutil', 'pyautogui',
  'keyboard', 'pynput', 'win32api', 'win32con', 'win32gui'].join('|')})\\b|\\b(exec|eval|compile|__import__)\\s*\\(`);
function remember(text) {
  if (!plain(text)) return;
  copied.push(plain(text));
  if (copied.length > 30) copied.shift();
}
document.addEventListener('copy', (e) => {
  const text = e.clipboardData?.getData('text/plain') || String(getSelection());
  // Im Handbuch steht „import os“ nur als Warnung. Wer das kopiert, soll beim Einfügen trotzdem gefragt werden
  if (!POWER.test(text) || e.target.closest?.('.cm-editor')) remember(text);
});
document.addEventListener('cut', (e) => remember(e.clipboardData?.getData('text/plain') || String(getSelection())));
function checkPaste(text) {
  const wanted = plain(text), lines = text.split('\n').filter((line) => line.trim() && !line.trim().startsWith('#')).length, power = POWER.exec(text);
  if (lines < 6 && !power || store.get('foreign') === 'known') return;
  const own = [...copied, ...Object.values(scripts).map(plain), plain(editor.text), ...(power ? [] : game.handbook.map(([, page]) => plain(page)))];
  if (own.some((known) => known.includes(wanted))) return;
  setTimeout(async () => {   // erst einfügen lassen
    const word = power && (power[1] ?? power[2]), more = word ? tr(`\n\nDarin steht „${word}“. Damit kommt ein Programm an Dateien, andere Programme oder ins Internet.`, `\n\nIt contains “${word}”. With that, a program can reach files, other programs or the internet.`) : '';
    const answer = await dialog({ title: tr('Weißt du, was dieser Code macht?', 'Do you know what this code does?'), ok: tr('Verstanden', 'Got it'), cancel: null, check: tr('Nicht mehr zeigen', 'Don’t show this again'),
      text: tr('Du hast Code von woanders eingefügt. Hier läuft echtes Python, und das darf auf deinem Computer alles, was du auch darfst, zum Beispiel Dateien löschen. Starte ihn nur, wenn du ihn verstehst oder ihn von jemandem hast, dem du vertraust.',
        'You pasted code from somewhere else. This is real Python, and on your computer it may do anything you may do, for example delete files. Only start it if you understand it or got it from someone you trust.') + more });
    if (answer?.checked) store.set('foreign', 'known');
    editor.focus();
  });
}

// ----------------------------------------------------------------- Konsole
// Die Farm und die Übung daneben haben je eine eigene Ausgabe. Zu sehen ist die des offenen Skripts.
const isPractice = (name) => Boolean(name?.startsWith('practice_') && tasks().some((m) => name === `practice_${m.key}.py`));
/** Missionen und dahinter die Projekte, so zählt auch der Server. */
const tasks = () => (tasks.all ??= [...game.missions, ...game.projects]);
const farmOutput = $('#console'), labOutput = $('#console-lab');
const outputOf = (name) => (isPractice(name) ? labOutput : farmOutput);
/** Das Programm, zu dem das offene Skript gehört. */
const program = () => (isPractice(current) ? state.lab : state);

// Die Ausgabe folgt neuen Zeilen, bis jemand nach oben rollt. Dann bleibt sie stehen, und ein Knopf führt wieder ans Ende
const atEnd = (output) => output.scrollHeight - output.scrollTop - output.clientHeight < 30;
function toEnd(output, always = false) {
  if (always) { output.away = false; output.fresh = 0; }
  if (!output.away) output.scrollTop = output.scrollHeight;
  drawTail();
}
function emptyOutput(output) { output.replaceChildren(); toEnd(output, true); }
function drawTail() {
  const output = current ? outputOf(current) : farmOutput, tail = $('#tail'), count = output.fresh ?? 0, shows = Boolean(output.away && count);
  if (tail.hidden === shows) tail.hidden = !shows;
  const text = count > 99 ? '99+' : String(count), badge = tail.querySelector('b');
  if (shows && badge.textContent !== text) {
    badge.textContent = text;
    tail.firstChild.ariaLabel = `${tr('Zum Ende der Ausgabe', 'To the end of the output')}, ${count === 1 ? tr('1 neue Zeile', '1 new line') : tr(`${text} neue Zeilen`, `${text} new lines`)}`;
  }
}
for (const output of [farmOutput, labOutput]) {
  output.tabIndex = -1;
  output.addEventListener('scroll', () => { output.away = !atEnd(output); if (!output.away) output.fresh = 0; drawTail(); }, { passive: true });
  // Schreibt das Programm gerade viel, käme das Rollen sonst nie gegen die neuen Zeilen an
  output.addEventListener('wheel', (e) => { if (e.deltaY < 0 && output.scrollHeight > output.clientHeight) output.away = true; }, { passive: true });
  new ResizeObserver(() => { if (output.clientHeight) toEnd(output); }).observe(output);
}
$('#tail').firstChild.onclick = () => { const output = outputOf(current); toEnd(output, true); output.focus({ preventScroll: true }); };

/** In den ersten Programmen mit print() leuchtet die neue Zeile auf, und ein Schild sagt, was da steht. Später bleibt es still (#321) */
function pointOut(line, output) {
  const times = Number(store.get('printed', 0));
  if (times >= 6 || game.experienced) return;
  if (!output.querySelector('.printed')) { store.set('printed', times + 1); line.dataset.note = tr('Das hat dein Programm ausgegeben', 'Your program printed this'); }
  line.classList.add('printed');
}
function log(text, kind = 'out', output = outputOf(current)) {
  const line = el('div', { className: kind, textContent: text || ' ' });
  output.append(line);
  if (kind === 'out' && view === 'play') pointOut(line, output);
  while (output.childElementCount > (output.away ? 4000 : 1000)) output.firstChild.remove();   // was jemand gerade liest, verschwindet nicht so schnell
  drawConsole();   // sofort, sonst rutscht ein Knopf darin gleich nach dem Erscheinen weg
  if (output.away) output.fresh = (output.fresh ?? 0) + 1;
  toEnd(output);
}

function showError(error, output = farmOutput) {
  sound.error();
  const here = output === outputOf(current);
  for (const [file, line, name] of error.calls ?? []) log(tr(`${file}, Zeile ${line}, in ${name}`, `${file}, line ${line}, in ${name}`), 'info', output);
  log(`${error.line ? `${error.file}, ${tr('Zeile', 'line')} ${error.line}: ` : ''}${error.type}: ${error.msg}`, 'error', output);
  if (error.hint) log(`${tr('Tipp', 'Hint')}: ${error.hint}`, 'info', output);
  if (here) failed = performance.now();
  if (!helpOpen() || !here) {
    output.append(el('button', { type: 'button', textContent: tr('Erklär mir den Fehler', 'Explain this error'), onclick: () => toggleHelp(true) }));
    const name = current;
    if (here && !isPractice(name)) {   // nur anbieten, wenn es eine andere Fassung gibt, die lief. Der Platz ist von Anfang an frei, sonst verrutscht der Knopf darüber beim Klicken
      const back = el('button', { type: 'button', className: 'back', textContent: tr('Zurück zu einer Fassung, die lief', 'Back to a version that worked'), onclick: guard(showVersions) });
      back.style.visibility = 'hidden';
      output.append(back);
      guard(async () => {
        if ((await api('versions', { name })).versions.some((v) => !v.open && !sameCode(v.text, editor.text)) && current === name) back.style.visibility = '';
      })();
    }
    toEnd(output, true);   // einen Fehler soll niemand übersehen
  }
  if (!here) {   // niemanden aus der Übung reißen
    notify(output === farmOutput ? tr('Deine Farm', 'Your farm') : tr('Deine Übung', 'Your exercise'), tr('Das Programm ist stehen geblieben', 'The program has stopped'),
      tr(`Der Grund steht bei ${error.file} in der Ausgabe.`, `The reason is in the output of ${error.file}.`));
    return;
  }
  if (error.line && error.file in scripts) {
    openScript(error.file);
    editor.mark({ failed: error.line }, true);
  }
}

// ----------------------------------------------------------------- Skripte
const sound = new Sound(Number(store.get('music', 60)), Number(store.get('effects', 70)));
turnPage.sound = (calm) => sound.page(calm);
let game, scene, editor, state, scripts = {}, current = null, saveTimer = null;
const disk = {};    // zuletzt gespeicherter Inhalt je Datei

async function save() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!current) return;
  const name = current, content = scripts[name] = editor.text;
  if (content !== disk[name]) {
    await api('save_script', { name, content });
    disk[name] = content;
  }
  if (keepDesk.waiting) await keepDesk();   // erst der Code, dann die Zeilen darin
}

/** Ordnung der Skripte und Haltepunkte speichern. */
async function keepDesk() {
  keepDesk.waiting = false;
  await api('desk', game.desk);
}

/** Alle Skripte der Farm in der gewählten Reihenfolge, neue am Ende. */
function arranged() {
  const names = Object.keys(scripts).filter((name) => !isPractice(name)), { order } = game.desk;
  return [...order.filter((name) => names.includes(name)), ...names.filter((name) => !order.includes(name))];
}

/** Setzt oder entfernt einen Haltepunkt, ohne Angabe in der Zeile mit dem Cursor. */
function toggleStop(line) {
  const done = editor.toggleStop(line);
  sound.click();
  if (!done) { log(tr('Ein Haltepunkt braucht eine Zeile mit Code.', 'A breakpoint needs a line with code.'), 'info'); return; }
  if (done[1] && !store.get('stops-told')) {
    store.set('stops-told', '1');
    log(tr(`Haltepunkt in Zeile ${done[0]}: Dein Programm hält an, bevor es diese Zeile ausführt, und zeigt dir die Variablen. Mit „Weiter“ läuft es weiter. Noch ein Klick auf die Nummer entfernt ihn.`,
      `Breakpoint at line ${done[0]}: your program pauses before it runs this line and shows you the variables. “Continue” lets it run on. Click the number again to remove it.`), 'info');
  }
}

/** Skripte sortieren, wegräumen und zurückholen. Weggeräumte bleiben benutzbar, sie stehen nur nicht mehr in der Leiste. */
function showScripts() {
  const box = $('#scripts'), list = box.querySelector('ul');
  const draw = (focus) => {
    const names = arranged(), { away } = game.desk, shown = names.filter((n) => !away.includes(n));
    const button = (text, label, onclick, props = {}) => { const b = el('button', { type: 'button', textContent: text, title: label, onclick, ...props }); b.ariaLabel = label; return b; };
    const change = (name, what, changes) => { Object.assign(game.desk, changes); guard(keepDesk)(); drawFiles(); draw([name, what]); };
    list.replaceChildren(...[...shown, ...names.filter((n) => away.includes(n))].map((name) => {
      const at = shown.indexOf(name), move = (by) => () => {
        const next = [...shown];
        [next[at], next[at + by]] = [next[at + by], next[at]];
        change(name, by < 0 ? 'up' : 'down', { order: [...next, ...away] });
      };
      const row = el('li', { className: at < 0 ? 'away' : '' },
        el('button', { type: 'button', className: 'name', textContent: name, onclick: () => { box.close(); openScript(name); editor.focus(); } }),
        ...(at < 0 ? [] : [button('↑', tr(`${name} nach vorn`, `Move ${name} forward`), move(-1), { className: 'up', disabled: at === 0 }),
          button('↓', tr(`${name} nach hinten`, `Move ${name} back`), move(1), { className: 'down', disabled: at === shown.length - 1 })]),
        name === 'main.py' ? el('span') : at < 0 ? button(tr('Zurückholen', 'Bring back'), tr(`${name} zurückholen`, `Bring back ${name}`), () => change(name, 'put', { away: away.filter((n) => n !== name) }), { className: 'put' })
          : button(tr('Wegräumen', 'Put away'), tr(`${name} wegräumen`, `Put ${name} away`), () => change(name, 'put', { away: [...away, name] }), { className: 'put' }));
      row.dataset.name = name;
      return row;
    }));
    if (focus) {   // sonst springt der Fokus nach jedem Klick an den Anfang
      const row = [...list.children].find((r) => r.dataset.name === focus[0]);
      (row.querySelector(`.${focus[1]}:enabled`) ?? row.querySelector('.name')).focus();
    }
  };
  draw();
  box.querySelector('.close').onclick = () => box.close();
  sound.open();
  box.showModal();
}

function openScript(name) {
  if (name === current) return;
  if (current) save().catch((e) => log(e.message, 'error'));
  current = name;
  store.set('script', name);
  if (!isPractice(name)) store.set('farm', name);
  farmOutput.hidden = isPractice(name);
  labOutput.hidden = !isPractice(name);
  setTimeout(drawTail);
  editor.open(name, scripts[name]);
  drawFiles();
  drawAnswers(true);
}

function drawFiles() {
  const names = [...arranged(), ...Object.keys(scripts).filter(isPractice)], tabs = [], tools = [];
  for (const name of names) {
    if (game.desk.away.includes(name) && name !== current) continue;
    if (isPractice(name) && name !== current && name !== state?.practice) continue;
    const tab = el('button', { type: 'button', textContent: isPractice(name) ? game.projects.some((p) => name === `practice_${p.key}.py`) ? tr('Projekt', 'Project') : tr('Übung', 'Exercise') : name, title: name, onclick: () => { openScript(name); editor.focus(); } });
    tab.role = 'tab';
    tab.ariaSelected = String(name === current);
    tabs.push(tab);
    if (name === current && name !== 'main.py' && !isPractice(name)) {
      tabs.push(el('button', { type: 'button', className: 'delete', textContent: '×', title: tr(`${name} löschen`, `Delete ${name}`), ariaLabel: tr(`${name} löschen`, `Delete ${name}`),
        onclick: guard(deleteScript) }));
    }
  }
  tools.push(el('button', { type: 'button', id: 'new-script', textContent: '+', title: tr('Neues Skript', 'New script'), ariaLabel: tr('Neues Skript', 'New script'), onclick: guard(createScript) }));
  if (names.filter((name) => !isPractice(name)).length > 1) {
    const sort = el('button', { type: 'button', id: 'open-files', title: tr('Skripte ordnen', 'Organise scripts'), onclick: showScripts }, icon('M3 5h9M3 10h9M3 15h9M15.500 4v12M13.500 14l2 2 2-2'));
    sort.ariaLabel = sort.title;
    tools.push(sort);
  }
  if (current && !isPractice(current)) {
    const old = el('button', { type: 'button', id: 'open-versions', title: tr('Frühere Fassungen', 'Earlier versions'), onclick: guard(showVersions) }, icon('M4 10a6 6 0 1 1 2 4.500M4 6v4h4M10 7v3.500l2.500 1.500'));
    old.ariaLabel = old.title;
    tools.push(old);
  }
  const look = [...tabs, ...tools].map((node) => node.outerHTML).join('');
  if (drawFiles.look === look) return;   // gleiche Knöpfe nie austauschen: Ein Klick genau in dem Moment ginge ins Leere
  drawFiles.look = look;
  $('#files').replaceChildren(...tabs);
  $('#file-tools').replaceChildren(...tools);
  fitTop();
}

/** Skripte und Knöpfe stehen oben in einer Reihe. Wird es eng, verlieren die Knöpfe erst ihr Zeichen, dann ihr Wort, danach rollen die Skripte.
 *  Erst wenn nicht einmal das offene Skript ganz daneben passt, stehen die Knöpfe in einer eigenen Reihe darunter und füllen sie aus. */
const SHAPES = ['', 'plain', 'signs', 'signs below', 'signs below plain'];
function fitTop() {
  const row = $('.top'), files = $('#files'), tools = $('#file-tools'), views = $('.views');
  if (!row.clientWidth || !files.firstChild) return;
  const key = [row.clientWidth, document.documentElement.style.getPropertyValue('--type'), document.documentElement.dataset.font, fonts(), document.documentElement.lang, drawFiles.look].join('|');
  if (fitTop.key !== key) {
    fitTop.key = key;
    const width = (node) => node.getBoundingClientRect().width, s = getComputedStyle(row), room = row.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), mine = openTab();
    for (const shape of SHAPES) {
      row.classList.remove('plain', 'signs', 'below');
      if (shape) row.classList.add(...shape.split(' '));
      const last = files.lastChild, all = last.offsetLeft + last.offsetWidth - files.firstChild.offsetLeft, rest = width(tools) + parseFloat(getComputedStyle(tools).marginLeft) + width(views) + parseFloat(s.columnGap);
      if (row.classList.contains('below')) { if (width(views) <= room + 1 && views.scrollWidth <= views.clientWidth + 1) break; else continue; }
      if ((shape === 'signs' ? mine[1] - mine[0] + 2 * PEEK : all) + rest <= room) break;
    }
    for (const button of views.children) button.title = row.classList.contains('signs') && !row.classList.contains('below') ? (button.ariaLabel ?? button.innerText.trim()) : '';
  }
  const [left, right] = openTab();   // das offene Skript samt seinem × ganz ins Bild, daneben schaut das nächste hervor
  const peek = Math.max(0, Math.min(PEEK, (files.clientWidth - right + left) / 2));
  if (left - peek < files.scrollLeft) files.scrollLeft = left - peek; else if (right + peek > files.scrollLeft + files.clientWidth) files.scrollLeft = right + peek - files.clientWidth;
  fadeFiles();
}
const PEEK = 22;
/** Wo das offene Skript in der Reihe anfängt und aufhört. */
function openTab() {
  const files = $('#files'), tab = files.querySelector('[aria-selected=true]') ?? files.firstChild, end = tab.nextSibling?.className === 'delete' ? tab.nextSibling : tab;
  return [tab.offsetLeft - files.firstChild.offsetLeft, end.offsetLeft + end.offsetWidth - files.firstChild.offsetLeft];
}
/** Wo noch Skripte versteckt sind, läuft die Reihe weich aus. */
function fadeFiles() {
  const files = $('#files');
  files.classList.toggle('more-left', files.scrollLeft > 2);
  files.classList.toggle('more-right', files.scrollLeft < files.scrollWidth - files.clientWidth - 2);
}
$('#files').addEventListener('scroll', fadeFiles, { passive: true });
$('#files').addEventListener('wheel', (e) => {   // eine Maus hat nur ein Rad nach oben und unten
  const files = $('#files');
  if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || files.scrollWidth <= files.clientWidth) return;
  e.preventDefault();
  files.scrollLeft += e.deltaY;
}, { passive: false });

async function createScript() {
  const plain = tr('werkzeug', 'tools'), taken = new Set(Object.keys(scripts).map((name) => name.toLowerCase()));
  let hint = `${plain}.py`, name;
  for (let n = 2; taken.has(hint); n++) hint = `${plain}_${n}.py`;
  await dialog({ title: tr('Neues Skript', 'New script'), input: '', hint, ok: tr('Anlegen', 'Create'),
    text: tr('Wie soll die Datei heißen? Mit „import name“ benutzt du sie in anderen Skripten. Lässt du das Feld leer, gilt der graue Name.',
      'What should the file be called? Use “import name” to use it in other scripts. If you leave the field empty, the grey name is used.'),
    attempt: async (wanted) => { ({ name } = await api('create_script', { name: wanted })); } });
  if (!name) return;
  scripts[name] = disk[name] = '';
  openScript(name);
  editor.focus();
}

const sameCode = (a, b) => a.trimEnd() === b.trimEnd();
/** Zeigt, was schon einmal ohne Fehler lief, und holt es auf Wunsch zurück. */
async function showVersions() {
  await save();
  const name = current, box = $('#versions'), list = box.querySelector('ul'), code = box.querySelector('.versions-code'), take = box.querySelector('.primary');
  const now = editor.text, versions = (await api('versions', { name })).versions.filter((v) => !sameCode(v.text, now));
  $('#versions-title').textContent = tr(`Frühere Fassungen von ${name}`, `Earlier versions of ${name}`);
  box.querySelector('p').textContent = versions.length ? tr('Diese Fassungen liefen ohne Fehler. Hell ist, was jetzt anders ist oder fehlt.', 'These versions ran without an error. Highlighted lines are different or missing now.')
    : tr('Noch gibt es hier nichts anderes. Sobald dein Programm einmal ohne Fehler gelaufen ist, wird diese Fassung aufgehoben.', 'There is nothing else here yet. As soon as your program has run once without an error, that version is kept.');
  const lines = new Set(now.split('\n').map((line) => line.trimEnd())), today = new Date().toDateString();
  const when = (at) => { const d = new Date(at * 1000), clock = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === today ? `${tr('Heute', 'Today')}, ${clock}` : `${d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}, ${clock}`; };
  let chosen = null;
  const choose = (v) => {
    chosen = v;
    [...list.children].forEach((row, i) => { row.firstChild.ariaPressed = String(versions[i] === v); });
    code.replaceChildren(...v.text.trimEnd().split('\n').map((line) => el('div', { className: line.trim() && !lines.has(line.trimEnd()) ? 'new' : '' }, ...paint(line || ' '))));
    code.scrollTop = 0;
  };
  list.replaceChildren(...versions.map((v) => {
    const count = v.text.trimEnd().split('\n').length;
    return el('li', {}, el('button', { type: 'button', onclick: () => choose(v) }, when(v.at),
      el('small', { textContent: `${count} ${count === 1 ? tr('Zeile', 'line') : tr('Zeilen', 'lines')}${v.open ? tr(' · beiseitegelegt', ' · set aside') : ''}` })));
  }));
  box.querySelector('.versions-body').hidden = take.hidden = !versions.length;
  if (versions.length) choose(versions[0]);
  box.querySelector('.close').onclick = () => box.close();
  take.onclick = guard(async () => {
    box.close();
    await api('put_aside', { name, content: now });   // der jetzige Stand bleibt auch nach einem Neustart erreichbar
    if (current !== name) openScript(name);
    editor.text = chosen.text;
    await save();
    editor.focus();
    log(tr('Die frühere Fassung ist wieder da. Dein letzter Stand liegt jetzt auch bei den früheren Fassungen.', 'The earlier version is back. Your last state is now among the earlier versions, too.'), 'info');
  });
  sound.open();
  box.showModal();
}

async function deleteScript() {
  const name = current;
  if (!await dialog({ title: tr(`${name} löschen?`, `Delete ${name}?`), careful: true, ok: tr('Löschen', 'Delete'),
    text: tr('Das Skript verschwindet aus deiner Leiste. Hast du dich vertan, holst du es gleich danach unten in der Ausgabe zurück.', 'The script disappears from your bar. If it was a mistake, you can bring it back right afterwards in the output below.') })) return;
  await api('delete_script', { name });
  delete scripts[name];
  delete disk[name];
  editor.forget(name);
  delete game.desk.stops[name];
  game.desk.away = game.desk.away.filter((n) => n !== name);
  current = null;
  openScript('main.py' in scripts ? 'main.py' : Object.keys(scripts)[0]);
  log(tr(`${name} ist gelöscht.`, `${name} is deleted.`), 'info', farmOutput);
  const back = el('button', { type: 'button', className: 'restore', textContent: tr(`${name} zurückholen`, `Bring back ${name}`), onclick: guard(async () => {
    const { content } = await api('restore_script', { name });
    back.remove();
    scripts[name] = disk[name] = content;
    openScript(name);
    editor.focus();
    log(tr(`${name} ist wieder da.`, `${name} is back.`), 'info', farmOutput);
  }) });
  farmOutput.append(back);
  toEnd(farmOutput, true);
  editor.focus();
}

/** Änderungen aus anderen Editoren (z. B. VS Code) übernehmen. */
async function syncScripts() {
  if (!editor || document.querySelector('dialog[open]')) return;
  const { scripts: fresh, locked } = await api('scripts');   // gesperrt heißt nicht gelöscht
  for (const [name, content] of Object.entries(fresh)) {
    if (content === disk[name]) continue;
    const mine = name === current ? editor.text : scripts[name];
    if (mine !== undefined && mine !== disk[name] && mine !== content) {
      const load = await dialog({ title: tr(`${name} wurde geändert`, `${name} has changed`), ok: tr('Neu laden', 'Reload'), cancel: tr('Meine behalten', 'Keep mine'),
        text: tr('Die Datei wurde außerhalb des Spiels geändert. Neu laden? Deine Änderungen hier gehen dabei verloren.', 'The file was changed outside the game. Reload it? Your changes here will be lost.') });
      disk[name] = content;
      if (!load) continue;
    }
    scripts[name] = disk[name] = content;
    if (name === current && editor.text !== content) editor.text = content;
  }
  if (current && !(current in fresh) && !locked.includes(current)) {   // Offene Datei wurde außerhalb gelöscht
    if (current === 'main.py') { disk[current] = null; await save(); }
    else {
      const gone = current;
      editor.forget(gone);
      delete scripts[gone];
      delete disk[gone];
      current = null;
      openScript('main.py');
    }
  }
  for (const name of Object.keys(scripts)) {
    if (name in fresh || name === current || locked.includes(name)) continue;
    delete scripts[name];
    delete disk[name];
    editor.forget(name);
  }
  drawFiles();
}

// ---------------------------------------------------------------- Programm
const run = guard(async () => {
  if (!state) return;
  const { running, paused } = program();
  if (running) {
    autoStep.on = false;
    if (paused !== null) await api('run', { name: current });
    else if (drawOutdated.file) await restartProgram();
    return;
  }
  emptyOutput(outputOf(current));
  editor.mark({ failed: null });
  forgetAnswers();
  await save();
  await api('run', { name: current });
  sound.launch();
});
const step = guard(async () => {
  if (!state) return;
  autoStep.on = false;
  if (!program().running) { emptyOutput(outputOf(current)); editor.mark({ failed: null }); forgetAnswers(); await save(); }
  await api('step', { name: current });
});
const stop = guard(async () => { if (state && program().running) { await api('stop', { name: current }); sound.halt(); log(tr('Gestoppt.', 'Stopped.'), 'info'); } });

// ---------------------------------------------------------------- Anzeigen
const shown = {}, resources = {}, nodes = {};
let floaters = [];

function buildResources() {
  for (const item of game.items) {
    // Die Blätter sind einzelne Zeichen. Vorgelesen wird stattdessen die ganze Zahl mit ihrem Namen
    const amount = el('b', { ariaHidden: 'true' }), name = el('small', { textContent: item.name, ariaHidden: 'true' }), spoken = el('span', { className: 'sr' }), rate = el('small', { className: 'rate' }), flow = el('span', { className: 'flow' }), last = el('span', { className: 'last' }), told = el('span', { className: 'sr' });
    const box = el('div', { className: 'resource' }, icon(ICONS[item.key]), el('div', {}, amount, name, spoken, rate, told),
      el('span', { className: 'in-code' }, tr(`${item.name} im Code: `, `${item.name} in code: `), el('code', { textContent: item.code }), flow, last));
    box.style.setProperty('--c', item.color);
    box.onpointerenter = () => placeLabel(box);
    box.onclick = () => {   // für Touch, mit der Maus reicht Zeigen
      placeLabel(box);
      box.classList.add('named');
      clearTimeout(box.timer);
      box.timer = setTimeout(() => box.classList.remove('named'), 3000);
    };
    $('#resources').append(box);
    const coin = el('span');
    coin.style.setProperty('--c', item.color);
    $('#wallet').append(coin);
    resources[item.key] = { ...item, box, amount, spoken, rate, flow, last, told, coin };
    shown[item.key] = null;
  }
  $('#resources').append($('#all-counters'));
  $('#all-counters').onclick = () => openCounters(!$('#resources').classList.contains('open'));
}

/** Das Schild unter einem Zähler ist breiter als er. Am Rand rückt es nach innen, damit es immer ganz zu lesen ist. */
function placeLabel(box) {
  const label = box.querySelector('.in-code'), left = box.getBoundingClientRect().left + box.clientLeft, room = $('#panel').getBoundingClientRect().left;
  label.style.maxWidth = `${room - 16}px`;
  label.style.left = `${Math.round(Math.max(8 - left, Math.min(0, room - 8 - left - label.offsetWidth)))}px`;
}

/** Fallblattanzeige: Jede Ziffer steht auf einem eigenen Blatt und klappt um, wenn sie sich ändert. Vorn bleiben die Blätter leer, es sind immer mindestens so viele wie places. */
function flaps(box, text, places) {
  const signs = [], plain = /^[\d.,\s’']+$/.test(text);   // von hinten: { sign, dot }, dot ist der Punkt hinter dem Blatt
  let dot = '', gap = false;
  for (const sign of [...text].reverse()) {
    if (/[\d\p{L}]/u.test(sign)) { signs.push({ sign, dot, gap }); dot = ''; gap = false; } else if (/\s/.test(sign)) gap = true; else { dot = sign; gap = true; }
  }
  while (signs.length < places) signs.push({ sign: '', dot: '', gap: plain && signs.length % 3 === 0 && signs.length > 0 });
  while (box.childElementCount > signs.length) box.firstChild.remove();
  while (box.childElementCount < signs.length) box.prepend(el('i', { className: 'flap' }));
  for (const [k, { sign, dot, gap }] of signs.entries()) {
    const flap = box.children[signs.length - 1 - k];
    flap.classList.toggle('gap', gap);
    if ((flap.dataset.dot ?? '') !== dot) flap.dataset.dot = dot;
    if (flap.goal === sign) continue;
    const fresh = flap.goal === undefined;
    flap.goal = sign;
    if (!flap.busy) turnFlap(flap, fresh);
  }
}
/** Lässt ein Blatt fallen: Die obere Hälfte der alten Ziffer klappt herunter, dahinter steht schon die neue. Wartet inzwischen die nächste, geht es gleich weiter. */
function turnFlap(flap, still) {
  const old = flap.sign ?? '', now = flap.goal;
  if (old === now && flap.firstChild) return;
  flap.sign = now;
  if (!flap.firstChild) flap.append(el('span'), el('u', { className: 'was' }), el('u', { className: 'upper' }), el('u', { className: 'low' }));
  const [face, was, top, low] = flap.children;
  face.textContent = now;
  if (still || scene.reduced || document.hidden || view === 'menu') return;
  flap.busy = true;
  was.dataset.sign = top.dataset.sign = old;
  low.dataset.sign = now;
  flap.classList.add('turning');
  const falls = 85 + Math.random() * 30;   // keine zwei Blätter fallen genau gleich
  top.animate([{ transform: 'none', filter: 'brightness(1.25)' }, { transform: 'scaleY(0)', filter: 'brightness(.45)' }], { duration: falls, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'forwards' });
  const last = low.animate([{ transform: 'scaleY(0)', filter: 'brightness(1.7)' }, { transform: 'none', filter: 'brightness(1)', offset: 0.7 }, { transform: 'scaleY(.93)', offset: 0.84 }, { transform: 'none', filter: 'brightness(1)' }], { duration: falls * 1.35, delay: falls, easing: 'ease-out', fill: 'both' });
  last.onfinish = () => {
    flap.classList.remove('turning');
    top.getAnimations().forEach((a) => a.cancel());
    last.cancel();
    flap.busy = false;
    if (flap.goal !== flap.sign) turnFlap(flap);
  };
}

// Ändert sich, sobald eine Schrift fertig geladen ist: Was vorher gemessen wurde, stimmt dann nicht mehr
let fontsLoaded = 0;
document.fonts.addEventListener('loadingdone', () => fontsLoaded++);
const fonts = () => document.fonts.status + fontsLoaded;

/** So breit wird ein Zähler mit dem längsten Namen und der längsten Zahl. Gemessen, nicht geschätzt: Schriftart und Schriftgröße sind wählbar. */
function counterWidth(names, compact, tight) {
  const root = document.documentElement, key = [names.join(), compact, tight, root.style.getPropertyValue('--type'), root.dataset.font, innerWidth > 1000, innerHeight > 700, fonts()].join('|');
  if (counterWidth[key]) return counterWidth[key];
  const amount = el('b');
  flaps(amount, number(tight ? 888888 : 8888888), 0);
  const probe = el('div', { className: `probe${compact ? ' compact' : ''}${tight ? ' tight' : ''}`, ariaHidden: 'true' },
    el('div', { className: 'resource' }, icon(ICONS.nodule), el('div', {}, amount, ...names.map((textContent) => el('small', { textContent })), el('small', { className: 'rate', textContent: `${number(8888)}/min` }))));
  document.body.append(probe);
  const width = Math.ceil(probe.firstChild.getBoundingClientRect().width);
  probe.remove();
  return (counterWidth[key] = width);
}

/** Zähler anordnen: immer nur eine Reihe, damit das Bullauge groß bleibt. Name und Zahl müssen ganz zu lesen sein. Passen nicht alle nebeneinander,
 *  stehen dort die, um die es gerade geht (siehe chooseCounters), und die Taste daneben klappt die Tafel mit allen herunter. */
function placeCounters() {
  const box = $('#resources'), known = state.known, n = known.length, names = known.map((key) => resources[key].name), KEY = 70;
  const room = (columns, spare) => (box.clientWidth - spare - 8 * (columns - 1)) / columns, fits = (columns, compact, tight, spare) => room(columns, spare) >= counterWidth(names, compact, tight);
  let columns = n, [compact, tight] = [[false, false], [true, false], [true, true]].find((way) => fits(n, ...way, 0) && (!way[1] || n < 5)) ?? [];
  const more = compact === undefined;
  if (more) {
    const most = (...way) => { let c = n - 1; while (c > 1 && !fits(c, ...way, KEY)) c--; return c; };
    [columns, compact, tight] = [[false, false], [true, false], [true, true]].map((way) => [most(...way), ...way]).find(([c, small, last]) => c >= (small ? 3 : 5) || last);   // lieber fünf schmale als drei breite
    columns = Math.max(2, columns);
  }
  box.classList.toggle('compact', compact);
  box.classList.toggle('low', compact && innerHeight < 700);   // schmale Zähler und wenig Höhe: Die Menge je Minute steht dann nur im Schild, das aufklappt
  box.classList.toggle('more', more);
  box.style.setProperty('--columns', columns);
  box.style.setProperty('--cell', `${Math.max(204, counterWidth(names, compact, tight) + 2)}px`);
  box.style.setProperty('--fit', Math.max(0.72, Math.min(1, (room(columns, more ? KEY : 0) - 16) / (counterWidth(names, compact, tight) - 12))).toFixed(2));
  if (tight !== Boolean(drawResources.tight)) {
    drawResources.tight = tight;
    box.classList.toggle('tight', tight);
    for (const key in shown) shown[key] = null;
  }
  const all = $('#all-counters');
  put(all, 'hidden', !more);
  put(all.querySelector('b'), 'textContent', String(n));
  if (!more) openCounters(false);
  chooseCounters(more ? columns : n);
}
/** Welche Rohstoffe in die eine Reihe kommen: die der Mission, dann die, die das Programm gerade sammelt, dann die zuletzt geänderten.
 *  Wer schon dort steht, bleibt möglichst, und die Reihenfolge ist immer dieselbe. */
function chooseCounters(places) {
  const now = performance.now(), wanted = new Set((state.goals ?? []).map(([item]) => item));
  const score = (key, i) => { const r = resources[key]; return (held[key] > 0 || r.urgent > now ? 2000 : 0) + (wanted.has(key) ? 1000 : 0) + (state.rates[key] > 0 ? 300 : 0) + Math.max(0, 200 - (now - (r.moved ?? -1e9)) / 500) + (r.box.classList.contains('off') ? 0 : 60) + (state.items[key] > 0 ? 30 : 0) - i * 0.1; };
  const chosen = new Set(state.known.map((key, i) => [key, score(key, i)]).sort((a, b) => b[1] - a[1]).slice(0, places).map(([key]) => key));
  const open = $('#resources').classList.contains('open');
  let place = 0;
  for (const key of state.known) {
    const { box } = resources[key], off = !chosen.has(key);
    box.classList.toggle('off', off);
    if (open || !off) { const column = String(place++ % places + 1); if (box.style.gridColumn !== column) box.style.gridColumn = column; }   // die letzte Spalte gehört der Taste
  }
}
/** Die Tafel mit allen Rohstoffen klappt vor dem Bullauge herunter und wieder hoch. */
function openCounters(on) {
  const box = $('#resources'), all = $('#all-counters');
  if (box.classList.contains('open') === on && all.title) return;
  box.classList.toggle('open', on);
  all.ariaExpanded = String(on);
  if (state?.known.length > 0) chooseCounters(Number(box.style.getPropertyValue('--columns')));
  all.title = all.ariaLabel = on ? tr('Wieder nur die wichtigsten Rohstoffe zeigen', 'Show only the most important resources again') : tr('Alle Rohstoffe zeigen', 'Show all resources');
}

// Die Belohnung kommt erst sichtbar dazu, wenn man die Meldung gelesen hat. Sonst zeigt der Zähler etwas anderes als das eigene Programm
const held = {};   // Rohstoff -> was noch nicht mitgezählt ist
/** Was es für diese Missionen gibt: { Rohstoff: Menge } */
function lootOf(indices) {
  const sum = {};
  for (const i of indices) for (const [item, amount] of tasks()[i].reward) sum[item] = (sum[item] ?? 0) + amount;
  return sum;
}
/** Die Belohnung zählt oben erst mit, wenn sie dort ankommt: Die Meldung ruft land(item), sobald sie hinübergeflogen ist, siehe flyLoot(). Spätestens nach wait Millisekunden kommt sie von selbst. */
function payLater(indices, wait = 1300) {
  const sum = lootOf(indices), reset = state.reset, open = new Set(Object.keys(sum));
  for (const [item, amount] of Object.entries(sum)) { held[item] = (held[item] ?? 0) + amount; resources[item].urgent = performance.now() + wait + 6000; }
  if (state.known.length) placeCounters();   // die Belohnung braucht ihr Schild, bevor sie losfliegt
  const land = (item) => {
    if (!open.delete(item)) return;
    held[item] -= sum[item];
    const { box } = resources[item];
    if (state.reset !== reset || box.hidden) return;
    drawResources.easy = { ...drawResources.easy, [item]: performance.now() + 1700 };   // diese Zahl zählt sichtbar hoch
    box.querySelector('.bonus')?.remove();
    const bonus = el('i', { className: 'bonus', ariaHidden: 'true', textContent: tr(`+${number(sum[item])} Belohnung`, `+${number(sum[item])} reward`) });
    box.append(bonus);
    setTimeout(() => bonus.remove(), 2600);
  };
  setTimeout(() => { for (const item of [...open]) { if (!document.hidden && view === 'play') sound.gain(item); land(item); } }, wait);
  return { sum, land };
}

/** Aus der Meldung fliegen die Rohstoffe im Bogen zu ihrem Schild oben links, und dort zählt es hoch. */
function flyLoot({ sum, land }, prizes) {
  for (const [k, [item, amount]] of Object.entries(sum).entries()) {
    const box = resources[item].box, from = prizes[k].querySelector('svg').getBoundingClientRect(), goal = box.querySelector('svg')?.getBoundingClientRect();
    if (scene.reduced || document.hidden || box.hidden || !goal?.width || !from.width) { setTimeout(() => { land(item); sound.arrive(1, true); }, 900 + k * 260); continue; }
    const many = Math.min(8, 3 + Math.floor(Math.log2(amount))), x = goal.x + goal.width / 2 - from.x - from.width / 2, y = goal.y + goal.height / 2 - from.y - from.height / 2;
    for (let i = 0; i < many; i++) {
      const bit = el('i', { className: 'loot-bit', ariaHidden: 'true' }, icon(ICONS[item])), side = (i % 2 ? 1 : -1) * (24 + Math.random() * 46), up = -60 - Math.random() * 70;
      bit.style.cssText = `--c: ${resources[item].color}; left: ${from.x + from.width / 2 - 17}px; top: ${from.y + from.height / 2 - 17}px`;
      document.body.append(bit);
      const arc = Array.from({ length: 15 }, (_, n) => { const t = n / 14, q = 1 - t; return { transform: `translate(${2 * q * t * (x * 0.35 + side) + t * t * x}px, ${2 * q * t * (y * 0.35 + up) + t * t * y}px) scale(${0.5 + 0.9 * Math.sin(Math.min(1, t * 2.4) * Math.PI / 2) - 0.75 * t * t}) rotate(${side * t * 3}deg)`, opacity: n ? 1 : 0 }; });
      bit.animate(arc, { duration: 760 + Math.random() * 120, delay: 850 + k * 330 + i * 75, easing: 'cubic-bezier(.45, .05, .6, 1)', fill: 'backwards' }).onfinish = () => {
        bit.remove();
        if (view !== 'play') return land(item);
        sound.arrive(i / many, i === many - 1);
        land(item);
        box.classList.remove('gain'); void box.offsetWidth; box.classList.add('gain');
        setTimeout(() => box.classList.remove('gain'), 450);
      };
    }
  }
}

function drawResources(dt) {
  for (const [key, r] of Object.entries(resources)) {
    const goal = Math.max(0, state.items[key] - (held[key] ?? 0)), value = shown[key];
    if (value === goal) continue;
    if (value !== null) r.moved = performance.now();
    if (value !== null && goal > value && !r.box.classList.contains('gain')) {
      r.box.classList.add('gain');
      setTimeout(() => r.box.classList.remove('gain'), 450);
    }
    shown[key] = value !== null && Math.abs(goal - value) >= 1 && drawResources.easy?.[key] > performance.now() ? value + (goal - value) * Math.min(1, dt * 2.6) : goal;   // sonst springt die Zahl gleich, umklappen tun die Blätter von selbst
    const text = shown[key] < (drawResources.tight ? 1e6 : 1e7) ? number(shown[key])
      : shown[key].toLocaleString(locale(), { notation: 'compact', maximumFractionDigits: 1 });
    flaps(r.amount, text, drawResources.tight ? 6 : 7);
  }
}

/** Was im Meer gerade los ist, steht unter den Rohstoffen. Ein Klick erklärt es. */
/** Auf dem Übungsfeld zählen die Anzeigen dessen Vorrat. Ein Schild darunter sagt, dass der eigene sicher ist */
function drawStores() {
  put($('#to-field'), 'hidden', view !== 'play' || !scene.lens.out);
  const box = $('#stores'), own = state.aboard;
  put(box, 'hidden', !own);
  if (!own) return;
  box.style.top = `${Math.round($('#resources').getBoundingClientRect().bottom) + 24}px`;
  const list = state.known.filter((key) => own[key]), key = JSON.stringify([list, list.map((k) => own[k])]);
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.querySelector('span').textContent = list.length ? tr('Oben zählt nur das Übungsfeld. Dein Vorrat liegt sicher an Bord:', 'The counters show the practice field. Your own supplies are safe on board:') : tr('Oben zählt nur das Übungsfeld.', 'The counters show the practice field.');
  box.querySelector('p').replaceChildren(el('em', { textContent: tr('An Bord:', 'On board:') }), ...list.map((k) => el('b', { title: amountOf(k, own[k]) }, icon(ICONS[k]), short(own[k]))));
}

function drawSea() {
  const box = $('#sea'), event = state.sea, above = $('#stores');
  put(box, 'hidden', !event);
  if (!event) return;
  box.style.top = `${Math.round(above.hidden ? $('#resources').getBoundingClientRect().bottom + 28 : above.getBoundingClientRect().bottom + 8)}px`;
  const { kind, x, y, item } = event, key = [kind, x, y, item].join();
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    const name = resources[item]?.name;
    box.querySelector('span').textContent = kind === 'chest' ? tr(`Kiste auf Feld ${x}, ${y}`, `Chest on tile ${x}, ${y}`)
      : kind === 'turtle' ? tr(`Schildkröte bei ${x}, ${y}`, `Turtle at ${x}, ${y}`) : tr(`Strömung: ${name} doppelt`, `Current: ${name} doubled`);
  }
  box.style.setProperty('--left', event.left / 45);
}

/** Bordstrom: Das Spiel beginnt mit einem Stromausfall, jede geschaffte Mission bringt etwas zurück. Voll ist die Anzeige genau dann,
    wenn man auftauchen kann. Das verrät nur die kleine Sonne am Ende der Skala. */
function drawPower(running) {
  const total = game.missions.findIndex((m) => m.upgrade === 'surface'), done = state.won !== null ? total : Math.min(state.mission ?? total, total), box = $('#power'), percent = Math.floor(done / total * 100);
  box.hidden = false;
  box.classList.toggle('on', running);
  if (drawPower.key === `${done} ${total}`) return;
  drawPower.key = `${done} ${total}`;
  box.style.setProperty('--v', done / total);
  $('#bulkhead').classList.toggle('faint', done < 3);   // am Anfang ist fast kein Strom da, die Lampe flackert
  $('#bulkhead').style.setProperty('--bright', Math.min(1, 0.55 + done / total).toFixed(2));
  box.querySelector('.value').textContent = `${percent} %`;
  box.title = box.ariaLabel = tr(`Bordstrom: ${percent} %. ${percent < 100 ? 'Am Ende der Skala ist eine kleine Sonne eingeritzt.' : 'Genug, um aufzutauchen.'}`, `Power on board: ${percent} %. ${percent < 100 ? 'A small sun is scratched in at the end of the scale.' : 'Enough to surface.'}`);
}

function buildPower() {   // Blatt, Rand und Zeiger sind Bilder, die Zahlen kommen hier dazu
  const at = (deg, r) => [90 + r * Math.sin(deg * Math.PI / 180), 90 - r * Math.cos(deg * Math.PI / 180)].map((n) => n.toFixed(1)), [x, y] = at(139, 50);
  $('#power').innerHTML = `<svg viewBox="0 0 180 180" aria-hidden="true">${[0, 20, 40, 60, 80, 100].map((n) => { const [a, b] = at(n * 2.4 - 120, n === 100 ? 35 : 37); return `<text class="mark" x="${a}" y="${+b + 4.6}">${n}</text>`; }).join('')}
    <g transform="translate(${x} ${y})" fill="none" stroke="#d9b56a" stroke-width="1.5" stroke-linecap="round"><circle r="2.6"/><path d="M0-5.200v-1.800M0 5.200v1.800M-5.200 0h-1.800M5.200 0h1.800M3.700-3.700l1.200-1.200M-3.700-3.700l-1.200-1.200M3.700 3.700l1.200 1.200M-3.700 3.700l-1.200 1.200"/></g>
    <text class="name" x="90" y="127">${tr('STROM', 'POWER')}</text><text class="value" x="90" y="142"></text></svg><i class="needle"></i>`;
  $('#power').onclick = showMissions;
}

/** Steht kein Programm im Meer am Steuer, vergeht dort keine Zeit. Am Anfang als ganzer Satz, später reicht ein kurzer Hinweis. */
function drawClock(running) {
  const now = performance.now();
  if (running) drawClock.ran = now;
  const at = state.mission ?? game.missions.length, still = view === 'play' && at > 0 && now - (drawClock.ran ?? 0) > 1200, long = at < 10 && !game.experienced;   // nicht zwischen zwei Starts aufblitzen
  if (drawClock.key === `${still} ${long}`) return;
  drawClock.key = `${still} ${long}`;
  $('#clock').hidden = !still;
  $('#clock span').textContent = long ? tr('Die Zeit steht. Sie vergeht nur, solange ein Programm läuft.', 'Time stands still. It only passes while a program is running.') : tr('Die Zeit steht', 'Time stands still');
}

function float([kind, x, y, text, color]) {
  if (kind !== 'gain') return;
  const same = floaters.find((f) => f.x === x && f.y === y && f.age < 0.15);
  if (floaters.length > 28 || same) return;
  const node = el('span', { textContent: text });
  node.style.color = color;
  $('#floaters').append(node);
  floaters.push({ node, x, y, age: 0 });
}

function drawFloaters(dt) {
  floaters = floaters.filter((f) => {
    f.age += dt;
    const t = f.age / 1.15;
    if (t >= 1 || f.x >= state.size || f.y >= state.size) { f.node.remove(); return false; }
    const [x, y] = scene.project(f.x, f.y, 0.7 + t * 0.9);
    f.node.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.7 + Math.min(1, t * 6) * 0.3})`;
    f.node.style.opacity = Math.min(1, (1 - t) * 2.2);
    return true;
  });
}

function drawTip() {
  const info = scene.pointer && !covered(scene.canvas, scene.pointer.x, scene.pointer.y) && scene.describe(), tip = $('#tip');   // Das Feld darunter stammt vom letzten Bild, die Maus kann seitdem weg sein
  put(tip, 'hidden', !info);
  if (!info) return;
  const key = `${info.title}|${info.x}|${info.y}|${info.info}`;
  if (tip.dataset.key !== key) {
    tip.dataset.key = key;
    tip.replaceChildren(info.title, el('small', { textContent: `x ${info.x}, y ${info.y}` }), el('div', { textContent: info.info }));
  }
  const x = Math.min(scene.pointer.x + 18, scene.width - tip.offsetWidth - 8);
  tip.style.transform = `translate(${x}px, ${scene.pointer.y + 18}px)`;
}

let mission, toastTimer;
/** Aussehen der Drohne nach Wahl, Erfolgen und gekauften Upgrades. */
const droneLook = () => allowed(game.desk.look, state.earned.length);
function dressDrone() {
  const look = droneLook(), key = JSON.stringify([look, state.levels]);
  if (dressDrone.key === key) return;
  dressDrone.key = key;
  scene.dress(look, LAMPS[look.lamp][0], state.levels);
}

let devMood = null;   // im Entwicklermodus gewählte Stimmung
/** Wie weit man im Spiel ist, 0 bis 1, gemessen an den Abschnitten. */
function journey() {
  if (devMood !== null) return devMood;
  const sections = [...new Set(game.missions.map((m) => m.section[0]))];
  return state.mission == null ? 1 : sections.indexOf(game.missions[state.mission].section[0]) / sections.length;
}

/** Bis zum Umzug an Tag 9 sitzt man im kleinen Boot, danach in der Meridian. Wer zurückspringt, sitzt wieder im kleinen */
const inSkiff = () => state.mission != null && state.mission < game.missions.findIndex((m) => m.key === 'counting');
let moving = false;
function drawBoat(fresh) {
  const small = inSkiff();
  if (small === document.documentElement.classList.contains('skiff') || moving) return;
  if (fresh || view !== 'play' || document.hidden) return void dress(small);
  moving = true;
  leave().then((stay) => (stay ? dress(inSkiff()) : !inSkiff() && game.story ? voyage() : move(inSkiff(), { calm: $('#still').checked, sound: { off: () => sound.dark(), on: (pitch) => sound.light(pitch) } }))).finally(() => { moving = false; refit(); });
}
/** Erst die Belohnung zu Ende zeigen, dann das Licht aus. Wer inzwischen im Hauptmenü ist, zieht ohne Umstände um */
async function leave() {
  await new Promise((done) => setTimeout(done, 400));
  for (const last = performance.now() + 12000; performance.now() < last && (!$('#toast').hidden || messages.list.length); ) await new Promise((done) => setTimeout(done, 150));
  return view !== 'play' || document.hidden;
}

function drawMission() {
  if (state.mission !== mission) {
    drawBoat(mission === undefined);
    // Beim ersten Bild und nach „Neues Spiel“ gibt es nichts zu feiern
    if (mission !== undefined) missionDone(mission, state.mission ?? game.missions.length);
    mission = state.mission;
    sound.setMood(journey());
    scene.setSea(journey());
    missionSince = performance.now();
    coach?.forget(taskNumber());   // keine Tipps der alten Mission stehen lassen, auch wenn die Hilfe gerade offen ist
    drawMission.card = null;
  }
  const again = state.training, index = taskNumber(), free = index == null ? state.free : null, card = `${index} ${Boolean(again)} ${free ? `${free.title} ${free.done}` : ''}`;
  if (drawMission.card !== card) {
    drawMission.card = card;
    voice?.stop();
    const box = $('#mission'), total = game.missions.length, m = tasks()[index], bar = el('i');
    const [section, place, size] = m?.section ?? [];
    bar.style.setProperty('--n', m && size <= 40 ? size : 1);
    bar.style.setProperty('--p', `${m ? (place - 1) / size * 100 : 100}%`);   // im freien Spiel siehe unten
    box.querySelector('.mission-count').replaceChildren(...m ? [el('span', { className: 'section-name', textContent: `${section}:` }), el('span', { textContent: tr(`${place} von ${size}`, `${place} of ${size}`) })] : [state.free ? tr('Aufgabe des Tages', 'Task of the day') : tr('Alle Missionen erfüllt', 'All missions completed')], bar,
      ...(again && !m.project ? [el('span', { className: 'badge', textContent: tr('Übung', 'Practice') })] : []),
      ...(m?.challenge ? [el('span', { className: 'badge', textContent: tr('Köpfchen', 'Think smart') })] : []));
    $('#mission-all').replaceChildren(tr('Alle Missionen', 'All missions'), ...(state.mission == null ? [] : [el('small', { textContent: `${state.mission + 1} / ${total}` })]));
    $('#mission-all').ariaLabel = state.mission == null ? tr('Alle Missionen', 'All missions') : tr(`Alle Missionen, du bist bei Nummer ${state.mission + 1} von ${total}`, `All missions, you are at number ${state.mission + 1} of ${total}`);
    box.querySelector('.mission-count').title = m && !m.project ? tr(`Mission ${index + 1} von ${total}`, `Mission ${index + 1} of ${total}`) : '';
    box.querySelector('h2').textContent = m?.title ?? state.free?.title ?? tr('Jetzt die Kür', 'The final challenge');
    box.querySelector('p').textContent = m?.text ?? (state.free ? state.free.done ? tr('Für heute geschafft. Unter „Ziele“ kannst du dir selbst etwas vornehmen.', 'Done for today. Under “Goals” you can set yourself something.') : state.free.text : null) ?? tr('Schreib ein einziges Skript, das ganz allein von null bis zur Tiefseestation spielt.', 'Write a single script that plays from zero to the deep-sea station all by itself.');
    $('#mission-news').hidden = !m || Boolean(m.project);
    $('#mission-buy').hidden = !m?.upgrade;
    $('#mission-free').hidden = !free;
    drawFold();
    for (const n of Object.values(nodes)) n.node.classList.toggle('goal', n.key === m?.upgrade);
    drawMission.goals = null;
  }
  $('#mission-news').classList.toggle('new', index != null && !again && !explained(tasks()[index]));
  const goals = free ? [...(free.done ? [] : free.goals), ...(free.own && !free.own.done ? free.own.goals : [])] : state.goals, key = JSON.stringify(goals);
  if (drawMission.goals !== key) {
    drawMission.goals = key;
    drawMission.names = goals.map(([item, , need, label]) => `${item}${need}${label ?? ''}`).join();
    $('#mission .goals').replaceChildren(...bars(goals.map(([item, have, need, label]) => [item, have, need, label ?? `${resources[item].name} ${tasks()[index]?.per ?? ''}`]), resources, number));
    // Der Balken über der Aufgabe des Tages: wie weit alle ihre Ziele zusammen sind
    if (free) $('#mission .mission-count i').style.setProperty('--p', `${free.done ? 100 : free.goals.reduce((sum, [, have, need]) => sum + Math.min(1, have / need), 0) / Math.max(1, free.goals.length) * 100}%`);
    // Eingeklappt zählt nur, was am weitesten weg ist
    const [item, have, need] = [...goals].sort((a, b) => a[1] / a[2] - b[1] / b[2])[0] ?? [];
    $('#mission-brief').textContent = item ? `${number(Math.min(have, need))} / ${amountOf(item, need)}` : '';
  }
  const almost = $('#mission-almost'), right = !state.missing.length && !again?.done && state.ready, go = right && !program().running;
  const close = again?.done ? null : state.missing.length ? state.long : state.almost;
  const [kind, head, hint] = close ? state.unsure ? ['unsure', tr('Noch nicht geprüft', 'Not checked yet'), close] : ['almost', tr('Fast geschafft', 'Almost there'), close]
    : go ? ['ready', tr('Sieht richtig aus!', 'Looks right!'), tr('Klick auf Start und sieh zu, was dein Programm macht.', 'Click Start and watch what your program does.')]
      : right && program().paused === null ? ['watch', tr('Läuft!', 'Running!'), tr('Sieh in Ruhe zu. Weiter geht es, sobald du alles einmal gesehen hast.', 'Take your time and watch. It goes on once you have seen everything once.')] : ['', '', ''];
  put(almost, 'hidden', !kind);
  if (almost.className !== kind) { almost.className = kind; almost.firstChild.textContent = head; }
  put(almost.lastChild, 'textContent', hint);
  drawAsk();
  drawPractice();
  drawRiddles();
  drawProjects();
  drawWanted();
  drawJump();
  const buy = goals.length > 0 && goals.every(([, have, need]) => have >= need), wants = Boolean(tasks()[index]?.upgrade);
  $('#mission-buy').classList.toggle('call', buy);
  $('#mission-buy').classList.toggle('goal', wants && !buy);   // leuchten soll immer nur eins, hier reicht vorher ein Pfeil
  $('#open-upgrades').classList.toggle('goal', wants);
  const buying = buy ? tr('Jetzt kaufen', 'Buy now') : $('#mission').classList.contains('brief') ? 'Upgrades' : tr('Upgrades öffnen', 'Open upgrades');
  if ($('#mission-buy').textContent !== buying) $('#mission-buy').textContent = buying;
  const task = tasks()[index], ready = task?.bench && !state.missing.length && !state.broken && state.practice === current;
  $('#run').classList.toggle('call', !program().running && !again?.done && (again ? ready || state.ready : mission === 0 || ready || state.ready || (goals.length > 0 && !buy)));
  drawNews();
  drawHelpButton();
  offerNews();
  offerTip();
}

/** Auf der Karte ist immer alles ganz zu sehen, auch in kleinen Fenstern mit großer Schrift: Erst rücken die Ziele zusammen, dann werden
 *  Kapitel und Knöpfe kürzer. Reicht das nicht, rollen Text und Ziele gemeinsam, und Überschrift und Knöpfe bleiben stehen. Bleibt dafür
 *  keine Höhe, weicht zuletzt die Zeile mit dem Kapitel (.bare): Wo man ist, steht auch unter „Alle Missionen“ */
const NEAR = ['near', 'brief', 'roll', 'bare'];
/** Ein neues Rätsel oder Projekt leuchtet, bis man es einmal geöffnet hat, und pulsiert, solange sonst nichts pulsiert: Der nächste Schritt geht vor (#322) */
function drawNews() {
  const busy = document.querySelector('.call:not([hidden]), #mission-news.new:not([hidden])'), { riddle, project } = offers.now ?? {};
  for (const [id, kind, item] of [['#mission-riddle', 'riddle', riddle], ['#mission-project', 'project', project]]) {
    const button = $(id), lit = Boolean(item) && !button.hidden && !seen.has(`opened:${kind}:${item.key}`);
    button.classList.toggle('lit', lit); button.classList.toggle('beat', lit && !busy);
  }
}
/** Was nebenbei gekauft werden soll, siehe orders.py. Der Knopf leuchtet, sobald es reicht */
function drawWanted() {
  const button = $('#mission-wanted'), [key, level] = (!state.training && state.wanted?.[0]) || [], more = (state.wanted?.length ?? 0) - 1, n = nodes[key];
  put(button, 'hidden', !n);
  if (!n) return;
  const text = level > 1 ? tr(`${n.title} Stufe ${level} kaufen`, `Buy ${n.title} level ${level}`) : tr(`${n.title} kaufen`, `Buy ${n.title}`);
  if (button.textContent !== text || drawWanted.more !== more) {
    button.textContent = text;
    drawWanted.more = more;
    button.ariaLabel = tr(`Jetzt dran: „${n.title}“ Stufe ${level} kaufen`, `Up now: buy “${n.title}” level ${level}`) + (more > 0 ? tr(`, und ${more} weitere`, `, and ${more} more`) : '');
    button.title = tr(`Kauf nebenbei „${n.title}“ Stufe ${level}, sobald du genug hast: ${Object.entries(n.costs[level - 1]).map(([k, v]) => amountOf(k, v)).join(', ')}.`,
      `Buy “${n.title}” level ${level} along the way, as soon as you have enough: ${Object.entries(n.costs[level - 1]).map(([k, v]) => amountOf(k, v)).join(', ')}.`);
  }
  button.classList.toggle('call', partOf(n).able);
}
function fitMission() {
  const box = $('#mission'), text = $('#mission p'), root = document.documentElement;
  const key = [box.clientWidth, innerWidth, innerHeight, root.style.getPropertyValue('--type'), root.dataset.font, fonts(), box.className.includes('folded'), drawMission.card,
    ...$('#mission .goals').children.length ? [drawMission.names] : [], ...['#mission-note', '#variables', '#slow'].map((id) => $(id).hidden), ...[...$('#mission .mission-actions').children].map((n) => n.hidden || n.textContent)].join('|');
  if (fitMission.key === key || !text.clientWidth) return;
  fitMission.key = key;
  const top = text.scrollTop, range = document.createRange(), buy = $('#mission-buy'), long = tr('Upgrades öffnen', 'Open upgrades');
  range.selectNodeContents(text);
  box.classList.remove(...NEAR);
  // Lieber drei Zeilen Text als zwei. Nur wenn auch das Kürzen dafür nicht reicht, bleiben zwei
  for (const [lines, trims] of [[3, ['', 'near', 'brief']], [2, ['brief', 'roll']]]) {
    let fits = false;
    for (const trim of trims) {
      if (trim) box.classList.add(trim);
      if ([long, 'Upgrades'].includes(buy.textContent)) buy.textContent = box.classList.contains('brief') ? 'Upgrades' : long;
      const line = parseFloat(getComputedStyle(text).lineHeight);
      text.style.setProperty('--tall', `${Math.min(Math.ceil(range.getBoundingClientRect().height), Math.floor(lines * line))}px`);
      if ((fits = box.scrollHeight <= box.clientHeight + 1)) break;
    }
    if (fits) break;
  }
  if (box.classList.contains('roll') && $('#mission .mission-body').clientHeight < 2 * parseFloat(getComputedStyle(text).lineHeight)) box.classList.add('bare');
  text.scrollTop = top;
  fitMission.key = key.replace(long, 'Upgrades');
}

/** Eingeklappt bleibt die Karte nur für diese Mission. Bei der nächsten geht sie wieder auf, man kennt die Aufgabe ja noch nicht. */
const foldKey = () => `${game.run_id}:${tasks()[taskNumber()]?.key ?? 'end'}`;
function drawFold() {
  const folded = store.get('folded') === foldKey(), button = $('#mission-fold');
  $('#mission').classList.toggle('folded', folded);
  button.ariaExpanded = String(!folded);
  button.ariaLabel = button.title = folded ? tr('Aufgabe ausklappen', 'Show the task') : tr('Aufgabe einklappen, mehr Platz für den Code', 'Fold the task away, more room for the code');
}
function fold(on) { store.set('folded', on ? foldKey() : ''); drawFold(); }

/** Die Ausgabe ist klein, solange nichts darin steht. Erst nach einer Weile, sonst springt der Code bei jedem Start. */
function drawConsole() {
  const panel = $('#panel').classList, empty = !outputOf(current).childElementCount && !(Number(store.get('console', 0)) > 0);
  if (!empty) { drawConsole.since = null; panel.remove('quiet'); return; }
  drawConsole.since ??= performance.now();
  if (performance.now() - drawConsole.since > 3000 && !panel.contains('quiet')) panel.add('quiet');
}

/** Nach einem Fehler steht alles sofort an seinem Platz: Verschwinden die Leisten unter der Ausgabe erst beim nächsten Takt,
 *  rutscht „Erklär mir den Fehler“ weg, während man es anklickt. */
function settle() {
  drawMission();
  drawControls();
  drawOutdated();
  drawConsole();
  refit();
  toEnd(outputOf(current), true);
}

// input(): Das Programm wartet, bis hier eine Antwort steht
function drawAsk() {
  const { ask, running } = program(), box = $('#ask'), open = ask !== null, key = open ? `${isPractice(current)} ${ask}` : '', was = !box.hidden;
  if (open === was && box.dataset.key === key) return;
  box.hidden = !open;
  box.dataset.key = key;
  if (!open) { if (was && running) editor.focus(); return; }
  box.querySelector('label').textContent = ask || tr('Dein Programm wartet auf eine Antwort:', 'Your program is waiting for an answer:');
  $('#ask-field').value = '';
  $('#ask-field').focus();
}
const answer = guard(async (e) => {
  e.preventDefault();
  const text = $('#ask-field').value;
  $('#ask-field').value = '';
  await api('answer', { text, name: current });
});

// Übungen: eine eigene Datei neben der Farm, für die aktuelle Mission oder zum Wiederholen einer früheren
const taskNumber = () => state.training?.index ?? state.mission;
const farmFile = () => { const last = store.get('farm', 'main.py'); return last in scripts ? last : Object.keys(scripts).find((n) => !isPractice(n)); };
const toFarm = () => { const name = farmFile(); if (name) openScript(name); editor.focus(); };

/** index: diese frühere Mission noch einmal, sonst die Übung der aktuellen. */
const openPractice = guard(async (index = null) => {
  await save();
  const missed = index !== null && state.skipped.includes(index);
  const { name, content } = await api('practice', index === null ? {} : { key: tasks()[index].key });
  if (index !== null) { emptyOutput(labOutput); drawPractice.missed = missed ? index : null; drawPractice.paid = state.projects.includes(tasks()[index].key); }
  if (scripts[name] !== content) {
    scripts[name] = disk[name] = content;
    if (name === current) editor.text = content; else editor.forget(name);
  }
  openScript(name);
  editor.focus();
  if (missed) openNews(index);   // übersprungen heißt: noch nie erklärt bekommen
});
const endPractice = guard(async () => {
  toFarm();
  await api('end_practice');
  emptyOutput(labOutput);
});

function drawPractice() {
  const { training, practice, refresh } = state, key = JSON.stringify([training, practice, refresh, current, game.experienced, tour.active, farmFile()]);
  if (drawPractice.key === key) return;
  const project = tasks()[training?.index]?.project ? tasks()[training.index] : null;
  if (training?.done && drawPractice.done !== training.index) {
    sound.mission(tasks()[training.index]?.challenge ? 'smart' : '');
    const pay = (project ? !drawPractice.paid : drawPractice.missed === training.index) ? payLater([training.index], 12000) : null;
    if (project) notify(tr('Projekt geschafft', 'Project complete'), project.title, tr('Das kommt ins Logbuch: ganz allein gebaut.', 'One for the logbook: built all by yourself.'), '', { pay });
    else notify(tr('Übung geschafft', 'Exercise complete'), game.missions[training.index].title, tr('Das sitzt. Abgehakt im Logbuch.', 'You’ve got it. Ticked off in the logbook.'), '', { pay });
  }
  drawPractice.key = key;
  drawPractice.done = training?.done ? training.index : null;
  const stray = isPractice(current) && current !== practice, open = $('#mission-file');
  open.hidden = !stray && (!practice || current === practice);
  open.textContent = practice ? project ? tr('Projekt öffnen', 'Open project') : tr('Übung öffnen', 'Open exercise') : tr(`Weiter in ${farmFile()}`, `Continue in ${farmFile()}`);
  open.classList.toggle('call', !training?.done);
  open.onclick = () => (practice ? openPractice() : toFarm());
  const end = $('#mission-end');
  end.hidden = !training;
  end.textContent = training?.done ? tr('Zurück zur Mission', 'Back to the mission') : project ? tr('Projekt pausieren', 'Pause project') : tr('Übung beenden', 'End exercise');
  end.classList.toggle('call', Boolean(training?.done));
  const note = $('#mission-note');
  note.hidden = !training;
  note.textContent = training?.done ? tr('Geschafft!', 'Done!') : training?.field ? tr('Du siehst ein Übungsfeld. Deine Farm arbeitet im Hintergrund weiter.', 'You are looking at a practice field. Your farm carries on in the background.')
    : tr('Deine Farm arbeitet dabei weiter.', 'Your farm carries on meanwhile.');
  $('#open-upgrades').disabled = Boolean(training?.field);
  if (training?.field && !$('#upgrades').hidden) sheet('#upgrades', false);
  const offer = refresh !== null && !training && !game.experienced && !tour.active, row = $('#refresh');
  row.hidden = !offer;
  $('#mission-all').classList.toggle('dot', offer);
  if (offer) row.querySelector('span').textContent = `${tr('Kurz auffrischen', 'Quick refresher')}: ${tr(`„${game.missions[refresh].title}“`, `“${game.missions[refresh].title}”`)}`;
  drawFiles();
}

/** Was die Karte anbietet: das neueste offene Rätsel oder Projekt, bis es gelöst oder weggelegt ist. Weggelegt gilt auch für alle davor. */
function offerOf(kind, open, solved) {
  const aside = Math.max(-1, ...open.filter((x) => seen.has(`aside:${kind}:${x.key}`)).map((x) => x.after));
  return open.findLast((x) => x.after > aside && !solved(x)) ?? null;
}
const putAside = (kind, open) => { if (open.length) seen.add(`aside:${kind}:${open.at(-1).key}`); };
/** Beides nebeneinander wäre zu viel: Das ältere wartet, bis das neuere erledigt ist */
function offers() {
  const riddle = offerOf('riddle', openRiddles(), (r) => state.riddles.includes(r.key)), project = offerOf('project', openProjects(), (p) => state.projects.includes(p.key));
  return offers.now = { riddle: riddle && !(project?.after > riddle.after) ? riddle : null, project: project && !(riddle?.after > project.after) ? project : null };
}
/** Steht im Menü und in den Fenstern: wann das nächste kommt. what: Rätsel oder Projekt */
function coming(all, open) {
  const next = all[open.length], m = next && game.missions[next.after], key = all === game.riddles;
  return !m ? '' : key ? tr(`Das ${open.length ? 'nächste' : 'erste'} Rätsel kommt nach Mission ${next.after + 1}: „${m.title}“.`, `The ${open.length ? 'next' : 'first'} puzzle comes after mission ${next.after + 1}: “${m.title}”.`)
    : tr(`Das ${open.length ? 'nächste' : 'erste'} Projekt kommt nach Mission ${next.after + 1}: „${m.title}“.`, `The ${open.length ? 'next' : 'first'} project comes after mission ${next.after + 1}: “${m.title}”.`);
}
const menuCount = (all, open, solved) => (open.length ? `${open.filter(solved).length} / ${open.length}` : tr(`ab Mission ${all[0].after + 2}`, `from mission ${all[0].after + 2}`));

// Rätsel gibt es zu Missionen, die schon geschafft sind
let riddles;
const openRiddles = () => game.riddles.filter((r) => r.after < (state.mission ?? game.missions.length));
function drawRiddles() {
  const key = [state.mission, state.riddles, state.projects, Boolean(state.training), game.desk.seen.length].join();
  if (drawRiddles.key === key) return;
  drawRiddles.key = key;
  const { riddle } = offers(), button = $('#mission-riddle');
  button.hidden = !riddle || Boolean(state.training);
  button.classList.toggle('fresh', riddle?.after === state.mission - 1);
  button.onclick = () => { seen.add(`opened:riddle:${riddle.key}`); riddles.open(riddle); };
  $('#open-riddles small').textContent = menuCount(game.riddles, openRiddles(), (r) => state.riddles.includes(r.key));
}
function openRiddleWindow() {
  if (openRiddles().length) { riddles.open(); return; }
  dialog({ title: tr('Rätsel', 'Puzzles'), cancel: null, text: `${tr('In den Rätseln liest du Code, statt ihn zu schreiben. Sie sind freiwillig und bringen eine kleine Belohnung.', 'In the puzzles you read code instead of writing it. They are voluntary and bring a small reward.')}\n\n${coming(game.riddles, [])}` });
}

// Projekte: genauso, nur werden sie wie eine Übung gespielt
const openProjects = () => game.projects.filter((p) => p.after < (state.mission ?? game.missions.length));
function drawProjects() {
  const key = [state.mission, state.riddles, state.projects, Boolean(state.training), game.experienced, Boolean(state.free), game.desk.seen.length].join();
  if (drawProjects.key === key) return;
  drawProjects.key = key;
  const all = openProjects(), { project } = offers();
  $('#mission-project').hidden = Boolean(state.training) || !project;
  $('#mission-project').classList.toggle('fresh', project?.after === state.mission - 1);
  $('#open-takeaway').hidden = !all.length && !game.experienced;
  $('#open-head').hidden = !stationsAhead().length;
  $('#open-free').hidden = !state.free;
  $('#open-projects small').textContent = menuCount(game.projects, all, (p) => state.projects.includes(p.key));
}
function openProjectList() {
  $('#menu').hidden = true;
  const open = openProjects(), busy = tasks()[state.training?.index]?.key;
  if (offers().project) seen.add(`opened:project:${offers().project.key}`);
  showProjects($('#projects'), { open, busy, done: (p) => state.projects.includes(p.key), begun: (p) => Boolean(scripts[`practice_${p.key}.py`]?.trim()),
    prize: (p) => rewardText([tasks().indexOf(p)]), coming: coming(game.projects, open),
    aside: offers().project ? () => putAside('project', openProjects()) : null,
    start: (p) => (busy === p.key ? openPractice() : openPractice(tasks().indexOf(p))) });
}

async function openTakeaway() {
  $('#menu').hidden = true;
  await save();
  showTakeaway($('#takeaway'), { programs: (await api('programs')).programs,
    fix: (name, line) => { openScript(name); editor.show(line); },
    save: async (name) => {
      const { file, data } = await api('take', { name });
      download(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'application/octet-stream' }), '', file);
      return file;
    } });
}

/** Alle Missionen nach Abschnitten: frühere noch einmal machen, übersprungene nachholen. */
function showMissions() {
  const box = $('#missions'), now = state.mission ?? game.missions.length, sections = new Map();
  game.missions.forEach((m, i) => { const name = m.section[0]; if (!sections.has(name)) sections.set(name, []); sections.get(name).push(i); });
  const all = $('#missions-total'), finished = now - state.skipped.filter((i) => i < now).length;
  all.querySelector('span').textContent = tr(`${finished} von ${game.missions.length} geschafft`, `${finished} of ${game.missions.length} done`);
  all.style.setProperty('--p', `${finished / game.missions.length * 100}%`);
  const other = (i) => i < now && !state.skipped.includes(i) && Boolean(game.missions[i].better);   // zweite Wege gibt es erst, wenn der erste geschafft ist
  const place = taskNumber() ?? game.missions.length - 1, prize = (i) => (game.missions[i].reward.length ? ` · ${tr('Belohnung', 'Reward')}: ${rewardText([i])}` : '');
  box.querySelector('.missions-list').replaceChildren(...[...sections].map(([name, list]) => {
    const done = list.filter((i) => i < now && !state.skipped.includes(i)).length, missed = list.filter((i) => i < now && state.skipped.includes(i)).length;
    return el('details', { open: list.includes(place), now: list.includes(place) }, el('summary', {}, name, el('small', {}, `${done} ${tr('von', 'of')} ${list.length}`,
      ...(missed ? [el('em', { textContent: tr(`${missed} übersprungen`, `${missed} skipped`) })] : []))),
    ...(list[0] <= now ? [el('div', { className: 'story' }, drawing(game.missions[list[0]].picture), el('p', { textContent: game.missions[list[0]].story }),
      ...(done === list.length ? [el('b', { className: 'stamp', textContent: tr('Kapitel geschafft', 'Chapter done') })] : []))] : []),
    ...(list[0] === 0 ? [el('button', { type: 'button', className: 'again', textContent: `${tr('Noch einmal ansehen', 'Watch again')}: ${tr('Wie alles begann', 'How it all began')}`, onclick: () => { box.close(); opening(true); } })] : []),
    ...(state.mission >= game.missions.findIndex((m) => m.key === 'counting') && list.some((i) => game.missions[i].key === 'counting') ? [el('button', { type: 'button', className: 'again', textContent: `${tr('Noch einmal ansehen', 'Watch again')}: ${tr('Der Umzug', 'Moving in')}`, onclick: () => { box.close(); guard(voyage)(true); } })] : []),
    ...['surface', 'station'].filter((key) => state[key === 'surface' ? 'won' : 'station'] !== null && list.some((i) => game.missions[i].key === key)).map((key) => el('button', { type: 'button', className: 'again',
      textContent: `${tr('Noch einmal ansehen', 'Watch again')}: ${game.endings[key][1]}`, onclick: () => { box.close(); finale(key, true); } })),
    el('ul', {}, ...list.map((i) => {
      const m = game.missions[i], skipped = i < now && state.skipped.includes(i), kind = i > now ? 'later' : i === now ? 'now' : skipped ? 'skipped' : 'done';
      const row = el('li', { className: kind, index: i }, el('span', {}, m.title, el('small', { className: kind === 'done' ? 'stamp' : '', textContent: { later: tr('kommt noch', 'still to come'), now: tr('deine Mission', 'your mission'), skipped: tr('übersprungen', 'skipped'), done: tr('geschafft', 'done') }[kind] + (kind === 'now' || kind === 'skipped' ? prize(i) : '') })));
      if (kind === 'done' && m.stars) {
        const mine = state.stars[m.key] ?? '';
        row.firstChild.append(el('small', { className: 'stars', title: tr('Selbst gelöst: ohne die Lösung anzusehen. Kurz gefasst: höchstens so viele Anweisungen wie die Lösung.', 'Solved on your own: without looking at the solution. Kept short: no more statements than the solution.') },
          ...Object.entries(STARS()).map(([k, name]) => el('span', { className: mine.includes(k) ? 'got' : '', textContent: `${mine.includes(k) ? '★' : '☆'} ${name}` }))));
      }
      if (i < now && !m.upgrade) {
        const text = skipped ? tr('Nachholen', 'Catch up') : tr('Noch einmal', 'Do it again');
        const button = el('button', { type: 'button', textContent: text, onclick: () => { box.close(); openPractice(i); } });
        button.ariaLabel = `${text}: ${m.title}`;
        row.append(button);
      }
      if (other(i)) {
        const button = el('button', { type: 'button', textContent: tr('Geht auch so', 'Another way'), onclick: () => showBetter(m) });
        button.ariaLabel = `${button.textContent}: ${m.title}`;
        row.append(button);
      }
      return row;
    })));
  }));
  const find = $('#missions-find input'), filters = [...$('#missions-find').querySelectorAll('button')], empty = el('p', { className: 'nothing', textContent: tr('Dazu gibt es keine Mission.', 'There is no mission for that.') });
  const words = (m) => [m.title, m.text, m.teaches, ...m.concepts.map((page) => page.title), ...m.names.flat()].join(' ').toLowerCase();
  box.querySelector('.missions-list').prepend(empty);
  let filter = 0;
  const search = () => {
    const wanted = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean), all = !wanted.length && !filter;
    let hits = 0;
    for (const part of box.querySelectorAll('.missions-list details')) {
      let here = 0;
      for (const row of part.querySelectorAll('li')) {
        const m = game.missions[row.index];
        row.hidden = !(wanted.every((word) => words(m).includes(word)) && (filter !== 1 || m.challenge) && (filter !== 2 || other(row.index)) && (filter !== 3 || row.className === 'skipped'));
        if (!row.hidden) here++;
      }
      part.hidden = !here;
      part.open = all ? part.now : here > 0;
      part.classList.toggle('found', !all);   // dann ohne Logbuch dazwischen
      hits += here;
    }
    empty.hidden = hits > 0;
    box.querySelector('.missions-list').scrollTop = 0;   // der erste Treffer steht oben
    if (all) (box.querySelector('li.now') ?? box.querySelector('details[open]'))?.scrollIntoView({ block: 'center' });
    filters.forEach((button, i) => { button.ariaPressed = String(i === filter); });
  };
  find.value = '';
  find.oninput = search;
  filters.forEach((button, i) => { button.onclick = () => { filter = i; search(); }; });
  filters[2].hidden = !game.missions.some((_, i) => other(i));
  filters[3].hidden = !state.skipped.some((i) => i < now);
  sound.open();
  box.showModal();
  box.querySelector('.missions-list').focus();
  search();   // erst im offenen Fenster lässt sich zur jetzigen Mission blättern
}

/** Ein zweiter Weg zum selben Ziel, freiwillig. */
function showBetter(m) {
  const box = $('#better'), [mine, other] = box.querySelectorAll('pre');
  mine.replaceChildren(...paint(m.solution));
  other.replaceChildren(...paint(m.better[0]));
  box.querySelector('p').textContent = m.better[1];
  box.querySelector('.close').onclick = () => box.close();
  sound.open();
  box.showModal();
}

/** Alle Python-Themen nach Abschnitten: was schon erklärt wurde und was noch kommt. */
function showTopics() {
  const box = $('#topics'), now = state.mission ?? game.missions.length, sections = new Map();
  let known = 0, total = 0;
  game.missions.forEach((m, i) => {
    if (!m.topics.length) return;
    if (!sections.has(m.section[0])) sections.set(m.section[0], []);
    const done = i < now && !state.skipped.includes(i);
    total += m.topics.length;
    if (done) known += m.topics.length;
    for (const title of m.topics) sections.get(m.section[0]).push({ title, i, done });
  });
  const all = box.querySelector('.total');
  all.querySelector('span').textContent = tr(`${known} von ${total} Themen`, `${known} of ${total} topics`);
  all.style.setProperty('--p', `${known / total * 100}%`);
  box.querySelector('.topics-list').replaceChildren(...[...sections].map(([name, list]) => el('section', {}, el('h3', {}, name, el('small', { textContent: `${list.filter((t) => t.done).length} ${tr('von', 'of')} ${list.length}` })),
    el('ul', {}, ...list.map(({ title, i, done }) => el('li', {}, done || i <= now
      ? el('button', { type: 'button', className: done ? 'done' : '', textContent: `${done ? '✓ ' : ''}${title}`, onclick: () => { box.close(); $('#missions').close(); openNews(i); } })
      : el('span', { textContent: title })))))));
  box.querySelector('.close').onclick = () => box.close();
  sound.open(true);
  box.showModal();
  box.querySelector('.topics-list').focus();
  [...box.querySelectorAll('.topics-list .done')].at(-1)?.scrollIntoView({ block: 'center' });
}

// Alles Neue erklärt ein eigenes Fenster, einmal je Mission und Spielstand
let news, missionSince = 0;
const explained = (m) => seen.has(`news:${m.key}`);

/** Die erste Mission im selben Abschnitt. Bei ihr steht der Logbuch-Eintrag. */
const sectionStart = (index) => game.missions[index - game.missions[index].section[1] + 1];

/** told: vorher den Logbuch-Eintrag des Abschnitts zeigen, falls er noch neu ist */
function openNews(index = taskNumber(), told = false) {
  const m = game.missions[index];
  if (!m) return;
  const start = sectionStart(index), story = told && game.story && !seen.has(`log:${start.key}`) ? { title: m.section[0], text: start.story, picture: start.picture } : null;
  if (story) seen.add(`log:${start.key}`);
  if (index === mission) seen.add(`news:${m.key}`);
  $('#mission-news').classList.remove('new');
  sound.open(true);
  news.open(m.concepts, m.book == null ? null : () => showBook(m.book), m.challenge, m.names, story, game.pictures[m.book]);
}

// Was die Hand gerade macht: Geht mitten in einem Klick ein Fenster auf, kommt der Klick nie an
const hand = { down: false, at: 0 };
for (const kind of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
  addEventListener(kind, (e) => { hand.down = e.buttons > 0 && kind !== 'pointercancel'; hand.at = performance.now(); }, { capture: true, passive: true });
}

/** Öffnet das Fenster von selbst, aber nie mitten im Tippen oder Klicken und nicht über etwas anderem. */
/** Geht gleich von selbst eine Erklärung auf? Solange wartet alles andere, und der Knopf zeigt, dass sie unterwegs ist (#320) */
function newsDue() {
  const m = game.missions[mission];
  return Boolean(m && view === 'play' && state.reset !== offerNews.stale && !state.training && !explained(m) && !game.experienced && !tour.active && typed <= missionSince + 800 && program().paused === null && $('#upgrades').hidden && $('#handbook').hidden && $('#menu').hidden);
}
function offerNews() {
  put($('#mission-news'), 'title', newsDue() ? tr('Geht gleich von selbst auf. Klick, wenn du nicht warten willst.', 'Opens by itself in a moment. Click if you don’t want to wait.') : '');
  $('#mission-news').classList.toggle('soon', newsDue());
  const m = game.missions[mission], now = performance.now();
  if (state.reset === offerNews.stale) return;
  if (!m || state.training || explained(m) || game.experienced || view !== 'play' || tour.active) return;
  if (m.key === 'first_run' && !seen.has('tour')) return;   // gleich beginnt die Einführung
  if (typed > missionSince + 800) return;   // Wer schon weiterschreibt, wird nicht unterbrochen. Der Knopf „Erklärung“ leuchtet
  if (moving || messages.list.some((x) => x.first) || now < (messages.gate ?? 0) || now - missionSince < 2600 || now - typed < 1500 || hand.down || now - hand.at < 700 || document.querySelector('dialog[open]')) return;
  if (!$('#upgrades').hidden || !$('#handbook').hidden || !$('#menu').hidden) return;
  if (program().paused !== null) return;   // wer gerade Schritt für Schritt zusieht, wird nicht unterbrochen
  openNews(mission, true);
}

// Hilfe-Blatt: solange es offen ist, fragt es immer wieder nach, wo es gerade hakt
let stopwatch, voice, coach, tour, sights, board, typed = 0, progress = { at: 0 };
const helpOpen = () => !$('#coach').hidden;

function toggleHelp(open = !helpOpen()) {
  if (!state) return;
  sheet('#coach', open);
  if (open) { failed = false; progress.at = performance.now(); coach.forget(taskNumber()); guard(() => coach.refresh())(); }
}

setInterval(() => {
  // Nicht mitten im Tippen dazwischenreden
  if (view === 'play' && state && coach && helpOpen() && performance.now() - typed > 900) coach.refresh().catch(() => {});
}, 800);

/** Der Hilfe-Knopf leuchtet nach einem Fehler oder wenn es drei Minuten lang nicht weitergeht. */
let failed = false;   // oder wann
function drawHelpButton() {
  const { running } = program(), key = JSON.stringify([taskNumber(), state.levels]), now = performance.now();
  // Bei einer Köpfchen-Aufgabe reicht es nicht, dass irgendetwas hereinkommt
  const earning = state.running && !game.missions[state.mission]?.per && state.goals.some(([item, have, need]) => have < need && state.rates[item] > 0);
  if (progress.key !== key || earning || view !== 'play' || helpOpen()) progress = { key, at: now };
  if (running) failed = false;
  $('#open-coach').classList.toggle('call', !tour.active && !game.experienced && (Boolean(failed) || (taskNumber() !== null && !state.training?.done && now - progress.at > 180000)));
  put($('#open-coach'), 'ariaExpanded', String(helpOpen()));
}

function showBook(chapter, heading) {
  sheet('#handbook', true);   // zuerst, denn wo eine Überschrift steht, weiß der Browser erst im offenen Fenster
  showChapter.reset();
  showChapter(chapter, heading, false);
}

/** Für Leute, die schon programmieren: keine Übungen, Erklärungen zugeklappt, kein Leuchten. */
const setExperienced = guard(async (on) => {
  await api('set_experienced', { on });
  game.experienced = $('#experienced').checked = on;
  // Alle anderen brauchen die Erklärungen, sie werden deshalb gar nicht erst gefragt
  if (!on || !game.explain || store.get('asked-explain') === game.run_id) return;
  store.set('asked-explain', game.run_id);
  const keep = await dialog({ title: tr('Erklärungen anzeigen?', 'Show explanations?'), ok: tr('Ja, zeigen', 'Yes, show them'), cancel: tr('Nein danke', 'No thanks'),
    text: tr('Neben if und while zeigt das Spiel, wie die Frage ausging, und es erklärt, warum nichts passiert ist. Das lässt sich in den Einstellungen jederzeit ändern.',
      'Next to if and while the game shows how the question was answered, and it explains why nothing happened. You can change this in the settings at any time.') });
  if (!keep && $('#dialog').returnValue === 'cancel') await setExplain(false);   // Esc ist kein Nein
});

/** Einstiege, die noch vor einem liegen. */
const stationsAhead = () => game.stations.filter((s) => s.index > (state.mission ?? game.missions.length));
function skipAhead() {
  $('#menu').hidden = true;
  const ahead = stationsAhead(), past = !ahead.length, mix = Math.random();   // am Ende angekommen: nur im Entwicklermodus zu öffnen, dann mit allen
  guard(() => openHeadStart($('#head'), { stations: past ? game.stations : ahead, begun: state.mission !== 0, paint, guard, ask: (answers) => api('placement', { answers, mix }),
    stock: (items) => items.map(([item, amount]) => amountOf(item, amount)),
    begin: guard(async (key) => { await save(); seen.drop('tools:', 'stay:'); await (past ? api('dev', { action: 'jump', key }) : api('head_start', { key })); reload(); }) }))();
}

/** „Deine Befehle“: was man bis hierher benutzt hätte. Nach einem Sprung geht es einmal von selbst auf. */
const openTools = guard(async () => {
  $('#menu').hidden = true;
  const { groups } = await api('toolbox');
  if (!groups.length) return;
  openToolbox($('#tools'), { groups, paint, title: (index) => game.missions[index].title,
    attempt: guard(async (name, code) => {
      if (!(name in scripts)) { await api('save_script', { name, content: code }); scripts[name] = disk[name] = code; }   // was schon da ist, bleibt, wie es ist
      $('#tools').close();
      openScript(name);
      drawFiles();
      editor.focus();
    }),
    catchUp: (index) => { $('#tools').close(); openPractice(index); } });
});

/** Nach einem Sprung doch ein Stück zurück, siehe headstart.back auf dem Server. */
const goEarlier = guard(async () => {
  $('#menu').hidden = true;
  const { places, practice } = await api('earlier');
  if (places.length) openEarlier($('#head'), { places, practice, back: guard(async (key) => { await save(); seen.drop('tools:', 'stay:'); await api('head_back', { key }); reload(); }) });
});

function drawJump() {
  const { jump } = state, bar = $('#earlier');
  put($('#open-back'), 'hidden', !jump);
  put($('#open-tools'), 'hidden', !jump && !state.skipped.length);
  put(bar, 'hidden', !jump?.far || seen.has(`stay:${jump.to}`) || Boolean(state.training) || tour.active || !$('#outdated').hidden);
  if (!jump || seen.has(`tools:${jump.to}`) || view !== 'play' || tour.active || document.querySelector('dialog[open]')) return;
  seen.add(`tools:${jump.to}`);
  openTools();
}

const setExplain = guard(async (on) => {
  await api('set_explain', { on });
  game.explain = $('#explain').checked = on;
  if (on) return;
  document.querySelectorAll('.console .mute, .console .why').forEach((n) => n.remove());
  forgetAnswers();
});

/** Der Knopf unter der Erklärung oder zu den grauen Notizen im Code. Er sagt auch, wo man sie wieder einschaltet. */
const MUTES = 3;   // so oft wird angeboten, die grauen Notizen abzuschalten
function offerMute(output) {
  output.querySelector('.mute')?.remove();
  const why = Boolean(output.querySelector('.why')), offered = Number(store.get('mute', 0));
  if (!why && offered >= MUTES) return;   // wer sie dreimal behalten hat, will sie haben
  if (!why) store.set('mute', offered + 1);
  const text = why ? tr('Nicht mehr zeigen', 'Don’t show again') : tr('Graue Notizen im Code nicht mehr zeigen', 'Don’t show grey notes in the code again')
    + (offered === MUTES - 1 ? tr(' (geht auch später in den Einstellungen)', ' (also possible later in the settings)') : '');
  output.append(el('button', { type: 'button', className: 'mute', textContent: text, onclick: async () => {
    await setExplain(false);
    if (!game.explain) log(tr('Gut, das Spiel erklärt das nicht mehr. Wieder einschalten: Einstellungen, „Erklären, warum nichts passiert ist“.', 'Okay, the game will no longer explain this. To switch it back on: Settings, “Explain why nothing happened”.'), 'info', output);
  } }));
  toEnd(output);
}

// Wie die Fragen von if und while beim letzten Lauf ausgingen. Sie gelten nur für den Text, der dabei lief
let answered = {}, over = [];   // over: Starts, deren Notizen nicht mehr gelten
function forgetAnswers() {
  answered = {};
  over = [state.start, state.lab.start];
  editor.answer([]);
}

function drawAnswers(opened = false) {
  if (!state || !editor) return;
  const { asked, running, paused, start } = program(), key = JSON.stringify([start, asked]);
  if (over.includes(start) || !opened && drawAnswers.key === key) return;
  if (drawAnswers.key !== key && asked.length && !(running && paused === null)) {
    answered = {};
    for (const [file, line, yes, reason, again] of asked) {
      const text = yes === null ? `← ${reason}` : `← ${yes ? tr('Ja', 'Yes') : tr('Nein', 'No')}${again ? tr(' (zuletzt)', ' (last time)') : ''}${reason ? `: ${reason}` : ''}`;   // null: Es fehlen Klammern
      (answered[file] ??= { source: file === current ? editor.text : scripts[file], lines: [] }).lines.push([line, text]);
    }
  }
  if (drawAnswers.key !== key && asked.length && !running) offerMute(outputOf(current));
  drawAnswers.key = key;
  const mine = answered[current];
  if (mine && mine.source === editor.text) editor.answer(mine.lines);
}

// Kleine Hinweise kommen erst, wenn man sie braucht, jeder einmal je Spielstand. Passt es gerade nicht, etwa weil ein Fenster offen ist, wartet der Hinweis
const reached = (key) => { const at = game.missions.findIndex((m) => m.key === key), now = state.mission ?? game.missions.length; return now > at || now === at && explained(game.missions[at]); };
const TIPS = {
  help: () => failed,                          // nach dem ersten Fehler
  fast: () => !$('#pace').hidden,              // sobald der Zeitraffer gekauft ist
  book: () => reached('first_move'),
  step: () => reached('repeat'),
  look: () => game.story && reached('ask'),    // Neugierige erfahren, was da alles herumliegt
};
const TIP_GAP = 40000;   // so viel Ruhe ist zwischen zwei Hinweisen mindestens
function offerTip() {
  const now = performance.now(), m = game.missions[mission];
  if (!game.tips || view !== 'play' || tour.active || state.training || program().paused !== null) { if (view !== 'play') offerTip.entered = now; return; }
  const name = Object.keys(TIPS).find((n) => !seen.has(`tip:${n}`) && TIPS[n]());
  if (!name) return;
  if (name !== 'help') {   // ein Fehler geht vor, alles andere hat Zeit
    if (now - missionSince < 3500 || now - (offerTip.entered ?? 0) < 3500 || now - (offerTip.last ?? -1e9) < TIP_GAP) return;
    if (m && !explained(m) && !game.experienced && typed <= missionSince + 800) return;   // gleich geht die Erklärung der Mission auf
  } else if (now - (failed || now) < 1200) return;
  if (reading() || now - typed < 1500 || hand.down || now - hand.at < 600 || $('#panel').getAnimations().length || document.querySelector('dialog[open]')) return;
  if (['#upgrades', '#handbook', '#menu', '#coach'].some((id) => !$(id).hidden)) return;
  offerTip.last = now;
  seen.add(`tip:${name}`, ...(name === 'fast' ? [`pace:${state.fast[1]}`] : []));
  tour.tip(name);
}
const setTips = guard(async (on) => {
  await api('set_tips', { on });
  game.tips = $('#tips').checked = on;
  if (on) seen.drop('tip:');   // wer sie wieder einschaltet, will sie auch wieder sehen
});

/** Zeitraffer: Der Knopf erscheint, sobald das Upgrade gekauft ist. Übungen laufen immer normal schnell. */
function drawPace() {
  const [pace, best] = state.fast, button = $('#pace'), key = `${pace} ${best} ${isPractice(current)}`;
  if (drawPace.key !== key) {
    drawPace.key = key;
    button.hidden = best === 1 || isPractice(current);
    button.classList.toggle('on', pace > 1);
    button.querySelector('span').textContent = `${pace}×`;
    button.ariaLabel = button.title = tr(`Zeitraffer, jetzt ${pace}×`, `Fast-forward, now ${pace}×`);
  }
  // Beim ersten Mal erklärt ihn ein Hinweis (TIPS), bei einer höheren Stufe reicht eine kurze Einblendung
  if (best < 3 || button.hidden || seen.has(`pace:${best}`) || !seen.has('tip:fast') || view !== 'play' || tour.active) return;
  seen.add(`pace:${best}`);
  notify(tr('Zeitraffer', 'Fast-forward'), tr(`Jetzt auch ${best}× so schnell`, `Now up to ${best}× as fast`), tr('Der Knopf ist unten neben „Stopp“.', 'The button is at the bottom next to “Stop”.'));
}

const nextPace = guard(() => {
  return api('set_pace', { pace: state.fast[0] % state.fast[1] + 1 });
});

/** full: die ganze Einführung aus dem Menü. Beim ersten Start kommt nur das Nötigste. */
function startTour(full = false) {
  seen.add('tour');
  fold(false);
  if (state.mission === 0) seen.add('news:first_run', 'log:first_run');   // beides steht in der Einführung
  sheet('#coach', false);
  tour.start(full, $('#pace').hidden ? [] : ['fast']);
}

/** 1 Knolle, 20 Knollen */
const amountOf = (item, amount) => `${number(amount)} ${amount === 1 ? resources[item].one : resources[item].name}`;

/** Dasselbe als Text: „+20 Knollen, +15 Erz“ */
const rewardText = (indices) => Object.entries(lootOf(indices)).map(([item, amount]) => `+${amountOf(item, amount)}`).join(', ');

const messages = { list: [], since: 0, hold: 0, timer: null };
/** Alle Einblendungen warten in einer Reihe, und jede bleibt so lange, dass man sie lesen kann. */
/** pay: Belohnung aus payLater(). big: Ein ganzer Abschnitt ist geschafft */
function notify(kind, title, text, reward = '', { pay = null, big = false, first = false } = {}) { post({ kind, title, text, reward, pay, big, first, rank: 0 }); }
/** Erfolge und Sterne: Sie kommen nach der Mission und nur, solange man wirklich spielt. */
function cheer(kind, title, text, reward = '', sign = null, extra = false) { post({ kind, title, text, reward, sign, extra, rank: 1 }); }
function post(message) {
  messages.list.push({ ...message, at: performance.now() });
  messages.list.sort((a, b) => a.rank - b.rank);
  nextMessage();
}
function forgetMessages() { for (const { pay } of messages.list) if (pay) for (const item in pay.sum) pay.land(item); messages.list = []; $('#toast').hidden = true; }
/** Gerade erst aufgegangen und noch nicht gelesen? */
const reading = () => !$('#toast').hidden && performance.now() - messages.since < messages.hold;
function nextMessage() {
  clearTimeout(messages.timer);
  const [first] = messages.list, now = performance.now();
  if (!first) return;
  // Ein Erfolg kommt oft einen Augenblick vor der Mission, zu der er gehört. Die soll zuerst zu sehen sein
  const wait = reading() ? messages.since + messages.hold - now : first.rank ? first.at + 700 - now : 0;
  if (wait > 0 || !first.first && newsDue() || tour?.active || document.querySelector('dialog[open]') || (first.rank && view !== 'play')) { messages.timer = setTimeout(nextMessage, Math.max(60, Math.min(wait || 400, 400))); return; }
  let message = messages.list.shift();
  const more = messages.list.filter((m) => m.sign);
  if (message.sign && more.length > 1) {   // viele Erfolge auf einmal: eine gemeinsame Meldung
    const all = [message, ...more];
    messages.list = messages.list.filter((m) => !m.sign);
    message = { ...message, kind: tr(`${all.length} Erfolge auf einmal`, `${all.length} achievements at once`), title: all.map((m) => m.title).join(', '), signs: all.map((m) => m.sign),
      text: all.some((m) => m.extra) ? tr('Neues für deine Drohne ist auch dabei. Schau ins Spielmenü.', 'There is something new for your drone, too. Look in the game menu.') : message.text };
  }
  const { kind, title, text, reward, sign, signs = sign ? [sign] : [], rank, pay, big } = message, toast = $('#toast');
  toast.classList.remove('done'); void toast.offsetWidth; toast.classList.add('done');
  toast.classList.toggle('many', title.length > 40);
  toast.classList.toggle('big', Boolean(big));
  const time = big ? 7000 : pay ? 5800 : 5000, prizes = Object.entries(pay?.sum ?? {}).map(([item, amount]) => { const prize = el('div', { className: 'prize' }, icon(ICONS[item]), el('b', { textContent: `+${number(amount)} ` }), el('small', { textContent: amount === 1 ? resources[item].one : resources[item].name })); prize.style.setProperty('--c', resources[item].color); return prize; });
  toast.style.setProperty('--time', `${time}ms`);
  toast.replaceChildren(...(signs.length > 1 ? [el('div', { className: 'signs' }, ...signs.slice(0, 6).map((name) => badge(name, true)))] : signs.map((name) => badge(name, true))), el('small', { textContent: kind }), el('strong', { textContent: title }), ...(prizes.length ? [el('div', { className: 'prizes' }, ...prizes)] : []), ...(reward ? [el('em', { textContent: reward })] : []), el('span', { textContent: text }));
  toast.hidden = false;
  if (pay) flyLoot(pay, prizes);
  if (rank) sound.medal();
  messages.since = now;
  messages.hold = Math.max(big ? 4600 : pay ? 3300 : 2800, Math.min(4600, 1500 + 32 * `${kind}${title}${text}${reward}`.length));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, time);
  if (message.first) { messages.hold = Math.min(messages.hold, big ? 4200 : 3000); messages.gate = now + messages.hold; }   // danach kommt sofort die Erklärung, Erfolge erst hinterher
  if (messages.list.length) messages.timer = setTimeout(nextMessage, messages.hold);
}

/** Die beiden freiwilligen Sterne einer Mission, siehe game/feats.py */
const STARS = () => ({ o: tr('Selbst gelöst', 'Solved on your own'), s: tr('Kurz gefasst', 'Kept short') });
const newStars = (now = '', before = '') => Object.entries(STARS()).filter(([k]) => now.includes(k) && !before.includes(k)).map(([, name]) => `★ ${name}`).join('   ');

const showProgress = guard(async () => {
  sound.open(true);
  await stopwatch.flush().catch(() => {});
  board.open(await api('progress'));
});

/** Nach einem Update mit neuen Funktionen: einmal zeigen, was neu ist. news: [[Version, [Text, ...]], ...], die neueste zuerst. */
function showNews(news) {
  const box = $('#news'), list = ([, items]) => el('ul', {}, ...items.map((text) => el('li', { textContent: text })));
  box.querySelector('small').textContent = tr(`Update auf Version ${game.version}`, `Updated to version ${game.version}`);
  box.querySelector('h2').textContent = tr('Das ist neu', 'What’s new');
  box.querySelector('.news-list').replaceChildren(list(news[0]),
    ...(news.length > 1 ? [el('details', {}, el('summary', { textContent: tr('Frühere Neuerungen anzeigen', 'Show earlier news') }),
      ...news.slice(1).flatMap((entry) => [el('h3', { textContent: `Version ${entry[0]}` }), list(entry)]))] : []),
  el('p', { textContent: tr('Dein Fortschritt und deine Programme sind noch da.', 'Your progress and your programs are still here.') }));
  box.querySelector('.primary').onclick = () => box.close();
  box.addEventListener('close', () => api('seen_news'), { once: true });
  box.showModal();
}

function missionDone(from, to) {
  const done = game.missions[from], next = game.missions[to];
  const passed = game.missions.map((_, i) => i).slice(from, to).filter((i) => !state.skipped.includes(i));
  sound.mission(passed.some((i) => game.missions[i].section[1] === game.missions[i].section[2]) ? 'section' : done.challenge ? 'smart' : '');
  const box = $('#mission');
  box.classList.remove('done'); void box.offsetWidth; box.classList.add('done');
  // Wer schon programmieren kann, bekommt keine Fenster. Der Eintrag wartet dann unter „Alle Missionen“
  const entry = game.experienced && game.story && next?.story ? tr(' · Neuer Logbuch-Eintrag unter „Alle Missionen“', ' · New logbook entry under “All missions”') : '';
  if (done.better && passed.includes(from)) {
    const output = isPractice(current) ? labOutput : farmOutput;
    output.append(el('button', { type: 'button', className: 'back', textContent: tr('Geschafft! Geht auch so …', 'Done! Another way …'), onclick: () => showBetter(done) }));
    toEnd(output);
  }
  const pay = payLater(passed, 12000), ended = passed.map((i) => game.missions[i].section).find(([, at, all]) => at === all);
  const between = (list) => list.filter((x) => x.after >= from && x.after < to), fresh = between(game.riddles), known = fresh.length && game.riddles[0] !== fresh[0];
  notify(ended ? tr('Abschnitt geschafft', 'Section complete') : tr('Mission geschafft', 'Mission complete'), ended ? ended[0] : done.title,
    next ? `${tr('Als Nächstes', 'Up next')}: ${next.title}${entry}${known ? tr(' · Neues Rätsel auf der Karte', ' · New puzzle on the card') : ''}` : tr('Das war die letzte.', 'That was the last one.'), newStars(state.stars[done.key]), { first: true, pay, big: Boolean(ended) });
  if (fresh.length && !known) notify(tr('Neu', 'New'), tr('Dein erstes Rätsel', 'Your first puzzle'), tr('Code lesen statt schreiben: freiwillig, mit kleiner Belohnung. Du findest es auf der Missionskarte und immer im Spielmenü.', 'Reading code instead of writing it: voluntary, with a small reward. You will find it on the mission card and always in the game menu.'));
  for (const project of between(game.projects)) notify(tr('Neues Projekt', 'New project'), project.title, tr('Eine freie Aufgabe ohne festen Weg. Sie steht auf der Missionskarte und immer im Spielmenü.', 'An open task without a fixed way. It is on the mission card and always in the game menu.'));
  if (next && to >= ASK_FROM) askSoon();
}

/** Beendet das laufende Programm und startet die Fassung, die jetzt im Editor steht. */
const restartProgram = guard(async () => {
  const name = drawOutdated.file;
  outputOf(name).replaceChildren();
  editor.mark({ failed: null });
  forgetAnswers();
  await save();
  await api('run', { name, restart: true });
  drawOutdated.file = null;
  if (name !== current) openScript(name);
  sound.launch();
});

/** Erinnert daran, dass eine Änderung erst nach einem Neustart wirkt. Wartet, bis gerade nicht getippt wird. */
function drawOutdated() {
  const box = $('#outdated'), { used, edited, running, paused } = program();
  const stale = edited.some((n) => used.includes(n)), other = !stale && !isPractice(current) && edited.includes(current);
  const key = !running || tour?.active ? '' : stale ? `stale ${used[0]}` : other ? `other ${used[0]} ${current}` : '';
  if (!key) drawOutdated.closed = null;
  // F5 wirkt sofort, der Hinweis kommt erst nach einer Pause beim Tippen
  drawOutdated.file = stale ? used[0] : other ? current : null;
  const visible = key && key !== drawOutdated.closed && (!box.hidden || performance.now() - typed > 1200);
  if (visible && box.dataset.key !== key) {
    box.dataset.key = key;
    const [text, button] = box.querySelectorAll('span');
    text.textContent = stale ? tr('Es läuft noch dein altes Programm. Deine Änderung wirkt erst nach einem Neustart.', 'Your old program is still running. Your change only takes effect after a restart.')
      : tr(`Gerade läuft ${used[0]}, nicht ${current}.`, `${used[0]} is running right now, not ${current}.`);
    button.textContent = stale ? tr('Neu starten', 'Restart') : tr(`${current} starten`, `Start ${current}`);
  }
  box.querySelector('kbd').hidden = paused !== null;   // dort heißt F5 „Weiter“
  put(box, 'hidden', !visible);
}

// Zeitlupe: Schritt für Schritt von selbst, nachdem man „Schritt“ gedrückt hat
const autoStep = { on: false, since: 0 }, SLOW_STEP = 750;   // Millisekunden je Zeile
function drawSlow(running, paused) {
  if (!running) autoStep.on = false;
  const box = $('#slow'), key = `${paused || (autoStep.on && running)}${autoStep.on}`;
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.hidden = !(paused || autoStep.on);
    box.firstChild.textContent = autoStep.on ? tr('Zeitlupe anhalten', 'Stop slow motion') : tr('Zeitlupe', 'Slow motion');
    box.firstChild.ariaPressed = String(autoStep.on);
  }
  if (!autoStep.on || !paused || document.querySelector('dialog[open]')) { autoStep.since = 0; return; }
  autoStep.since ||= performance.now();
  if (performance.now() - autoStep.since > SLOW_STEP) { autoStep.since = 0; guard(() => api('step', { name: current }))(); }
}

/** Die Tasten unten stehen immer in einer Reihe. Gemessen mit der längsten Anzeige, damit beim Starten nichts springt. */
const TRIMS = ['no-keys', 'slim', 'no-icons', 'lamp', 'tiny'];   // was nacheinander wegfällt: Tastenkürzel, Luft, Symbole, das Wort neben der Lampe, zuletzt wird die Schrift kleiner
function fitControls() {
  const row = $('.controls'), root = document.documentElement, key = [row.clientWidth, innerWidth > 1000, innerHeight > 700, root.style.getPropertyValue('--type'), root.dataset.font, fonts(), $('#pace').hidden, $('#pace').textContent.length].join('|');
  if (fitControls.key === key || !row.clientWidth) return;
  fitControls.key = key;
  row.classList.remove(...TRIMS);
  const status = $('#status'), run = $('#run span'), step = $('#step span'), probe = el('span', { className: 'measure', ariaHidden: 'true' });
  row.append(probe);
  const widest = (node, texts) => { const s = getComputedStyle(node); probe.style.font = s.font; probe.style.letterSpacing = s.letterSpacing; probe.style.wordSpacing = s.wordSpacing; return Math.ceil(Math.max(...texts.map((text) => { probe.textContent = text; return probe.getBoundingClientRect().width; }))); };
  run.style.setProperty('--word', `${widest(run, ['Start', tr('Weiter', 'Continue')])}px`);
  step.style.setProperty('--word', `${widest(step, ['Pause', tr('Schritt', 'Step')])}px`);
  const words = widest(status, [tr('pausiert', 'paused'), tr('läuft', 'running'), tr('bereit', 'ready')]);
  probe.remove();
  row.style.setProperty('--words', `${words}px`);
  row.classList.remove(...TRIMS);
  row.classList.add('measuring');
  row.style.removeProperty('--squeeze');
  for (const trim of ['', ...TRIMS]) {
    if (trim) row.classList.add(trim);
    const s = getComputedStyle(row), room = row.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), all = [...row.children].filter((n) => n.offsetWidth);
    const need = all.reduce((sum, n) => sum + n.getBoundingClientRect().width + parseFloat(getComputedStyle(n).marginRight), parseFloat(s.columnGap) * (all.length - 1));
    if (need <= room + 0.5) break;
    if (trim === 'tiny') row.style.setProperty('--squeeze', Math.max(0.7, (room - 104) / (need - 104)).toFixed(3));   // 104: Ränder und Lampe werden nicht kleiner
  }
  row.classList.remove('measuring');
}

/** Neue Fenstergröße, Schriftgröße oder Schrift: sofort alles neu anordnen und nicht erst beim nächsten Bild, das auf langsamen Rechnern lange dauern kann. */
function refit() {
  if (!state) return;
  layout();
  fitMission();
  placeCounters();
  fitTop();
  fitControls();
}
addEventListener('resize', refit);
new ResizeObserver(([{ target }]) => $('#mission').style.setProperty('--foot', `${target.offsetHeight}px`)).observe($('.mission-actions'));   // so weit unten hört die Leuchttafel auf
document.fonts.addEventListener('loadingdone', refit);

function drawControls() {
  const { running, paused: values, line } = program(), practising = isPractice(current), other = practising ? state : state.lab;
  // Was nebenher auf dem anderen Platz passiert, gehört auch in die Anzeige
  const beside = running || !other.running ? '' : other.ask !== null ? practising ? tr('Farm wartet', 'farm is waiting') : tr('Übung wartet', 'exercise is waiting')
    : practising ? tr('Farm läuft', 'farm is running') : tr('Übung läuft', 'exercise is running');
  const paused = running && values !== null, key = `${running}${paused}${beside}`;
  if (drawControls.key !== key) {
    drawControls.key = key;
    $('#run').disabled = running && !paused;
    $('#run span').textContent = running ? tr('Weiter', 'Continue') : 'Start';
    $('#step span').textContent = running && !paused ? 'Pause' : tr('Schritt', 'Step');
    $('#stop').disabled = !running;
    $('#status').replaceChildren(el('span', { textContent: paused ? tr('pausiert', 'paused') : running ? tr('läuft', 'running') : beside || tr('bereit', 'ready') }));
    $('#status').title = $('#status').textContent;
    $('#status').className = paused ? 'pause' : running || beside ? 'run' : '';
  }
  // Im Einzelschritt dem Programm in importierte Skripte folgen
  const place = paused ? String(line) : '';
  if (drawControls.place !== place) {
    drawControls.place = place;
    if (paused && line[0] in scripts && isPractice(line[0]) === practising) openScript(line[0]);
  }
  drawAnswers();
  drawSlow(running, paused);
  editor.running(line && line[0] === current ? line[1] : null, paused);
  const variables = paused ? JSON.stringify(values) : '';
  if (drawControls.variables !== variables) {
    drawControls.variables = variables;
    const box = $('#variables');
    box.hidden = !paused && !autoStep.on;   // in der Zeitlupe nicht flackern
    if (!paused && autoStep.on) return;
    const rows = Object.entries(values ?? {}).map(([k, v]) => el('div', {}, el('b', { textContent: k }), ` = ${v}`));
    box.replaceChildren(...(rows.length ? rows : [tr('Noch keine Variablen.', 'No variables yet.')]));
  }
}

// ---------------------------------------------------------------- Upgrades
const goods = (key, more = '') => `url("${new URL(`surfaces/goods/${key}${more}.webp`, document.baseURI)}")`;
/** Das Teil an der Wand: solange es fehlt, nur sein Umriss, siehe goods.py */
const thing = (key) => { const box = el('span', { className: 'thing' }, el('i', { className: 'shade' }), el('i', { className: 'real' })); box.style.setProperty('--part', goods(key)); box.style.setProperty('--outline', goods(key, '-outline')); return box; };

const buy = guard(async (key) => {
  const { node, button } = nodes[key], first = !state.levels[key];
  if (button.disabled || !(await api('unlock', { key })).done) return;
  pickPart(key);
  sound.bolt();
  setTimeout(() => (first ? sound.unlocked() : sound.upgrade()), 240);
  for (const box of [node, $('#part')]) { box.classList.remove('bought'); void box.offsetWidth; box.classList.add('bought'); }
  if (!scene.reduced) sparks(node.querySelector('.bay'));
});

/** Funken, wenn ein Teil an seinen Platz fällt */
function sparks(box) {
  for (let i = 0; i < 18; i++) {
    const spark = el('i', { className: 'spark' }), a = Math.random() * Math.PI * 2, far = 30 + Math.random() * 62, x = Math.cos(a) * far * 1.4, y = Math.sin(a) * far;
    box.append(spark);
    spark.animate([{ transform: `translate(0, 0) rotate(${a}rad) scale(1.3)`, opacity: 1 }, { transform: `translate(${x}px, ${y * 0.8 - 10}px) rotate(${a}rad)`, opacity: 1, offset: 0.5 }, { transform: `translate(${x * 1.25}px, ${y + 34}px) rotate(${a + 0.7}rad) scale(.3)`, opacity: 0 }],
      { duration: 480 + Math.random() * 420, delay: 190, easing: 'cubic-bezier(.15, .7, .5, 1)', fill: 'backwards' }).onfinish = () => spark.remove();
  }
}

function buildTree() {
  for (const u of game.upgrades) {
    const node = el('div', { className: 'node' });
    [node.style.gridColumn, node.style.gridRow] = PLACES[u.key];
    const pips = el('div', { className: 'pips' }, ...u.costs.map(() => el('i')));
    const price = el('div', { className: 'price' });
    const picture = el('button', { type: 'button', className: 'bay', ariaLabel: tr(`${u.title}: ansehen`, `${u.title}: look at it`), onclick: () => pickPart(u.key) }, thing(u.key));
    const button = el('button', { type: 'button', className: 'buy', onclick: () => buy(u.key) });
    node.append(picture, el('h3', { textContent: u.title, className: u.title.length > 10 ? 'long' : '' }), codeName(u.code), pips, price, button);
    node.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) pickPart(u.key); });
    node.addEventListener('click', () => pickPart(u.key));
    node.dataset.goal = tr('Deine Mission', 'Your mission');
    node.dataset.wanted = tr('Jetzt dran', 'Up now');
    $('#tree').append(node);
    nodes[u.key] = { ...u, node, pips, price, button };
  }
}

/** Upgrade.SPEED, bricht nur hinter dem Punkt um */
const codeName = (code) => { const [a, b] = code.split('.'); return el('code', {}, `${a}.`, el('wbr'), b); };
/** Was eine Stufe kostet. exact: auch zeigen, wie viel davon noch fehlt */
const costTags = (cost, exact) => Object.entries(cost ?? {}).map(([k, v]) => {
  const enough = !exact || state.items[k] >= v, tag = el('span', { className: enough ? '' : 'short' }, icon(ICONS[k]), el('b', { textContent: enough ? number(v) : `${number(state.items[k])} / ${number(v)}` }), el('small', { textContent: v === 1 ? resources[k].one : resources[k].name }));
  tag.style.setProperty('--c', resources[k].color);
  if (!enough) tag.title = tr(`Es fehlen noch ${amountOf(k, v - state.items[k])}`, `You still need ${amountOf(k, v - state.items[k])}`);
  return tag;
});
const partOf = (n) => {
  const level = state.levels[n.key], cost = n.costs[level], missing = n.needs.filter((k) => !state.levels[k]), later = cost && state.opens?.[n.key] || 0;   // later: erst ab dieser Mission
  return { level, cost, missing, later, wanted: Boolean(state.wanted?.some(([k]) => k === n.key)), able: Boolean(cost && !later && !missing.length && Object.entries(cost).every(([k, v]) => state.items[k] >= v)) };
};
const buyWord = ({ level, cost, missing, later }) => (!cost ? tr('Voll ausgebaut', 'Fully built') : missing.length || later ? tr('Gesperrt', 'Locked') : level ? tr('Ausbauen', 'Upgrade') : tr('Freischalten', 'Unlock'));

function drawTree(force) {
  let ready = false;
  for (const n of Object.values(nodes)) {
    const now = partOf(n), { level, cost, missing, able, later, wanted } = now;
    ready ||= able;
    const key = JSON.stringify([level, able, missing, later, wanted, !missing.length && cost && Object.keys(cost).map((k) => Math.min(state.items[k], cost[k]))]);
    if (n.drawn === key && !force) continue;
    n.drawn = key;
    n.node.classList.toggle('owned', level > 0);
    n.node.classList.toggle('ready', able);
    n.node.classList.toggle('locked', missing.length > 0 || later > 0 && !level);
    n.node.classList.toggle('later', later > 0);
    n.node.classList.toggle('wanted', wanted);
    n.node.classList.toggle('full', !cost);
    [...n.pips.children].forEach((p, i) => p.classList.toggle('on', i < level));
    n.button.disabled = !able;
    n.button.textContent = buyWord(now);
    n.price.replaceChildren(...(missing.length ? [el('i', { textContent: `${tr('Braucht', 'Needs')} ${missing.map((k) => nodes[k].title).join(tr(' und ', ' and '))}` })] : later ? [el('i', { textContent: tr(`Ab Mission ${later} dran`, `From mission ${later} on`) })] : costTags(cost, true)));
  }
  $('#badge').hidden = !ready;
  if ($('#upgrades').hidden) return;
  drawPart();
  for (const [key, r] of Object.entries(resources)) r.coin.textContent = `${short(state.items[key])} ${state.items[key] === 1 ? r.one : r.name}`;
}

// Das Datenblatt neben der Wand: alles über das Teil, das man gerade ansieht
function pickPart(key) {
  if (drawPart.key === key) return;
  drawPart.key = key;
  for (const n of Object.values(nodes)) n.node.classList.toggle('picked', n.key === key);
  drawPart();
}
function drawPart() {
  const n = nodes[drawPart.key], box = $('#part');
  if (!n) return;
  const now = partOf(n), { level, missing, later, wanted } = now, drawn = JSON.stringify([n.key, n.drawn]);
  if (drawPart.drawn === drawn) return;
  const turned = drawPart.shown !== n.key;
  Object.assign(drawPart, { drawn, shown: n.key });
  const opens = Object.values(nodes).filter((o) => o.needs.includes(n.key) && !o.node.hidden).map((o) => o.title);
  const open = (cost, i) => i <= level || Object.keys(cost).every((k) => state.known.includes(k)), far = n.costs.findIndex((cost, i) => !open(cost, i)), many = n.costs.length;   // ab far kostet es etwas, das man noch gar nicht kennt
  const steps = el('ol', {}, ...n.costs.slice(0, far < 0 ? many : far).map((cost, i) => el('li', { className: i < level ? 'have' : i === level && !missing.length && !later ? 'next' : 'later' },
    el('b', { textContent: many > 1 ? tr(`Stufe ${i + 1}`, `Level ${i + 1}`) : tr('Preis', 'Price') }), i < level ? el('em', { textContent: tr('eingebaut', 'fitted') }) : el('span', { className: 'cost' }, ...costTags(cost, i === level && !missing.length && !later)))),
  ...(far < 0 ? [] : [el('li', { className: 'later' }, el('b', { textContent: far + 1 < many ? tr(`Stufe ${far + 1} bis ${many}`, `Levels ${far + 1} to ${many}`) : tr(`Stufe ${many}`, `Level ${many}`) }), el('span', { textContent: tr('noch unerforscht', 'not explored yet') }))]));
  const button = el('button', { type: 'button', className: 'buy', disabled: !now.able, textContent: buyWord(now), onclick: () => buy(n.key) });
  const kept = document.activeElement?.closest?.('#part .buy');
  box.className = [level > 0 && 'owned', now.able && 'ready', (missing.length || later) && 'locked', box.classList.contains('bought') && !turned && 'bought'].filter(Boolean).join(' ');
  box.replaceChildren(el('div', { className: 'part-view' }, thing(n.key)), el('div', { className: 'part-body' }, el('h3', { textContent: n.title }), codeName(n.code), el('p', { textContent: n.text }),
    ...(missing.length ? [el('p', { className: 'needs', textContent: `${tr('Braucht vorher', 'Needs first')}: ${missing.map((k) => nodes[k].title).join(', ')}` })] : later ? [el('p', { className: 'needs', textContent: tr(`Stufe ${level + 1} ist mit Mission ${later} dran. Du bist bei ${state.mission + 1}.`, `Level ${level + 1} comes with mission ${later}. You are at ${state.mission + 1}.`) })]
      : wanted ? [el('p', { className: 'needs now', textContent: tr(`Jetzt dran: Stufe ${level + 1}. Kauf sie, sobald du genug hast.`, `Up now: level ${level + 1}. Buy it as soon as you have enough.`) })] : []), steps,
    ...(opens.length ? [el('p', { className: 'opens', textContent: `${tr('Danach möglich', 'Makes possible')}: ${opens.join(', ')}` })] : [])), button);
  if (kept) (button.disabled ? n.node.querySelector('.bay') : button).focus();
  if (turned) box.scrollTop = 0; else box.querySelector('li.next')?.scrollIntoView({ block: 'nearest' });
}

/** Kapitel 2 zeigt sich erst nach dem Auftauchen. Vorher wäre der Baum fast doppelt so breit. */
const LATER = ['mussels', 'market', 'workshop', 'station'];   // Außenfeld: erst, wenn die Station steht
function drawChapter() {
  // Auch, wenn die Mission etwas davon verlangt: Sonst käme man nicht weiter
  const later = state.won !== null || LATER.some((key) => state.levels[key] || game.missions[state.mission]?.upgrade === key);
  $('#tree').classList.toggle('short', !later);
  for (const key of LATER) nodes[key].node.hidden = !later;
  $('#tree').classList.toggle('wide', state.station !== null);
  nodes.outer_field.node.hidden = state.station === null;
}

/** Rückt die Schalttafel aufs Raster: Module sind ganze Kacheln breit, und ihre Mitte liegt auf der Mitte einer Kachel, damit die Leitungen mitten durch die Kacheln laufen. */
const TILE = 20, ROWS = 12;   // Kachel und Abstand der Reihen, in Bildpunkten
function fitBoard() {
  const tree = $('#tree'), view = $('.tree-scroll'), type = parseFloat(document.documentElement.style.getPropertyValue('--type')) || 1;
  if (!view.clientWidth) return;
  const letters = document.documentElement.dataset.font === 'dyslexic' ? 1.18 : 1;   // so viel breiter läuft diese Schrift
  const wide = Math.max(138 * type * letters, Math.min(280, (view.clientWidth - 26 - 5 * 2 * TILE) / 6));
  tree.style.setProperty('--cell', `${Math.floor(wide / TILE + 0.12) * TILE}px`);
  tree.style.setProperty('--high', 'auto');
  tree.classList.add('bare');   // zum Messen ohne die Fenster
  const cards = Object.values(nodes).filter((n) => n.node.offsetHeight), flat = cards.filter((n) => n.node.querySelector('code').offsetHeight < 24 * type);   // ein Name über zwei Zeilen darf sein Fenster kleiner machen
  const least = Math.max(...(flat.length ? flat : cards).map((n) => n.node.offsetHeight)), room = (view.clientHeight - 24) / READABLE;   // least: so hoch ist ein Modul ohne sein Fenster
  // Alle drei Reihen sollen ganz zu sehen sein. Was an Höhe übrig ist, bekommt das Fenster mit dem Teil. Von Reihe zu Reihe sind es immer ganze Kacheln
  const step = Math.max(Math.ceil((Math.max(least + 46, $('#legend').offsetHeight) + ROWS) / TILE), Math.floor(Math.min(least + 170 + ROWS, (room + ROWS) / 3) / TILE)) * TILE, high = step - ROWS;
  tree.classList.remove('bare');
  tree.style.setProperty('--shelf', `${high - least}px`);
  tree.style.setProperty('--high', `${high}px`);
  fitBoard.shift = (high / 2 + TILE / 2) % TILE;   // die Leitungen laufen auf halber Höhe der Module, dort muss die Mitte einer Kachel sein
}
/** Blindschaltbild: Leuchtstreifen mit rechten Winkeln, jeder in der Farbe seines Systems. Hinter einem eingebauten Teil steht das Ventil offen, der Streifen leuchtet, und es fließt. */
const PIPES = { drive: '#e2402c', drills: '#e8a01c', nodules: '#58b03f', size: '#e8a01c', crystals: '#2d8be0', tuner: '#9a6be0', beacons: '#17b3a4', sonar: '#2d8be0', fleet: '#e2402c', surface: '#2d8be0', mussels: '#9a6be0', market: '#e8a01c', workshop: '#58b03f', station: '#17b3a4' };
function drawLinks() {
  fitBoard();
  const parts = [], svg = (tag, attributes) => { const node = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v); parts.push(node); return node; };
  const add = (d, kind, color, shift) => svg('path', { d, class: kind, ...(shift ? { transform: `translate(${shift} ${shift})` } : {}) }).style.setProperty('--pipe-color', color);
  const pipes = [], taps = new Map();
  for (const n of Object.values(nodes)) for (const need of n.node.hidden ? [] : n.needs) {
    const a = nodes[need].node, b = n.node, on = state.levels[need] > 0;
    const x1 = a.offsetLeft + a.offsetWidth, y1 = a.offsetTop + a.offsetHeight / 2, x2 = b.offsetLeft, y2 = b.offsetTop + b.offsetHeight / 2;
    pipes.push({ d: y1 === y2 ? `M${x1} ${y1}H${x2}` : `M${x1} ${y1}H${x2 - TILE / 2}V${y2}H${x2}`, on, color: PIPES[need] ?? '#2d8be0' });
    taps.set(need, [x1, y1 - TILE / 2, on]);
  }
  pipes.sort((a, b) => a.on - b.on);   // was leuchtet, liegt über dem, was aus ist
  for (const { d } of pipes) add(d, 'dent', '', 1);
  for (const { d, on, color } of pipes) if (on) add(d, 'halo', color);
  for (const { d, on, color } of pipes) {
    add(d, on ? 'core on' : 'case', color);
    if (on) add(d, 'glow', color);
    add(d, 'edge', color, -4);
    add(d, 'joint', color);
    if (on) add(d, 'flow', color);
  }
  for (const [x, y, on] of taps.values()) svg('image', { href: `surfaces/tap${on ? '-on' : ''}.webp`, x, y, width: TILE, height: TILE });
  $('#links').replaceChildren(...parts);
}

function sheet(id, open = $(id).hidden) {
  if (open) sound.open(id === '#handbook');
  const book = $('#handbook'), shut = book.hidden;
  for (const other of ['#upgrades', '#handbook', '#coach']) $(other).hidden = other !== id || !open;
  if (shut !== book.hidden) { swingCover(book, shut); if (!shut && !open) sound.shut(document.documentElement.classList.contains('still')); }
  $('#menu').hidden = true;
  $('#open-handbook').classList.toggle('active', !$('#handbook').hidden);
  if (voice?.button && !voice.button.checkVisibility()) voice.stop();   // zugeklappt wird nicht weitergelesen
  if (!$('#upgrades').hidden && state) { drawChapter(); pickPart(($('.node.goal') && Object.values(nodes).find((n) => n.node.matches('.goal')) || Object.values(nodes).find((n) => !n.node.hidden && partOf(n).able) || nodes[drawPart.key] || nodes.drive).key); drawTree(true); drawLinks(); homeBoard(); }
}

// Der Blick auf die Schalttafel. Man führt ihn wie den in die Welt (lens.js): Mausrad oder zwei Finger holen heran, worauf man zeigt, Ziehen verschiebt, Doppelklick stellt alles zurück.
const READABLE = 0.93, CLOSEST = 2, EDGE = 13;   // 13 Pixel große Schrift bleibt so bei 12; so nah kommt man heran; Rand um die Tafel
const look = { x: 0, y: 0, z: 1 }, aim = { x: 0, y: 0, z: 1 };   // wo die Tafel gerade liegt und wohin sie unterwegs ist: linke obere Ecke und Maßstab
let own = false, pace = 12, gliding = 0;   // own: selbst bewegt, dann bleibt der Blick, wo er ist
const boardSize = () => { const view = $('.tree-scroll'), tree = $('#tree'); return { W: view.clientWidth, H: view.clientHeight, w: tree.offsetWidth, h: tree.offsetHeight }; };
const fitZoom = ({ W, H, w, h } = boardSize()) => Math.min(1, (W - 2 * EDGE) / w, (H - 24) / h);
/** Ohne Wunsch so, dass keine Reihe abgeschnitten ist, solange die Schrift lesbar bleibt. Sonst verschiebt man die Tafel */
function limitZoom(value, b = boardSize()) {
  const rows = Math.min((b.H - 24) / b.h, $('#tree').classList.contains('short') ? (b.W - 2 * EDGE) / b.w : 1);
  return Math.max(Math.min(0.5, fitZoom(b)), Math.min(CLOSEST, Number(value) || Math.max(READABLE, Math.min(1, rows))));
}
/** Zeichnet die Tafel dort, wo sie gerade liegt. Die Kacheln sind der Hintergrund des Fensters und reichen bis an den Rand, ihr Raster wandert mit. */
function placeBoard() {
  const view = $('.tree-scroll'), dots = gliding ? 1000 : devicePixelRatio, at = (v) => Math.round(v * dots) / dots;   // in Ruhe liegt alles auf ganzen Bildpunkten und ist scharf
  const x = at(look.x), y = at(look.y);
  $('#tree').style.transform = `translate(${x}px, ${y}px) scale(${look.z})`;
  view.style.backgroundPosition = `${x}px ${y + (fitBoard.shift ?? 0) * look.z}px`;
  view.style.backgroundSize = `${8 * TILE * look.z}px`;
}
/** Bewegt den Blick. gentle: weich, sonst sofort. free: So weit darf man ziehen, sonst bleibt kein leerer Rand */
function lookAt(to, { gentle = false, free = true, speed = 12 } = {}) {
  const b = boardSize(), z = limitZoom(to.z ?? aim.z, b);
  const hold = (v, size, room) => {
    if (free) return Math.max(room / 2 - size, Math.min(room / 2, v));   // die Mitte des Fensters bleibt immer über der Tafel
    const [low, high] = [EDGE, room - EDGE - size].sort((p, q) => p - q);
    return Math.max(low, Math.min(high, v));
  };
  Object.assign(aim, { z, x: hold(to.x, b.w * z, b.W), y: hold(to.y, b.h * z, b.H) });
  const [less, , more] = $('#zoom').children;
  less.disabled = z <= limitZoom(0.001, b) + 0.001;
  more.disabled = z >= CLOSEST - 0.001;
  pace = speed;
  if (gentle && !scene.reduced) { gliding ||= requestAnimationFrame(glide); return; }
  cancelAnimationFrame(gliding);
  gliding = 0;
  Object.assign(look, aim);
  placeBoard();
}
function glide(now) {
  const step = Math.min(0.05, (now - (glide.last ?? now - 16)) / 1000), k = 1 - Math.exp(-pace * step), { z } = look;
  glide.last = now;
  for (const key of ['x', 'y', 'z']) look[key] += (aim[key] - look[key]) * k;   // alle drei im gleichen Takt: So bleibt beim Zoomen genau das unter der Maus, was dort war
  if ($('#upgrades').hidden || (Math.hypot(aim.x - look.x, aim.y - look.y) < 0.3 && Math.abs(aim.z - z) < 0.0006)) { gliding = 0; glide.last = null; Object.assign(look, aim); } else gliding = requestAnimationFrame(glide);
  $('.tree-scroll').classList.toggle('moving', gliding > 0);
  placeBoard();
}
/** Der gewohnte Blick: die ganze Tafel. Passt sie nicht hinein, dann der Teil mit der aktuellen Mission. */
function homeBoard(gentle = false) {
  const b = boardSize(), z = limitZoom(store.get('zoom', null), b), goal = $('.node.goal') ?? $('#tree .node');
  const middle = (size, center, room) => (size + 2 * EDGE <= room ? (room - size) / 2 : room / 2 - center);
  own = false;
  lookAt({ z, x: middle(b.w * z, (goal.offsetLeft + goal.offsetWidth / 2) * z, b.W), y: middle(b.h * z, (goal.offsetTop + goal.offsetHeight / 2) * z, b.H) }, { gentle, free: false });
}
/** Zoomt. Was unter (x, y) liegt, bleibt dort, ohne Angabe die Mitte. */
function zoomBoard(by, x, y, gentle = true) {
  const a = $('.tree-scroll'), box = a.getBoundingClientRect(), px = x === undefined ? a.clientWidth / 2 : x - box.left - a.clientLeft, py = y === undefined ? a.clientHeight / 2 : y - box.top - a.clientTop;
  const z = limitZoom(aim.z * by), k = z / look.z;
  own = true;
  lookAt({ z, x: px - (px - look.x) * k, y: py - (py - look.y) * k }, { gentle, free: by > 1 });
}
function steerBoard() {
  $('#lamp-test').onclick = () => { $('#tree').classList.add('testing'); clearTimeout(steerBoard.test); steerBoard.test = setTimeout(() => $('#tree').classList.remove('testing'), 1400); };   // wie an echten Tafeln: zeigt, dass jede Lampe geht
  const view = $('.tree-scroll'), [less, all, more] = $('#zoom').children;
  // Kommt ein Rohstoff dazu, wird die Zeile oben höher. Dann rechnet das Fenster neu, wie viel Platz den Karten bleibt
  let size = '';
  new ResizeObserver(() => {
    const now = Object.values(boardSize()).join();
    if ($('#upgrades').hidden || now === size) return;
    size = now;
    drawLinks();
    if (own) lookAt(aim); else homeBoard();
  }).observe(view);
  // Die Tasten oben merken sich die Größe für das nächste Mal
  less.onclick = () => { zoomBoard(1 / 1.2); store.set('zoom', aim.z); };
  more.onclick = () => { zoomBoard(1.2); store.set('zoom', aim.z); };
  all.onclick = () => { store.set('zoom', fitZoom()); homeBoard(true); };
  view.addEventListener('wheel', (e) => { e.preventDefault(); if (!hand) zoomBoard(Math.exp(-e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? 0.004 : 0.0012)), e.clientX, e.clientY); }, { passive: false });
  view.addEventListener('dblclick', (e) => { if (!e.target.closest('.node, button')) homeBoard(true); });
  // Mit der Maus oder einem Finger ziehen, mit zwei Fingern ziehen und zoomen. Ein Klick ohne Bewegung bleibt ein Klick
  const fingers = new Map();
  let hand = null;
  const grip = () => { const all = [...fingers.values()], [p, q = p] = all; return { n: all.length, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, gap: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)) }; };
  view.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button > 2) return;
    if (e.button === 1) e.preventDefault();   // sonst rollt der Browser von selbst
    if (fingers.size < 2) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    hand = { ...grip(), moved: hand?.moved ?? false, trail: [] };
  });
  view.addEventListener('pointermove', (e) => {
    if (!hand || !fingers.has(e.pointerId)) return;
    if (!e.buttons) { drop(e); return; }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = grip(), dx = now.x - hand.x, dy = now.y - hand.y;
    if (!hand.moved) {
      if (now.n < 2 && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 9 : 5)) return;
      hand.moved = true;
      view.classList.add('dragging', 'moving');
    }
    if (!view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId);   // auch außerhalb weiter, und kein Kauf beim Loslassen
    own = true;
    if (now.n === 2) zoomBoard(now.gap / hand.gap, now.x, now.y, false);
    lookAt({ z: look.z, x: look.x + dx, y: look.y + dy });
    Object.assign(hand, now);
    hand.trail = [...hand.trail.filter((p) => e.timeStamp - p.t < 90), { t: e.timeStamp, x: now.x, y: now.y }];
  });
  const drop = (e) => {
    if ((e.type === 'lostpointercapture' && e.target !== view) || !fingers.delete(e.pointerId)) return;   // ein Finger wechselt nur vom Teil zur Tafel
    if (fingers.size) { Object.assign(hand, grip(), { trail: [] }); return; }
    const { moved, trail } = hand, [first] = trail, last = trail.at(-1), time = first && Math.max(16, last.t - first.t);
    hand = null;
    view.classList.remove('dragging', 'moving');
    if (moved && first && e.type === 'pointerup' && e.timeStamp - last.t < 60) lookAt({ z: look.z, x: look.x + (last.x - first.x) / time * 1000 / 6, y: look.y + (last.y - first.y) / time * 1000 / 6 }, { gentle: true, speed: 6 });   // rollt aus
    else if (moved) placeBoard();
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(type, drop);
  view.addEventListener('contextmenu', (e) => e.preventDefault());
  // Wer mit der Tabulatortaste durch die Teile geht, sieht immer, wo er ist
  view.addEventListener('focusin', (e) => {
    const node = e.target.closest('.node');
    if (!node || !e.target.matches(':focus-visible')) return;
    const b = boardSize(), into = (from, size, at, room) => Math.max(EDGE + 14 - from, Math.min(room - EDGE - 14 - from - size, at));
    lookAt({ x: into(node.offsetLeft * aim.z, node.offsetWidth * aim.z, aim.x, b.W), y: into(node.offsetTop * aim.z, node.offsetHeight * aim.z, aim.y, b.H) }, { gentle: true });
  });
  addEventListener('keydown', (e) => {
    if ($('#upgrades').hidden || document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey || e.target.closest('#part, input, textarea, [contenteditable=true]')) return;
    const way = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (way) { own = true; lookAt({ x: aim.x + way[0] * 130, y: aim.y + way[1] * 130 }, { gentle: true }); } else if (e.key === '+' || e.key === '-') zoomBoard(e.key === '+' ? 1.18 : 0.85); else if (e.key === '0') homeBoard(true); else return;
    e.preventDefault();
  });
}

// ---------------------------------------------------------------- Handbuch
const KEYWORDS = 'and|as|break|class|continue|def|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|not|None|or|pass|raise|return|True|try|while|with';
function paint(code) {
  const names = game.api.map((a) => a.name);
  const token = new RegExp(`(#.*)|("[^"]*"|'[^']*')|\\b(${KEYWORDS})\\b|\\b(${names.filter((n) => /^[a-z]/.test(n)).join('|')})\\b|\\b((?:Item|Thing|Upgrade)(?:\\.\\w+)?|North|East|South|West|GameError)\\b|\\b(\\d+(?:[.,]\\d+)?)\\b`, 'g');
  const parts = [];
  let last = 0;
  for (const m of code.matchAll(token)) {
    parts.push(code.slice(last, m.index), el('span', { className: `t-${'cskaen'[m.slice(1).findIndex(Boolean)]}`, textContent: m[0] }));
    last = m.index + m[0].length;
  }
  return [...parts, code.slice(last)];
}

let showChapter;
function buildHandbook() {
  const nav = $('#handbook nav'), article = $('#handbook article'), field = $('#handbook-search'), found = $('#handbook-found'), tabs = $('#handbook .register'), buttons = [], starts = Object.keys(game.groups).map(Number), groupOf = (index) => starts.findLast((i) => i <= index);
  let open = -1;
  const pages = new Pages(article);
  /** Kopf eines Kapitels: wo man ist, der Titel und eine Zeichnung */
  const chapter = (index) => el('header', { className: 'chapter' }, el('div', {}, el('small', { textContent: game.groups[groupOf(index)] }), el('h2', { textContent: game.handbook[index][0] })), drawing(game.pictures[index]));
  /** Unten auf jeder Seite geht es weiter und zurück */
  const turnTo = (index) => el('footer', { className: 'leafing' }, ...[[index - 1, 'before'], [index + 1, 'after']].filter(([i]) => game.handbook[i]).map(([i, className]) =>
    el('button', { type: 'button', className, onclick: () => { show(i); article.focus({ preventScroll: true }); } }, el('small', { textContent: className === 'before' ? tr('Zurück', 'Back') : tr('Weiter', 'Next') }), game.handbook[i][0])));
  /** heading: dorthin blättern, eine Frage klappt dabei auf */
  const show = showChapter = (index, heading, turn = true) => {
    voice?.stop();
    const fill = () => {
      article.replaceChildren(chapter(index), ...prose(game.handbook[index][1], paint), turnTo(index));
      article.scrollTop = article.scrollLeft = 0;
      pages.at = 0;
      pages.draw();
    };
    if (index === open || !turn) fill();
    else turnPage(article, fill, index > open);
    open = index;
    buttons.forEach((b, i) => { b.ariaCurrent = String(i === index); });
    [...tabs.children].forEach((tab, i) => { tab.ariaCurrent = String(starts[i] === groupOf(index)); });
    $('#handbook').style.setProperty('--read', index / (game.handbook.length - 1));   // so dick liegen die Seiten links
    if (!nav.hidden) buttons[index]?.scrollIntoView({ block: 'center' });
    const place = heading && [...article.querySelectorAll('h3, summary')].find((node) => node.textContent === heading);
    if (!place) return;
    if (place.tagName === 'SUMMARY') place.parentNode.open = true;
    if (pages.on) pages.show(place);
    else article.scrollTop = place.getBoundingClientRect().top - article.getBoundingClientRect().top - 14;
    place.classList.add('hit');
  };
  const finder = () => (finder.it ??= new Search(game.handbook, game.search, game.language));   // erst, wenn jemand sucht
  const choice = (index, heading, label, small) => el('button', { type: 'button', onclick: () => show(index, heading) }, label, el('small', { textContent: small }));
  const search = () => {
    const asked = /[\p{L}\p{N}_%#=<>+*]/u.test(field.value);
    nav.hidden = asked;
    found.hidden = !asked;
    if (!asked) return;
    const hits = finder().find(field.value);
    found.replaceChildren(...(hits.length ? hits.map((s) => choice(s.chapter, s.heading, s.heading || s.title, s.heading ? s.title : tr('Ganzes Kapitel', 'Whole chapter')))
      : [el('p', { textContent: tr('Dazu steht nichts im Handbuch. Versuch es mit einem anderen Wort, oder sieh hier nach:', 'The handbook says nothing about that. Try a different word, or have a look here:') }),
        ...[1, 0, 2, 18].map((i) => choice(i, '', game.handbook[i][0], game.groups[groupOf(i)]))]));
    found.scrollTop = 0;
  };
  field.oninput = search;
  field.onkeydown = (e) => {
    if (e.key === 'Enter') found.querySelector('button')?.click();
    if (e.key === 'Escape' && field.value) { field.value = ''; search(); e.stopPropagation(); }
  };
  showChapter.reset = () => { field.value = ''; search(); };
  game.handbook.forEach(([title], i) => {
    if (game.groups[i]) nav.append(el('h3', { textContent: game.groups[i] }));
    nav.append(buttons[i] = el('button', { type: 'button', textContent: title, onclick: () => show(i) }));
  });
  tabs.replaceChildren(...starts.map((i) => el('button', { type: 'button', textContent: game.groups[i], onclick: () => show(i) })));
  const fit = () => {   // ein abgeschnittener Name hilft niemandem, dann lieber ohne Register
    tabs.classList.toggle('tight', [...tabs.children].some((tab) => tab.scrollHeight > tab.clientHeight + 1));
  };
  new ResizeObserver(fit).observe(tabs);
  document.fonts.addEventListener('loadingdone', fit);
  show(0);
}

// ----------------------------------------------------------------- Auftauchen
let ending, freePlay;
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
/** Ruft jedes Bild draw(0..1) auf, bis die Zeit um ist oder stop() Ja sagt. */
const animate = (ms, draw, stop = () => false) => new Promise((done) => {
  const started = performance.now(), next = () => {
    const t = Math.min(1, (performance.now() - started) / ms);
    draw(t);
    if (t < 1 && !stop()) requestAnimationFrame(next); else done();
  };
  next();
});
/** Schritte für einen Film, in Sekunden. Ein einzelner Ruckler hält ihn kurz an. Ist der Rechner dauernd langsam, springt er lieber weiter, statt ewig zu dauern */
const strides = () => { let last = performance.now(), slow = 0; return () => { const now = performance.now(), dt = (now - last) / 1000; last = now; slow = dt > 0.13 ? slow + 1 : Math.max(0, slow - 1); return Math.min(slow > 10 ? 1.5 : 0.12, dt); }; };
const flash = (value) => { scene.post.final.uniforms.uFlash.value = value; };

/** Das Ende eines Kapitels ('surface' oder 'station'): erst die Szene, dann das Fenster. again: aus „Alle Missionen“ noch einmal ansehen. */
const finale = guard(async (key, again = false) => {
  if (view === 'ending' || finale.waiting) return;
  // Kommt der Schluss, während noch der Logbuch-Eintrag davor offen ist, hat er sich erledigt. Alles andere darf man in Ruhe zu Ende bringen
  $('#concept').close();
  finale.waiting = true;
  while (document.querySelector('dialog[open]') || view === 'photo') await pause(200);
  finale.waiting = false;
  const before = view;
  let skipped = false;
  $('#skip').onclick = () => { skipped = true; };
  /** Wartet, bis die Szene so weit ist, wie played() sagt. Auf langsamen Rechnern läuft sie langsamer als die Uhr, dort gilt spätestens most */
  const watch = async (least, most = least, played = () => true) => { const from = performance.now(), gone = () => performance.now() - from; while (!skipped && (gone() < least || (gone() < most && !played()))) await pause(60); };
  sheet('#upgrades', false);
  sheet('#coach', false);
  sheet('#handbook', false);
  tour.end(true);   // ein Hinweis, der gerade offen ist, würde die Szene abdunkeln
  show('ending');
  try {
    if (key === 'surface') {
      scene.rewind();
      const ready = scene.prepareAbove(), { reduced } = scene, [{ SECONDS }, { OVER }, reel] = await Promise.all([import('./ascent.js'), import('./horizon.js'), sound.film('dawn').catch(() => null)]);
      if (!reduced) {   // Bild und Ton folgen derselben Filmzeit. Stockt der Rechner, warten beide
        let s = 0.001; const stride = strides();
        await animate(1e9, () => {
          s = Math.min(SECONDS, s + stride());
          scene.surface = s; reel?.follow(s); flash(Math.max(0, s - SECONDS + 0.8) / 0.8 * 0.95);
        }, () => skipped || s >= SECONDS);
      }
      await Promise.race([ready, pause(8000)]);
      scene.surface = 0;
      scene.showAbove(true);
      if (reduced) reel?.picture();
      else if (!skipped) await animate(75000, () => { flash(0.95 * Math.max(0, 1 - scene.age / 1.1) ** 2); reel?.follow(SECONDS + scene.age); }, () => skipped || scene.age >= OVER.end);
      flash(0);
      if (reduced) await watch(1500);
      else if (skipped) { scene.age = OVER.end; await pause(120); }   // hinter dem Fenster und auf der Urkunde ist immer das letzte Bild
    } else {   // sie wird Stück für Stück gebaut, siehe assembly.js
      const { reduced } = scene, tape = sound.film('yard').catch(() => null);
      if (!reduced) await Promise.race([scene.prepareAssembly(), pause(8000)]);
      const film = scene.assembly;
      scene.mode = 'station';
      scene.environment.parade = 'go';
      const reel = await Promise.race([tape, pause(1500)]);
      if (film) {
        const stride = strides();
        await animate(1e9, () => { film.advance(stride()); reel?.follow(film.s); }, () => skipped || film.over);
      } else { reel?.picture?.(); await watch(2000); }
      scene.endAssembly();   // übersprungen oder zu Ende: Sie steht da wie immer, und die Kamera schaut schon richtig hin
      if (!skipped) await stroll(() => skipped).catch(() => {});   // hinein, einmal ansehen
      if (skipped) { scene.visit = 1; await pause(120); }
    }
    const picture = await scene.photo();
    if (sound.reel) sound.filmed(skipped);
    const played = await stopwatch.flush().catch(() => null);
    await ending.open({ ...chapterFacts(key), played: { seconds: played?.[key === 'surface' ? 'won' : 'station'] ?? played?.seconds ?? 0, since: played?.since }, picture });
  } finally {
    if (sound.reel) sound.filmed(skipped);
    flash(0);
    scene.surface = 0;
    scene.endAssembly();
    scene.environment.parade = null;
    scene.resume();
    scene.showAbove(false);
    show(before);
  }
  if (key === 'station' && !again) askSoon(true);
});

/** Der Film, mit dem ein neues Spiel beginnt, siehe prologue.js. Er endet genau dort, wo es losgeht. Was darin steht. Wann, sagt dort SAID */
const filmTexts = () => ({
  storm: tr('Vor sechzig Jahren. Die „Meridian“ gerät in einen Sturm.', 'Sixty years ago. The “Meridian” is caught in a storm.'),
  wave: tr('Von Backbord kommt eine Welle, höher als ihr Turm.', 'From port comes a wave, taller than her tower.'),
  call: tr('Sie funkt noch einmal. Dann bleibt es still.', 'She sends one last call. Then there is silence.'),
  rest: tr('Tief unten kommt sie zur Ruhe.', 'Deep down, she comes to rest.'),
  years: tr('Die Lichter gehen aus. Das Meer hat Zeit.', 'The lights go out. The sea has time.'),
  search: tr('Jahrelang suchst du nach ihr. Heute bist du ganz nah.', 'For years you have been looking for her. Today you are close.'),
  fail: tr('Da fällt dir der Strom aus.', 'Then your power fails.'),
  dark: tr('Kein Licht. Kein Funk.', 'No light. No radio.'),
  drone: tr('Nur die Drohne antwortet noch.', 'Only the drone still answers.') });
/** Ein neues Spiel, in dem noch nichts passiert ist. Wer die Geschichte abgeschaltet hat, fängt gleich an */
const untouched = () => state.mission === 0 && !state.running && !state.training && !Object.values(state.items).some(Boolean) && game.story && !game.developer && store.get('opening') !== game.run_id;

const opening = guard(async (again = false) => {
  if (view === 'ending' || !scene.ready) return;
  const before = view, box = $('#prologue'), line = box.querySelector('p'), veil = box.querySelector('.veil'), years = box.querySelector('.years'), count = years.querySelector('span');
  let skipped = false, calm = scene.reduced;   // calm wird es auch, wenn der Rechner für den Film zu langsam ist
  $('#skip').onclick = () => { skipped = true; };
  store.set('opening', game.run_id);
  for (const id of ['#upgrades', '#coach', '#handbook']) sheet(id, false);
  tour.end(true);
  // Der erste Satz steht schon da, während der Film noch vorbereitet wird
  line.textContent = filmTexts().storm; line.classList.add('on'); years.classList.remove('on'); count.replaceChildren(); years.querySelector('small').textContent = tr('Jahre zuvor', 'years earlier');
  veil.style.opacity = 1;
  box.classList.toggle('stills', calm);
  box.hidden = false;
  show('ending');
  $('#skip').focus();
  const tape = sound.film('reel').catch(() => null);   // die Tonspur rechnet ihre Klänge aus, während der Film vorbereitet wird
  try {
    await Promise.race([scene.preparePrologue(), (async () => { while (!skipped) await pause(60); })()]);
    if (!skipped) {
      const { prologue } = scene, { CUT, SAID, SHOWN } = await import('./prologue.js'), words = filmTexts(), texts = Object.entries(SAID).map(([key, [from, to]]) => [from, to, words[key]]), near = (s, at, half) => Math.max(0, 1 - Math.abs(s - at) / half);
      const reel = await tape;
      prologue.begin(scene.reduced);
      await animate(1e9, () => {
        const { s } = prologue, part = prologue.shown % SHOWN;
        if (prologue.calm && !calm) { calm = true; box.classList.add('stills'); }
        reel?.follow(s, prologue.calm);
        // Schwarzblenden an den Schnitten. Bei „Weniger Bewegung“ zwischen allen Bildern
        veil.style.opacity = (calm ? Math.max(0, 1 - part / 0.7, 1 - (SHOWN - part) / 0.7) : Math.max(1 - s / 1.6, near(s, CUT.wave, 0.22) * 1.2, near(s, CUT.after, 0.55) * 1.35, near(s, CUT.sink, 0.7) * 1.4, near(s, CUT.ground, 0.35) * 1.25, near(s, CUT.boat - 0.1, 0.55) * 1.3)).toFixed(3);
        const text = calm ? texts.findLast(([at]) => at <= s + 1.4) : texts.find(([at, to]) => s >= at && s < to);
        line.classList.toggle('on', Boolean(text) && (!calm || (part > 0.5 || prologue.shown < SHOWN) && part < SHOWN - 0.6));
        if (text && line.textContent !== text[2]) line.textContent = text[2];
        const rolling = s > CUT.years + 0.7 && s < CUT.boat - 0.45;
        years.classList.toggle('on', rolling);
        if (rolling) flaps(count, String(calm ? 0 : prologue.years).padStart(2, '0'), 2);
      }, () => skipped || prologue.over || prologue !== scene.prologue);
    }
  } finally {
    // Übersprungen wird mit einer kurzen Blende, sonst springt das Bild. Am Ende steht die Kamera ohnehin schon richtig
    await tape; sound.filmed(skipped);
    if (skipped) { veil.style.opacity = 1; await pause(60); }
    scene.endPrologue();
    line.classList.remove('on'); years.classList.remove('on');
    show(again ? before : 'play');
    if (skipped || calm) { veil.classList.add('soft'); veil.style.opacity = 0; await pause(450); veil.classList.remove('soft'); }
    box.hidden = true;
  }
});

/** Tag 9: der Umzug in die Meridian mit eigenen Augen. Erst hinüber (crossing.js), dann hinein (boarding.js), am Ende gehen am neuen Pult die Lichter an.
    Fehlen die Bilder dafür, gehen wie früher nur kurz die Lichter aus und wieder an */
const moveTexts = () => ({
  leave: tr('Tag 9. Im kleinen Boot fällt schon wieder der Strom aus.', 'Day 9. The power in the small boat is failing again.'),
  over: tr('Drüben liegt die Meridian. Dort ist Platz für alles, was noch kommt.', 'The Meridian lies just over there. She has room for everything still to come.'),
  hatch: tr('Das Rad klemmt. Dann gibt es nach.', 'The wheel sticks. Then it gives.'),
  pump: tr('Die Pumpe hustet zweimal. Dann läuft sie.', 'The pump coughs twice. Then it runs.'),
  hall: tr('Kein Licht. Es riecht nach Öl und Salz.', 'No light. It smells of oil and salt.'),
  bunks: tr('Die Kojen sind noch gemacht.', 'The bunks are still made.'),
  study: tr('Auf dem Schreibtisch liegt alles so, wie es war.', 'Everything on the desk lies just as it was left.'),
  power: tr('Der Hauptschalter.', 'The main switch.'),
  home: tr('Hier ziehst du ein.', 'This is where you move in.') });
/** Der Rundgang durch die Station gleich nach ihrem Bau: hinschwimmen, Schleuse, fünf Zimmer, Garten, ein Blick hinaus. Siehe stroll.js und visit.js */
const strollTexts = () => ({
  gate: tr('Das Tor steht offen. Drinnen brennt schon Licht.', 'The gate stands open. The lights are already on inside.'),
  pump: tr('Die Pumpe läuft beim ersten Versuch.', 'The pump starts on the first try.'),
  hub: tr('Fünf Türen. Es riecht nach Holz und frischer Farbe.', 'Five doors. It smells of wood and fresh paint.'),
  library: tr('Die Bücher sind schon eingeräumt.', 'The books are already on the shelves.'),
  lab: tr('Im Labor arbeitet jemand. Nicht stören.', 'Someone is at work in the lab. Best not to disturb.'),
  cabin: tr('Hier schläft jemand nach einer langen Schicht.', 'Someone is asleep here after a long shift.'),
  garden: tr('Ganz oben wächst etwas.', 'Right at the top, something is growing.'),
  home: tr('Ab heute wohnt hier jemand.', 'From today on, people live here.') });
const stroll = async (stop) => {
  const box = $('#prologue'), line = box.querySelector('p'), veil = box.querySelector('.veil'), calm = scene.reduced; veil.classList.remove('soft'); box.classList.toggle('stills', calm); line.classList.remove('on'); box.querySelector('.years').classList.remove('on'); veil.style.opacity = 0; box.hidden = false;
  try {
    for (const from = performance.now(); performance.now() < from + 500 && !stop();) { veil.style.opacity = Math.min(1, (performance.now() - from) / 450); await pause(16); }
    veil.style.opacity = 1; if (sound.reel) sound.filmed(false); const tape = sound.film('welcome').catch(() => null);
    if (!await Promise.race([scene.prepareStroll().catch(() => false), (async () => { while (!stop()) await pause(60); return false; })()])) return;
    const [{ AT, ORDER, SAID, STILLS }, { PATH }] = await Promise.all([import('./visit.js'), import('./stroll.js')]), reel = await tape, words = strollTexts(), inside = PATH.gate, back = inside + AT.end, all = back + PATH.end - PATH.garden, near = (s, at, half) => Math.max(0, 1 - Math.abs(s - at) / half), texts = Object.entries(SAID).map(([key, [from, to]]) => [from, to, words[key]]), stills = [2.2, ...STILLS.map((t) => inside + t), back + 5, back + 14], EACH = 3.2, stride = strides();
    let s = calm ? stills[0] : 0.01, shown = 0; scene.mode = 'station';
    await animate(1e9, () => {
      const dt = stride(); if (calm) { shown += dt; s = stills[Math.min(stills.length - 1, Math.floor(shown / EACH))]; } else s = Math.min(all, s + dt);
      const indoors = s >= inside && s < back; scene.indoors(indoors); if (indoors) scene.age = s - inside; else scene.crossing.s = s < inside ? s : s - back + PATH.garden; reel?.follow(s); const part = shown % EACH;
      veil.style.opacity = (calm ? Math.max(0, 1 - part / 0.7, 1 - (EACH - part) / 0.7) : Math.max(1 - s / 0.9, near(s, inside, 0.30) * 1.3, near(s, back, 0.45) * 1.3, near(s, back + PATH.window - PATH.garden, 0.40) * 1.3, near(s, all, 1.0) * 1.1)).toFixed(3);
      const text = calm ? texts.findLast(([at]) => at <= s + 1.5) : texts.find(([at, to]) => s >= at && s < to); line.classList.toggle('on', Boolean(text) && (!calm || (part > 0.5 && part < EACH - 0.6))); if (text && line.textContent !== text[2]) line.textContent = text[2];
    }, () => stop() || (calm ? shown >= stills.length * EACH : s >= all));
  } finally { veil.style.opacity = 1; line.classList.remove('on'); scene.endStroll(); scene.visit = 1; await pause(120); veil.classList.add('soft'); veil.style.opacity = 0; setTimeout(() => { veil.classList.remove('soft'); box.hidden = true; box.classList.remove('stills'); }, 460); }
};
const voyage = async (again = false) => {
  const plain = () => move(inSkiff(), { calm: $('#still').checked, sound: { off: () => sound.dark(), on: (pitch) => sound.light(pitch) } });
  if (view === 'ending' || !scene.ready) return again ? undefined : plain();
  const before = view, box = $('#prologue'), line = box.querySelector('p'), veil = box.querySelector('.veil'), calm = scene.reduced; let skipped = false, there = false;
  $('#skip').onclick = () => { skipped = true; };
  for (const id of ['#upgrades', '#coach', '#handbook']) sheet(id, false);
  tour.end(true);
  line.textContent = moveTexts().leave; line.classList.remove('on'); box.querySelector('.years').classList.remove('on');
  veil.classList.add('soft'); veil.style.opacity = 0; box.classList.toggle('stills', calm); box.hidden = false; show('ending'); $('#skip').focus();
  await pause(30); veil.style.opacity = 1; await pause(450); veil.classList.remove('soft'); line.classList.add('on');
  const tape = sound.film('berth').catch(() => null);
  try {
    there = await Promise.race([scene.prepareMove().catch(() => false), (async () => { while (!skipped) await pause(60); return null; })()]);
    if (there && !skipped) {
      const [{ AT, SAID, STILLS }, { LEG }] = await Promise.all([import('./boarding.js'), import('./crossing.js')]), words = moveTexts(), texts = Object.entries(SAID).map(([key, [from, to]]) => [from, to, words[key]]), reel = await tape, all = LEG.end + AT.end, near = (s, at, half) => Math.max(0, 1 - Math.abs(s - at) / half), stride = strides(), EACH = 3.2;
      let s = calm ? STILLS[0] : 0.01, shown = 0;
      await animate(1e9, () => {
        const dt = stride(); if (calm) { shown += dt; s = STILLS[Math.min(STILLS.length - 1, Math.floor(shown / EACH))]; } else s = Math.min(all, s + dt);
        if (s < LEG.end) { if (scene.crossing) scene.crossing.s = s; } else { if (scene.crossing) scene.enter(); scene.age = s - LEG.end; }
        reel?.follow(s); const part = shown % EACH;
        veil.style.opacity = (calm ? Math.max(0, 1 - part / 0.7, 1 - (EACH - part) / 0.7) : Math.max(1 - s / 1.2, near(s, LEG.rise, 0.30) * 1.2, near(s, LEG.end, 0.34) * 1.3, near(s, all, 1.5) * 1.1)).toFixed(3);
        const text = calm ? texts.findLast(([at]) => at <= s + 1.5) : texts.find(([at, to]) => s >= at && s < to); line.classList.toggle('on', Boolean(text) && (!calm || (part > 0.5 && part < EACH - 0.6))); if (text && line.textContent !== text[2]) line.textContent = text[2];
      }, () => skipped || (calm ? shown >= STILLS.length * EACH : s >= all));
    }
  } finally {
    veil.style.opacity = 1; await pause(60); await tape; if (sound.reel) sound.filmed(skipped); scene.endMove(); line.classList.remove('on'); show(before);
    if (!again) { const on = move(inSkiff(), { calm, sound: { off: () => sound.dark(), on: (pitch) => sound.light(pitch) }, dark: true }); await pause(40); box.hidden = true; await on; }
    else { veil.classList.add('soft'); veil.style.opacity = 0; await pause(450); veil.classList.remove('soft'); box.hidden = true; }
  }
};

/** Hinein ins Spiel. Ein ganz neues beginnt mit dem Film. Ist die Grafik noch nicht so weit, geht es damit los, sobald sie bereit ist */
const dive = () => { dive.soon = untouched() && !scene.ready; if (dive.soon) show('menu'); else if (untouched()) opening(); else show('play'); };

/** Was am Ende eines Kapitels zusammengezählt wird: alle Missionen bis dahin, ohne die übersprungenen. */
function chapterFacts(key) {
  const last = game.missions.findIndex((m) => m.key === key), done = game.missions.filter((_, i) => i <= last && !state.skipped.includes(i));
  const [chapter, title, text] = game.endings[key], station = key === 'station';
  const code = Object.entries(scripts).flatMap(([name, source]) => (name === current ? editor.text : source).split('\n')).filter((line) => line.trim() && !line.trim().startsWith('#'));
  const books = new Map();   // Kapitel im Handbuch -> welche Teile davon schon dran waren
  for (const m of done) if (m.book != null) books.set(m.book, (books.get(m.book) ?? new Set()).add(m.part));
  // Die Kapitel des Python-Kurses heißen „3. Schleifen“. Nummer 15 ist der Ausblick auf die Zeit nach dem Spiel
  const topics = game.handbook.flatMap(([name], i) => { const [, n, topic] = name.match(/^(\d+)\. (.*)/) ?? []; if (!n || Number(n) >= 15 || !books.has(i)) return [];
    const parts = topic.split(', '), taught = parts.filter((_, part) => books.get(i).has(part)).join(', ');   // „Fehler abfangen, Dateien, Klassen“ kommt in Teilen
    return [[Number(n), books.get(i).has(null) ? topic : taught.charAt(0).toUpperCase() + taught.slice(1)]]; });
  return { chapter, title, text, station, seconds: state[station ? 'station' : 'won'], missions: done.length, lines: code.length,
    ideas: done.filter((m) => !m.challenge).flatMap((m) => m.concepts).filter((page) => page.form).length, topics: topics.sort((a, b) => a[0] - b[0]).map(([, topic]) => topic),
    more: station ? tr('Du hast das ganze Spiel geschafft. Weiter geht es im freien Spiel: jeden Tag eine Aufgabe, deine eigenen Ziele und ein noch größeres Feld.', 'You have completed the whole game. It goes on in free play: a task every day, your own goals and an even bigger field.')
      : tr('Doch die Tiefe ruft: In Kapitel 2 warten Muscheln, Handel und eine Werkstatt auf dich. Dein neues Ziel ist eine Station auf dem Meeresgrund.', 'But the deep is calling: mussels, trading and a workshop await you in chapter 2. Your new goal is a station on the seabed.') };
}

// ------------------------------------------------------------------- Ablauf
function receive(next) {
  // Ein anderer Spielstand oder ein Sprung im Entwicklermodus: Dann gibt es nichts zu feiern
  const place = (s) => s.reset.split(':')[0], fresh = !state || place(state) !== place(next), won = state?.won, station = state?.station, known = state?.update;
  if (state && next.reset !== state.reset) { mission = undefined; if (fresh) forgetMessages(); for (const k in shown) shown[k] = null; }
  if (state && next.size !== state.size && !next.cells) return;   // unvollständig, das nächste Bild kommt gleich
  state = { ...state, ...next };
  showScenery(state.scenery);
  scene.apply(next);
  dressDrone();
  if (!fresh) {
    const old = receive.earned;
    for (const key of next.earned.filter((k) => !old.includes(k))) {
      const extra = unlockedAt(next.earned.indexOf(key) + 1);
      cheer(tr('Erfolg', 'Achievement'), game.feats[key], extra || tr('Alle stehen im Spielmenü unter „Statistik und Erfolge“.', 'See them all in the game menu under “Statistics and achievements”.'), '', key, Boolean(extra));
    }
    if (next.training) {   // sonst stehen die Sterne in der Meldung zur geschafften Mission
      const { key, title } = tasks()[next.training.index], stars = newStars(next.stars[key], receive.stars[key]);
      if (stars) cheer(tr('Neuer Stern', 'New star'), title, stars);
    }
  }
  if (!fresh && next.free && receive.counts) {
    const [days, own] = next.free.counts;
    if (days > receive.counts[0]) cheer(tr('Aufgabe des Tages', 'Task of the day'), next.free.title, `${tr('Belohnung', 'Reward')}: ${next.free.reward}`);
    if (own > receive.counts[1]) cheer(tr('Dein Ziel', 'Your goal'), tr('Erreicht!', 'Reached!'), next.free.own.goals.map(([, , need, label]) => `${number(need)} ${label}`).join(', '));
  }
  receive.counts = next.free?.counts;
  if (freePlay?.box.open) freePlay.draw();
  receive.earned = next.earned;
  receive.stars = next.stars;
  if (next.sea && next.sea.number !== receive.sea && !fresh && !document.hidden) sound.visit();
  receive.sea = next.sea?.number;
  next.events.forEach((e) => {
    scene.effect(e);
    if (document.hidden) return;
    float(e);
    if (e[0] === 'ping') sound.ping();
    else if (e[0] === 'flash') sound.build();
    else if (e[3].startsWith('+')) sound.gain(Object.keys(resources).find((k) => resources[k].color === e[4]));
    else sound.warn();
  });
  for (const [output, list] of [[farmOutput, next.log], [labOutput, next.lab.log]]) {
    for (const [kind, text] of list) {
      log(text, kind, output);
      if (kind === 'why') offerMute(output);
    }
  }
  if (next.error) showError(next.error);
  if (next.lab.error) showError(next.lab.error, labOutput);
  if (!fresh && (next.error || next.lab.error)) settle();
  tour?.watch(program(), !fresh && next.events.some(([kind]) => kind === 'gain'));
  if (next.update && !known) notify('Update', tr(`Version ${next.update.version} ist da`, `Version ${next.update.version} is here`), next.update.auto
    ? tr('Sie wird beim Schließen des Spiels installiert.', 'It will be installed when you close the game.') : tr('Lade sie dort herunter, wo du das Spiel herhast.', 'Download it where you got the game.'));
  if (next.mission != null && game.missions[next.mission].key === 'surface') sound.warm('dawn');
  if (next.mission != null && game.missions[next.mission].key === 'station') sound.warm('yard');   // der Film kommt bald
  if (!fresh && next.won !== null && won === null) finale('surface');
  if (!fresh && next.station !== null && station === null) { scene.environment.parade = 'wait'; finale('station'); }
}

function layout() {
  const first = [...$('#resources').children].find((n) => n.offsetWidth), head = $('#resources').offsetTop + (first ? first.offsetTop + first.offsetHeight : 0) + 10, ring = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ring'));
  const signs = [...$('#resources').children].filter((n) => n.offsetWidth).at(-1);
  $('#bulkhead').hidden = !signs || $('#deck').clientWidth - signs.offsetLeft - $('#resources').offsetLeft - signs.offsetWidth < 124;   // die Lampe nur, wenn neben den Zählwerken Platz ist
  if (view === 'play' && layout.head !== head) document.documentElement.style.setProperty('--head', `${layout.head = head}px`);   // unter den Zählwerken fängt das Bullauge an
  const g = 14, rim = view === 'play' ? ring - 6 : 0, bottom = innerHeight - g - rim;   // rim: so breit ist der Rahmen um die Welt
  if (view !== 'play') {
    scene.free = { x: g, y: g, w: innerWidth - 2 * g, h: bottom - g };
    let x = 0, y = 0; const nav = $('#start nav');
    for (let node = nav; node; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }   // ohne die Bewegung beim Einblenden
    scene.signs = [x, y, x + nav.offsetWidth, y + nav.offsetHeight];
    return;
  }
  const left = $('#panel').offsetLeft - rim, top = head + ring;
  let x = g + rim;
  if (helpOpen()) {   // Die Rohstoffe bleiben sichtbar, und die Welt rückt neben die Hilfe, wenn Platz ist
    const sheetBox = $('#coach');
    sheetBox.style.top = `${head + 4}px`;
    const right = sheetBox.offsetLeft + sheetBox.offsetWidth + g;
    if (left - right > 240) x = right;
  }
  const dial = $('#power');   // die Anzeige sitzt rechts unten auf dem Rahmen, siehe frameField() in scene.js
  scene.free = { x, y: top, w: Math.max(120, left - x - g), h: Math.max(120, bottom - top), dial: dial.offsetWidth ? dial.offsetLeft - 2 : null };
}

// ------------------------------------------------- Hauptmenü und Fotomodus
let view = 'menu', wideTimer;
/** Wechselt zwischen 'menu', 'play', 'photo' und 'ending' (Schluss eines Kapitels). */
function show(next) {
  const before = view;
  view = next;
  const play = next === 'play', body = document.body.classList;
  scene.mode = next;
  body.toggle('menu', next === 'menu');
  body.toggle('photo', next === 'photo');
  body.toggle('ending', next === 'ending');
  $('#panel').inert = !play;
  $('#start').inert = next !== 'menu';
  scene.canvas.tabIndex = play ? 0 : -1;   // dort sieht man sich mit den Pfeiltasten um, siehe sights.js
  $('#menu').hidden = true;
  sheet('#upgrades', false);
  // Das Bild wird erst schmaler, wenn die Konsole es ganz verdeckt
  clearTimeout(wideTimer);
  if (play) wideTimer = setTimeout(() => body.remove('wide'), scene.reduced ? 0 : 800); else body.add('wide');
  if (play && state.mission === 0 && !seen.has('tour') && !game.developer && (before === 'menu' || before === 'ending')) setTimeout(() => { if (view === 'play' && !tour.active) startTour(); }, 900);
  if (play) { editor.focus(); scene.coolPrologue(); }
  else if (next === 'menu') { drawStart(); $('#play').focus(); }
  clearTimeout(photoKeys.later);
  if (next === 'photo') { scene.framePhoto(); photoKeys(true); }
  else if (before === 'photo') scene.lookHome();
  show.back = before === 'photo' ? 'play' : before;
  layout();
}

/** Wie man sich im Fotomodus bewegt. Steht am Anfang kurz da und verschwindet, sobald man losgegangen ist */
function photoKeys(open) {
  const box = $('#photo-keys'), finger = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  const rows = finger ? [[tr('Ein Finger', 'One finger'), tr('drehen', 'turn')], [tr('Zwei Finger', 'Two fingers'), tr('gehen und zoomen', 'move and zoom')], [tr('Doppelt tippen', 'Double tap'), tr('zum ersten Blick', 'back to the first view')]]
    : [[tr('Ziehen', 'Drag'), tr('drehen', 'turn')], [tr('Rechts ziehen', 'Drag with right button'), tr('verschieben', 'move')], [tr('Mausrad', 'Wheel'), tr('hin zu dem, worauf du zeigst', 'towards what you point at')],
      ['W A S D', tr('gehen', 'walk')], ['Q  E', tr('tiefer, höher', 'down, up')], [tr('Doppelklick', 'Double click'), tr('zum ersten Blick', 'back to the first view')]];
  box.replaceChildren(...rows.map(([key, what]) => el('div', {}, el('dt', { textContent: key }), el('dd', { textContent: what }))));
  box.classList.toggle('open', open); $('#photo-help').setAttribute('aria-expanded', open);
  clearTimeout(photoKeys.later);
  const from = performance.now(), hide = () => { if (performance.now() - scene.lens.used < 700 && performance.now() - from > 5000 || performance.now() - from > 14000) photoKeys(false); else photoKeys.later = setTimeout(hide, 500); };
  if (open) photoKeys.later = setTimeout(hide, 5000);
}

function drawStart() {
  if (!scene.ready) return;   // „Wird geladen“ bleibt stehen, bis die Grafik bereit ist, sonst taucht man in ein leeres Bild
  const begun = state.mission !== 0 || state.known.some((k) => state.items[k] > 0), total = game.missions.length;
  $('#play b').textContent = begun ? tr('Weiterspielen', 'Continue') : tr('Abtauchen', 'Dive in');
  $('#play small').textContent = begun ? (state.mission == null ? tr('Alle Missionen erfüllt', 'All missions completed')
    : tr(`Mission ${state.mission + 1} von ${total}: ${game.missions[state.mission].title}`, `Mission ${state.mission + 1} of ${total}: ${game.missions[state.mission].title}`)) : tr(`${total} Missionen, echtes Python`, `${total} missions, real Python`);
  if (game.runs > 1) $('#play small').prepend(`${game.run} · `);
  $('#start-new').hidden = !begun;
  $('#start-load').hidden = false;   // auch ohne eigenen Spielstand: Vielleicht hat man einen als Datei dabei
  $('#play').disabled = false;
  window.boot.done();
  if (untouched()) setTimeout(() => { if (view === 'menu') guard(() => scene.warmPrologue())(); }, 500);
}

function download(blob, kind = '', name = '') {
  const link = el('a', { href: URL.createObjectURL(blob), download: name || `while-submerged-${kind && `${kind}-`}${new Date().toLocaleString('sv').replace(' ', '_').replaceAll(':', '-')}.png` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 600000);   // so lange darf der Speichern-Dialog offen sein
}

function savePhoto() {
  scene.photo().then((blob) => download(blob));
  sound.click();
}

/** Langzeitbelichtung in „Tiefsee“, siehe exposure.js. Fehlt das Bildpaket noch, wird erst danach gefragt */
async function exposePhoto() {
  sound.click();
  if (!(state?.scenery ?? game.scenery).ready) { await askScenery('photo'); return; }
  const box = $('#exposure'), paper = box.querySelector('canvas'), note = box.querySelector('p'), bar = box.querySelector('progress'), [close, keep] = box.querySelectorAll('button'), stop = new AbortController();
  const title = tr('Tiefsee-Foto', 'Deep Sea photo'); let done = false;
  Object.assign(paper, { width: 16, height: 9, ariaLabel: title }); bar.hidden = false; bar.removeAttribute('value'); keep.hidden = true; close.textContent = tr('Abbrechen', 'Cancel');
  close.onclick = () => box.close(); keep.onclick = () => { sound.click(); paper.toBlob((blob) => download(blob, tr('tiefsee', 'deep-sea')), 'image/png'); };
  box.onclose = () => stop.abort(); box.classList.remove('done'); box.showModal();
  const tell = (n) => {
    if (n < 0) { note.textContent = tr('Das Meer wird auf der Stufe „Tiefsee“ aufgebaut. Beim ersten Mal dauert das ein paar Minuten, danach geht es schnell.', 'The sea is being rebuilt at “Deep Sea” quality. The first time takes a few minutes, after that it is quick.'); return; }
    bar.value = n; note.textContent = tr(`Nicht wackeln, die Blende ist offen: Bild ${n} von ${SHOTS}`, `Hold still, the shutter is open: frame ${n} of ${SHOTS}`);
  };
  try { done = await expose(scene, paper, tell, stop.signal); } catch (e) { console.error(e); }
  if (stop.signal.aborted) return;
  bar.hidden = true; keep.hidden = !done; close.textContent = tr('Zurück', 'Back'); box.classList.toggle('done', done);
  note.textContent = done ? tr('Entwickelt. So sieht es da draußen wirklich aus.', 'Developed. This is what it really looks like out there.') : tr('Das Foto ist nichts geworden. Versuch es noch einmal, am besten nach einem Neustart des Spiels.', 'The photo did not turn out. Try again, ideally after restarting the game.');
  if (done) keep.focus();
}

function setPanel(width) {
  const w = Math.max(400, Math.min(width, innerWidth - 420));
  document.documentElement.style.setProperty('--panel', `${w}px`);
  document.documentElement.style.setProperty('--turn', `${Math.round(-w * 0.9)}deg`);   // das Rad am Rohr dreht sich mit
  store.set('panel', String(w));
}

function reload() {
  try { sessionStorage.setItem('resume', '1'); } catch { /* dann eben ins Menü */ }
  location.reload();
}

/** Lädt die Seite neu und bleibt dabei im Spiel oder im Hauptmenü. */
const restart = () => { if (view === 'play') reload(); else location.reload(); };

// ------------------------------------------------------------- Spielstände
/** Wechselt den Spielstand. Danach darf nichts mehr aus dem alten Editor gespeichert werden. */
async function changeRun(command, body) {
  await save();
  await stopwatch.flush().catch(() => {});   // was bis hierhin gespielt wurde, gehört noch zum alten
  await api(command, body);
  current = null;
}

async function newGame() {
  const { name: hint } = await api('free_name');
  if (!await dialog({ title: tr('Neues Spiel', 'New game'), ok: tr('Beginnen', 'Start'), input: '', hint,
    text: tr('Dein bisheriges Spiel bleibt erhalten. Du findest es unter „Spiel laden“.\n\nWie soll das neue heißen? Lässt du das Feld leer, gilt der graue Name.',
      'Your current game is kept. You can find it under “Load game”.\n\nWhat should the new one be called? If you leave the field empty, the grey name is used.'),
    attempt: (name) => changeRun('new_game', { name }) })) return;
  store.set('script', 'main.py');
  reload();
}

// ------------------------------------------------------- Entwicklermodus
/** Fünf Klicks auf die Versionsnummer öffnen ihn. Er hat einen eigenen Spielstand. */
function watchVersion() {
  let clicks = 0, timer;
  $('#version').onclick = guard(async () => {
    clearTimeout(timer);
    timer = setTimeout(() => { clicks = 0; }, 2000);
    if (++clicks < 5 || game.developer) return;
    clicks = 0;
    $('#menu').hidden = true;
    const yes = await dialog({ title: tr('Entwicklermodus', 'Developer mode'), ok: tr('Öffnen', 'Open'),
      text: tr('Zum Ausprobieren: Hier kannst du zu jeder Mission springen und alles sofort freischalten. Der Entwicklermodus hat einen eigenen Spielstand. Dein eigenes Spiel bleibt, wie es ist.',
        'For trying things out: here you can jump to any mission and unlock everything right away. Developer mode has its own saved game. Your own game stays as it is.') });
    if (yes === null) return;
    await changeRun('developer', { on: true });
    store.set('script', 'main.py');
    reload();
  });
}

function buildDeveloper() {
  const dev = guard((action, value = null, key = null) => api('dev', { action, value, key }));
  const play = () => { if (view !== 'play') show('play'); };
  const act = (open) => () => { play(); open(); };
  const mission = () => game.missions[state.mission ?? game.missions.length - 1];
  const bar = new DeveloperBar($('#dev'), game, {
    dev, state: () => state, folded: store.get('dev') === 'folded', remember: (folded) => store.set('dev', folded ? 'folded' : ''),
    jump: guard(async (key) => {
      await save();
      if (isPractice(current)) toFarm();
      offerNews.stale = state.reset;   // sonst ginge noch die Erklärung der Mission auf, von der man wegspringt
      try { await api('dev', { action: 'jump', key }); } catch (e) { offerNews.stale = null; throw e; }
      $('#concept').close();
      if (tour.single) tour.end(false);   // ein Hinweis von eben läge sonst über der Erklärung
      missionSince = offerTip.last = performance.now();   // erst die Erklärung, Hinweise später
      seen.drop('news:', 'log:');
      emptyOutput(farmOutput);
      emptyOutput(labOutput);
      play();
    }),
    puzzles: guard(async () => { await api('dev', { action: 'puzzles' }); seen.drop('aside:'); }),
    solve: guard(async (start) => {
      const { text, files, practice, buy } = await api('dev', { action: 'solve' });
      if (text == null) return;
      play();
      await api('stop', {});
      await save();
      for (const [name, content] of files) await api('save_script', { name, content });
      await syncScripts();
      if (practice && current !== state.practice) await openPractice(); else if (!practice && isPractice(current)) toFarm();
      editor.text = text;
      await save();
      if (start) setTimeout(guard(async () => { await run(); if (buy) await api('unlock', { key: buy }); }), 400);   // erst wenn die Seite weiß, dass das alte Programm steht
    }),
    mood: (value) => { devMood = value; sound.setMood(journey()); scene.setSea(journey()); },
    daytime: (value) => { scene.wonders.fixed = value || null; },
    wonder: (name) => { play(); scene.wonders.play(name); },
    leave: guard(async () => { await changeRun('developer', { on: false }); store.set('script', 'main.py'); location.reload(); }),
    sounds: { ...Object.fromEntries(['click', 'open', 'page', 'shut', 'launch', 'halt', 'build', 'error', 'warn', 'ping', 'bolt', 'upgrade', 'unlocked', 'medal', 'right', 'visit', 'whale'].map((name) => [name, () => sound[name]()])),
      ...Object.fromEntries(['nodule', 'ore', 'crystal', 'data', 'relic', 'pearl', 'coin', 'alloy', 'glass', 'circuit', 'engine', 'module'].map((item) => [`gain ${item}`, () => sound.gain(item)])),
      arrive: () => { for (let i = 0; i < 6; i++) setTimeout(() => sound.arrive(i / 6, i === 5), i * 75); }, mission: () => sound.mission(), 'mission section': () => sound.mission('section'), 'mission smart': () => sound.mission('smart') },
    scenes: {
      [tr('Anfang', 'Opening')]: () => opening(true), [tr('Umzug', 'Moving in')]: () => voyage(true), [tr('Auftauchen', 'Surfacing')]: () => finale('surface'), [tr('Station', 'Station')]: () => finale('station'),
      [tr('Logbuch und Erklärung', 'Logbook and explanation')]: act(() => { seen.drop('log:'); openNews(state.mission ?? 0, true); }),
      [tr('Einführung', 'Introduction')]: act(() => startTour(true)),
      [tr('Geht auch so', 'Another way')]: act(() => showBetter(mission().better ? mission() : game.missions.find((m) => m.better))),
      [tr('Weiter vorn einsteigen', 'Skip ahead')]: act(skipAhead),
      [tr('Neuigkeiten', 'What’s new')]: async () => showNews((await api('dev', { action: 'news' })).news),
      [tr('Frage nach Absturz', 'Question after a crash')]: () => { game.crashed ||= tr('Nur ein Beispiel aus dem Entwicklermodus.', 'Just an example from developer mode.'); askCrash(); },
      [tr('Meldung', 'Message')]: act(() => notify(tr('Mission geschafft', 'Mission complete'), mission().title, tr('So sieht eine Meldung aus.', 'This is what a message looks like.'), '', { pay: { sum: Object.fromEntries(mission().reward), land() {} } })),
      [tr('Meldung am Ende eines Abschnitts', 'Message at the end of a section')]: act(() => notify(tr('Abschnitt geschafft', 'Section complete'), mission().section[0], tr('So sieht eine Meldung aus.', 'This is what a message looks like.'), '', { big: true, pay: { sum: Object.fromEntries(mission().reward), land() {} } })),
      [tr('Nach Feedback fragen', 'Ask for feedback')]: act(() => askFeedback()), [tr('… am Ende', '… at the end')]: act(() => askFeedback(true)),
      [tr('Hinweise', 'Tips')]: act(() => tour.tip(['help', 'step', 'book', 'fast'][buildDeveloper.tip = ((buildDeveloper.tip ?? -1) + 1) % 4])),
      [tr('Alles wie beim ersten Mal', 'Everything as if new')]: act(() => { seen.keep(['tour']); offerTip.last = null; }),
    },
  });
  setInterval(() => bar.draw(), 300);
}

/** Liste aller Spielstände: zum Laden und Löschen, oder aus den Einstellungen zum Zurücksetzen. */
async function showRuns(resetting) {
  const box = $('#runs'), list = box.querySelector('ul');
  box.querySelector('h2').textContent = resetting ? tr('Spielstand zurücksetzen', 'Reset a game') : tr('Spiel laden', 'Load game');
  const note = box.querySelector('p');
  const say = (text = '') => { note.textContent = text || (resetting ? tr('Welcher soll wieder bei null anfangen?', 'Which one should start from zero again?') : game.runs < 2 && $('#start-new').hidden ? tr('Hast du ein Spiel als Datei dabei? Dann öffne es unten mit „Aus Datei laden“.', 'Did you bring a game as a file? Then open it below with “Load from a file”.')
    : tr('Welches möchtest du spielen? Mit „Als Datei“ nimmst du eins auf einen anderen Rechner mit.', 'Which one do you want to play? “As a file” lets you take one to another computer.')); };
  const act = (action) => async () => { try { await action(); } catch (e) { say(e.message); } };
  const draw = async () => {
    await stopwatch.flush().catch(() => {});
    const { runs } = await api('runs');
    game.runs = runs.length;
    list.replaceChildren(...runs.map((r) => {
      const progress = { damaged: tr('Beschädigt', 'Damaged'), newer: tr('Aus einer neueren Version', 'From a newer version') }[r.state]
        ?? (r.mission === null ? tr('Alle Missionen erfüllt', 'All missions completed') : tr(`Mission ${r.mission + 1} von ${game.missions.length}`, `Mission ${r.mission + 1} of ${game.missions.length}`));
      const when = new Date(r.saved * 1000).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
      const button = (textContent, onclick, props = {}) => {
        const node = el('button', { type: 'button', textContent, onclick: act(onclick), ...props });
        node.ariaLabel = `${textContent}: ${r.name}`;
        return node;
      };
      return el('li', { className: r.active ? 'active' : '' },
        el('div', {}, el('b', { textContent: r.name }), el('small', { textContent: progress }),
          ...(r.state === 'ok' ? [el('small', { textContent: [`${tr('Gespielt', 'Played')}: ${spell(r.played.seconds)}`, sinceText(r.played, tr)].filter(Boolean).join(', ') }), el('small', { textContent: `${tr('Programme liefen', 'Programs ran')}: ${spell(r.time)}` })] : []),
          el('small', { textContent: r.active ? tr('Wird gerade gespielt', 'Currently playing') : `${tr('Zuletzt', 'Last played')}: ${when}` })),
        ...(resetting ? [button(tr('Zurücksetzen', 'Reset'), () => resetRun(r))] : [
          button(tr('Laden', 'Load'), async () => {
            if (!r.active) { await changeRun('load_game', { run: r.id }); store.set('script', 'main.py'); reload(); }
            else { box.close(); show('play'); }
          }),
          ...(r.state === 'ok' ? [button(tr('Als Datei', 'As a file'), () => exportRun(r))] : []),
          button(tr('Löschen', 'Delete'), () => deleteRun(r), { className: 'danger' })]));
    }));
  };
  const resetRun = async (r) => {
    const answer = await dialog({ title: tr(`„${r.name}“ zurücksetzen?`, `Reset “${r.name}”?`), ok: tr('Zurücksetzen', 'Reset'), careful: true,
      text: tr('Rohstoffe, Upgrades und Missionen fangen wieder bei null an. Zurück geht das nicht.', 'Resources, upgrades and missions start from zero again. There is no way back.'),
      check: tr('Auch die Skripte leeren. Die alten landen im Ordner „scripts_backup“.', 'Clear the scripts, too. The old ones are moved to the “scripts_backup” folder.') });
    if (!answer) return;
    await (r.active ? changeRun : api)('reset_game', { run: r.id, scripts: answer.checked });
    if (r.active) { restart(); return; }
    await draw();
    say(tr(`„${r.name}“ fängt wieder bei null an.`, `“${r.name}” starts from zero again.`));
  };
  const exportRun = async (r) => {
    if (r.active) await save();
    const { name, data } = await api('export_game', { run: r.id });
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    download(new Blob([bytes], { type: 'application/octet-stream' }), '', `While Submerged - ${name.replace(/[\\/:*?"<>|]/g, '_')}.submerged`);
    say(tr('Kopiere die Datei auf den anderen Rechner. Dort öffnest du sie hier mit „Aus Datei laden“. Frühere Fassungen deiner Skripte sind nicht dabei.',
      'Copy the file to the other computer. There you open it here with “Load from a file”. Earlier versions of your scripts are not included.'));
  };
  const take = box.querySelector('[data-import]'), field = box.querySelector('[type=file]');
  take.hidden = resetting;
  take.onclick = () => field.click();
  field.onchange = act(async () => {
    const [file] = field.files;
    field.value = '';
    if (!file) return;
    if (file.size > 3_500_000) throw new Error(tr('Diese Datei ist zu groß für einen Spielstand.', 'This file is too large for a saved game.'));
    if (!await dialog({ title: tr('Kennst du diese Datei?', 'Do you know this file?'), ok: tr('Laden', 'Load'), careful: true,
      text: tr('Ein Spielstand enthält Skripte, und die dürfen auf deinem Rechner alles, was du auch darfst. Das Spiel probiert sie manchmal schon aus, bevor du auf Start klickst.\n\nLade ihn nur, wenn er von dir ist oder von jemandem, dem du vertraust.',
        'A saved game contains scripts, and they may do anything on your computer that you may do. The game sometimes tries them out before you click Start.\n\nOnly load it if it is yours or from someone you trust.') })) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const { name } = await api('import_game', { data: btoa(text) });
    await draw();
    say(tr(`„${name}“ ist jetzt in der Liste. Deine anderen Spiele sind unverändert.`, `“${name}” is now in the list. Your other games are unchanged.`));
    drawStart();
  });
  const deleteRun = async (r) => {
    if (!await dialog({ title: tr(`„${r.name}“ löschen?`, `Delete “${r.name}”?`), ok: tr('Löschen', 'Delete'), careful: true,
      text: tr('Der Spielstand und seine Skripte werden endgültig gelöscht.', 'The game and its scripts will be deleted for good.') })) return;
    await (r.active ? changeRun : api)('delete_game', { run: r.id });
    if (r.active) { location.reload(); return; }
    await draw();
    say(tr(`„${r.name}“ ist gelöscht.`, `“${r.name}” has been deleted.`));
    drawStart();
  };
  say();
  await draw();
  box.showModal();
}

/** Zeigt hinter „Automatisch“, welche Stufe gerade läuft, und merkt sie sich fürs nächste Mal. */
function showQuality({ auto, level, id, failed }) {
  if (failed) {   // „Tiefsee“ war zu viel: ehrlich sagen und „Ultra“ nehmen, auch beim nächsten Start
    $('#quality').value = 'ultra';
    $('#quality').onchange({ target: $('#quality') });
    notify(tr('Grafik', 'Graphics'), tr('„Tiefsee“ ist zu viel für diesen Rechner', '“Deep Sea” is too much for this computer'), tr('Damit alles flüssig bleibt, läuft das Spiel jetzt mit „Ultra“.', 'To keep everything smooth, the game now runs on “Ultra”.'));
    return;
  }
  if (auto) store.set('quality-auto', id);
  const select = $('#quality'), name = select.querySelector(`[value=${level}]`).textContent.replace(/ …$/, '');
  select.querySelector('[value=auto]').textContent = tr('Automatisch', 'Automatic') + (auto ? ` (${name})` : '');
  // Kurz nach dem Start dauert es ein paar Sekunden, bis die gewählte Stufe da ist
  select.ariaBusy = String(scene.pending);
  for (const option of select.options) option.textContent = option.textContent.replace(/ …$/, '') + (scene.pending && option.selected ? ' …' : '');
}

/** „Tiefsee“ braucht ein eigenes Bildpaket (game/scenery.py). Es wird erst geladen, wenn jemand die Stufe wählt. */
const scenery = { wanted: false, seen: '' };
async function pickQuality(name) {
  const { ready, mb } = state?.scenery ?? game.scenery;
  if (name !== 'beyond' || ready) {
    scenery.wanted = false; store.set('quality', name); scene.setQuality(name, store.get('quality-auto', undefined)); showQuality(scene.governor);
    return;
  }
  $('#quality').value = store.get('quality', 'auto');
  await askScenery(true);
}
/** what: true, wer die Stufe will, 'photo' für ein einzelnes Foto. Das geht auf jedem Rechner */
async function askScenery(what) {
  const { mb } = state?.scenery ?? game.scenery, photo = what === 'photo';
  if ((state?.scenery ?? game.scenery).share !== null) return;   // lädt schon
  const go = await dialog({ title: tr('Grafikstufe „Tiefsee“', '“Deep Sea” graphics'), ok: tr(`${mb} MB laden`, `Download ${mb} MB`), cancel: tr('Lieber nicht', 'Not now'),
    text: tr(`So nah kommst du dem echten Meer sonst nur mit Taucherflasche: fotografierte Felsen, Korallen und Pflanzen, eingerichtete Zimmer hinter jedem Bullauge.\n\n${photo ? `Dafür braucht das Spiel einmal ein Bildpaket von ${mb} MB aus dem Internet. Ein einzelnes Foto schafft jeder Rechner, er nimmt sich dafür nur mehr Zeit.` : `Dafür braucht das Spiel einmal ein Bildpaket von ${mb} MB aus dem Internet und einen wirklich starken Rechner. Ist er zu langsam, schaltet das Spiel von selbst wieder zurück.`}`,
      `The closest you can get to the real sea without a diving tank: photographed rocks, corals and plants, furnished rooms behind every porthole.\n\n${photo ? `For this the game needs a one-time ${mb} MB picture pack from the internet. Any computer can manage a single photo, it just takes its time.` : `For this the game needs a one-time ${mb} MB picture pack from the internet and a really powerful computer. If yours is too slow, the game switches back by itself.`}`) });
  if (go) { scenery.wanted = what; await api('scenery', { wish: 'load' }); $('#supply').showModal(); supply({ mb, share: 0 }); }
}
const troubleWith = (problem, mb) => (problem === 'space' ? tr(`Zu wenig Platz auf der Festplatte. Gebraucht werden ${mb * 3} MB.`, `Not enough disk space. ${mb * 3} MB are needed.`) : problem === 'broken' ? tr('Das Bildpaket kam beschädigt an.', 'The picture pack arrived damaged.') : tr('Das Bildpaket ließ sich nicht laden. Bist du mit dem Internet verbunden?', 'The picture pack could not be downloaded. Are you connected to the internet?'));
/** Der Ladebildschirm. Wer ihn schließt, spielt weiter, und die Anzeige im Menü zählt mit */
function supply({ ready, mb, share, problem }) {
  const box = $('#supply'), bar = box.querySelector('progress'), note = box.querySelector('.supply-note'), [stop, go] = box.querySelectorAll('button'); if (!box.open) return;
  const shut = () => box.close(), oops = share === null && !ready && problem, got = Math.min(1, (share ?? 0) / 0.95);   // die letzten 5 % sind das Auspacken
  go.textContent = oops ? tr('Noch einmal', 'Try again') : tr('Solange weiterspielen', 'Keep playing meanwhile'); go.onclick = oops ? guard(() => { supply.from = null; return api('scenery', { wish: 'load' }); }) : shut;
  stop.hidden = Boolean(ready); stop.textContent = oops ? tr('Zurück', 'Back') : tr('Abbrechen', 'Cancel');
  stop.onclick = guard(async () => { shut(); scenery.wanted = false; if (!oops) await api('scenery', { wish: 'stop' }); });
  bar.hidden = Boolean(oops);
  if (oops) { note.textContent = troubleWith(problem, mb); return; }
  if (ready) {   // jetzt baut scene.js die Stufe auf
    bar.removeAttribute('value'); note.textContent = tr('Alles ist da. Jetzt wird das Meer neu aufgebaut, das dauert beim ersten Mal ein paar Minuten.', 'Everything has arrived. Now the sea is being rebuilt, which takes a few minutes the first time.');
    const wait = setInterval(() => { if (!box.open || !scene.pending) { clearInterval(wait); box.close(); } }, 300);
    return;
  }
  if (got >= 1) { bar.removeAttribute('value'); note.textContent = tr('Angekommen. Jetzt wird ausgepackt.', 'It has arrived and is being unpacked.'); return; }
  bar.value = got; const now = performance.now(); if (!(supply.from?.got <= got)) supply.from = { now, got };
  const { from } = supply, left = got > from.got && now - from.now > 3000 ? (1 - got) * (now - from.now) / (got - from.got) / 60000 : 0;
  note.textContent = tr(`${Math.round(got * mb)} von ${mb} MB`, `${Math.round(got * mb)} of ${mb} MB`) + (!left ? '' : left < 1 ? tr(', noch weniger als eine Minute', ', less than a minute left') : tr(`, noch etwa ${Math.ceil(left)} Minuten`, `, about ${Math.ceil(left)} minutes left`));
}
function showScenery({ ready, mb, share, problem, stored }) {
  const key = [ready, share, problem, scenery.wanted, stored].join(); if (key === scenery.seen) return;
  scenery.seen = key;
  const box = $('#scenery'), [text, bar, button] = box.children, option = $('#quality option[value=beyond]');
  option.hidden = option.disabled = $('#photo-long').hidden = !ready && !mb;
  $('#photo-long').textContent = share !== null ? tr(`Bildpaket: ${Math.round(share * mb)} von ${mb} MB`, `Picture pack: ${Math.round(share * mb)} of ${mb} MB`) : tr('Tiefsee-Foto belichten', 'Expose a Deep Sea photo');
  $('#photo-long').disabled = share !== null;
  const trouble = scenery.wanted && share === null && !ready && problem;
  box.hidden = share === null && !trouble && !stored; bar.hidden = share === null; bar.value = share ?? 0;
  if (share !== null) { text.textContent = tr(`Bildpaket: ${Math.round(share * mb)} von ${mb} MB`, `Picture pack: ${Math.round(share * mb)} of ${mb} MB`); button.textContent = tr('Abbrechen', 'Cancel'); button.onclick = guard(async () => { scenery.wanted = false; await api('scenery', { wish: 'stop' }); }); }
  else if (trouble) {
    text.textContent = troubleWith(problem, mb);
    button.textContent = tr('Noch einmal', 'Try again'); button.onclick = guard(() => api('scenery', { wish: 'load' }));
  } else if (stored) { text.textContent = tr('Bildpaket für „Tiefsee“ ist geladen', 'Picture pack for “Deep Sea” is installed'); button.textContent = tr('Löschen', 'Delete'); button.onclick = guard(async () => {
    if (!await dialog({ title: tr('Bildpaket löschen?', 'Delete the picture pack?'), text: tr('Das gibt Platz auf der Festplatte frei. Du kannst es jederzeit wieder laden.', 'This frees disk space. You can download it again at any time.'), ok: tr('Löschen', 'Delete') })) return;
    if (store.get('quality', 'auto') === 'beyond') { $('#quality').value = 'ultra'; await pickQuality('ultra'); }
    await api('scenery', { wish: 'remove' }); }); }
  if (ready && scenery.wanted === 'photo') { scenery.wanted = false; $('#supply').close(); notify(tr('Fotomodus', 'Photo mode'), tr('Tiefsee', 'Deep Sea'), tr('Das Bildpaket ist da. Such dir eine schöne Stelle und belichte.', 'The picture pack has arrived. Find a beautiful spot and expose.')); }
  if (ready && scenery.wanted) { $('#quality').value = 'beyond'; pickQuality('beyond'); if (!$('#supply').open) notify(tr('Grafik', 'Graphics'), tr('Tiefsee', 'Deep Sea'), tr('Das Bildpaket ist da. Das Meer wird gerade neu aufgebaut, das dauert beim ersten Mal ein paar Minuten.', 'The picture pack has arrived. The sea is being rebuilt, which takes a few minutes the first time.')); }
  supply({ ready, mb, share, problem });
}

/** Trennlinie zwischen Code und Ausgabe: ziehen, Pfeiltasten oder Doppelklick für die normale Größe. */
function buildSplit() {
  const line = $('#split'), panel = $('#panel');
  const tall = () => farmOutput.offsetHeight || labOutput.offsetHeight;   // die verdeckte hat keine Höhe
  const set = (height) => {
    panel.classList.remove('quiet');
    const before = tall(), room = before + $('#editor').offsetHeight, usual = panel.style.getPropertyValue('--console');
    const share = Math.max(70, Math.min(height, Math.max(70, room - 100, before))) / panel.clientHeight * 100;
    panel.style.setProperty('--console', `${share.toFixed(2)}%`);
    // Im kleinsten Fenster ist alles schon zusammengedrückt. Da würde sie beim Größerziehen kleiner, also bleibt sie lieber, wie sie ist
    if (height >= before && tall() < before) { panel.style.setProperty('--console', usual); return; }
    store.set('console', share.toFixed(2));
  };
  const saved = Number(store.get('console', 0));
  if (saved > 0 && saved < 100) panel.style.setProperty('--console', `${saved}%`);
  line.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    line.setPointerCapture(e.pointerId);
    const from = e.clientY, height = tall();
    line.onpointermove = (m) => set(height + from - m.clientY);
    line.onpointerup = line.onpointercancel = () => { line.onpointermove = null; };
  });
  line.ondblclick = () => { panel.style.removeProperty('--console'); store.set('console', 0); };
  line.onkeydown = (e) => {
    const by = { ArrowUp: 24, ArrowDown: -24 }[e.key];
    if (by) { e.preventDefault(); set(tall() + by); }
  };
}

// ---------------------------------------------------------------- Tasten
function showKeys() {
  const mac = /Mac/.test(navigator.platform), ctrl = mac ? '⌘' : tr('Strg', 'Ctrl'), shift = tr('Umschalt', 'Shift'), space = tr('Leertaste', 'Space');
  const groups = [
    [tr('Programm', 'Program'), [['F5', tr('Starten oder weiterlaufen lassen', 'Start or continue')], [`${shift}+F5`, tr('Stoppen', 'Stop')], ['F10', tr('Anhalten, dann Zeile für Zeile', 'Pause, then line by line')], ['F9', tr('Haltepunkt in dieser Zeile, geht auch mit einem Klick auf ihre Nummer', 'Breakpoint in this line, or click its number')], ['F1', tr('Hilfe zur Mission', 'Help with the mission')]]],
    [tr('Beim Schreiben', 'While writing'), [[`${ctrl}+Z`, tr('Rückgängig', 'Undo')], [mac ? `${shift}+⌘+Z` : `${ctrl}+Y`, tr('Doch wieder so', 'Redo')], ['Tab', tr('Einrücken oder Vorschlag annehmen', 'Indent or accept a suggestion')], [`${shift}+Tab`, tr('Weniger einrücken', 'Indent less')], [tr('Esc, dann Tab', 'Esc, then Tab'), tr('Ohne Maus aus dem Code heraus (mit einem Vorlese-Programm zweimal Esc)', 'Leave the code without a mouse (press Esc twice with a screen reader)')],
      [`${mac ? tr('Ctrl', 'Ctrl') : ctrl}+${space}`, tr('Vorschläge zeigen', 'Show suggestions')], [`${ctrl}+${tr('#', '/')}`, tr('Zeilen zur Notiz machen und zurück', 'Turn lines into notes and back')], [`${ctrl}+F`, tr('Suchen und ersetzen', 'Search and replace')], [`${ctrl}+S`, tr('Speichern, geschieht auch von selbst', 'Save, also happens by itself')]]],
    [tr('Fenster', 'Windows'), [['F11', tr('Vollbild', 'Full screen')], ['F2', tr('Fotomodus', 'Photo mode')], ['Esc', tr('Schließen, was gerade offen ist', 'Close whatever is open')]]],
    [tr('Maus und Finger', 'Mouse and fingers'), [[tr('Ziehen', 'Drag'), tr('Ansicht drehen', 'Turn the view')], [tr('Mausrad, zwei Finger', 'Wheel, two fingers'), tr('Näher heran an das, worauf du zeigst, oder weiter weg', 'Closer to what you point at, or further away')], [tr('Rechts ziehen, zwei Finger', 'Drag with right button, two fingers'), tr('Nah am Feld die Ansicht verschieben', 'Move the view when close to the field')], [tr('Doppelklick', 'Double-click'), tr('Ansicht zurücksetzen', 'Reset the view')],
      [tr('Auf ein Feld zeigen', 'Point at a tile'), tr('Temperatur, Frequenz und Ertrag sehen', 'See temperature, frequency and yield')],
      [tr('Auf ein Ding zeigen oder tippen', 'Point at a thing or tap it'), tr('Lesen, was da auf dem Meeresgrund steht', 'Read what is standing on the seabed')], [tr('Pfeiltasten im Bild', 'Arrow keys in the view'), tr('Von einem Ding zum nächsten schauen', 'Look from one thing to the next')], [tr('Schalttafel ziehen', 'Drag the upgrade board'), tr('Upgrades verschieben, das Mausrad holt sie heran', 'Move the upgrades, the wheel brings them closer')]]]];
  const box = $('#keys');
  box.querySelector('.keys-list').replaceChildren(...groups.flatMap(([title, rows]) => [el('h3', { textContent: title }), el('dl', {}, ...rows.map(([keys, what]) => el('div', {}, el('dt', {}, ...(keys.includes('+') ? keys.split('+') : keys.split(/, (dann|then) /)).map((key) => (/^(dann|then)$/.test(key) ? el('small', { textContent: key }) : el('kbd', { textContent: key })))), el('dd', { textContent: what }))))]));
  box.querySelector('.close').onclick = () => box.close();
  $('#menu').hidden = true;
  sound.open();
  box.showModal();
}

// ---------------------------------------------------------------- Feedback
let openFeedback;
function buildFeedback() {
  const box = $('#feedback'), text = box.querySelector('textarea'), kind = box.querySelector('select'), [extra, program] = box.querySelectorAll('input');
  const send = box.querySelector('.primary'), note = box.querySelector('.feedback-note'), details = box.querySelector('pre');
  const body = (preview) => ({ kind: kind.value, text: text.value, extra: extra.checked, script: program.checked ? current : null, preview,
    graphics: `${scene.governor.id}, ${$('#quality').value}, ${innerWidth}x${innerHeight}` });
  const refresh = guard(async () => { details.textContent = (await api('feedback', body(true))).details; details.hidden = !details.textContent; });
  const ready = () => { send.disabled = !text.value.trim(); note.textContent = ''; };
  text.oninput = ready;
  extra.onchange = program.onchange = refresh;
  box.querySelector('[data-cancel]').onclick = () => box.close();
  box.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    send.disabled = true;
    note.textContent = tr('Einen Moment …', 'One moment …');
    try {
      const result = await api('feedback', body(false));
      if (result.sent) {
        store.set('asked', 'sent');
        box.close();
        text.value = '';
        notify('Feedback', tr('Danke!', 'Thank you!'), tr('Deine Nachricht ist angekommen.', 'Your message has arrived.'));
        return;
      }
      await navigator.clipboard.writeText(result.text).catch(() => {});
      note.textContent = tr('Das Senden hat gerade nicht geklappt. Hast du Internet? Dein Text ist gespeichert und kopiert. Versuch es später noch einmal.', 'Sending didn’t work just now. Are you online? Your text has been saved and copied. Try again later.');
    } catch (error) { note.textContent = error.message; }
    send.disabled = !text.value.trim();
  };
  openFeedback = async (about) => {
    $('#menu').hidden = true;
    if (about) kind.value = about;
    program.checked = false;
    await guard(save)();   // angehängt wird, was gespeichert ist
    ready();
    box.showModal();
    text.focus();
    refresh();
  };
  $('#open-feedback').onclick = () => openFeedback();
}

// Einmal unterwegs und einmal am Ende der Geschichte fragt das Spiel nach Feedback. Wer schon geschrieben hat, wird nicht mehr gefragt
const ASK_FROM = 26;   // Mission, ab der man genug gesehen hat, um etwas zu sagen
let lastTouch = 0;
async function askFeedback(end = false) {
  store.set('asked', end ? 'end' : 'once');
  const yes = await dialog({ title: end ? tr('Danke, dass du bis hierher getaucht bist', 'Thank you for diving all this way') : tr('Darf ich dich kurz etwas fragen?', 'May I ask you something?'),
    text: end ? tr('Du hast eine ganze Station auf den Meeresgrund gebaut, Zeile für Zeile. Hinter diesem Spiel steckt keine Firma, sondern nur ich, und es bedeutet mir viel, dass du bis zum Schluss geblieben bist.\n\nMagst du mir erzählen, wie die Reise für dich war? Was bleibt dir in Erinnerung, und was hat dich geärgert? Ich lese jede Nachricht.',
      'You have built a whole station on the seabed, line by line. There is no company behind this game, just me, and it means a lot to me that you stayed until the end.\n\nWould you like to tell me how the journey was for you? What will you remember, and what annoyed you? I read every message.')
      : tr('Du bist schon ein ganzes Stück abgetaucht, und das freut mich sehr. Hinter diesem Spiel steckt keine Firma, sondern nur ich. Von hier oben sehe ich nicht, wie es dir da unten geht.\n\nMagst du mir kurz schreiben, was dir gefällt und wo du hängen geblieben bist? Ein Satz reicht. Ich lese jede Nachricht, und jede macht das Spiel ein bisschen besser.',
        'You have already dived quite a way down, and that makes me very happy. There is no company behind this game, just me. From up here I can’t see how you are doing down there.\n\nWould you like to write me a few words about what you enjoy and where you got stuck? One sentence is enough. I read every message, and each one makes the game a little better.'),
    ok: tr('Gern', 'Sure'), cancel: tr('Lieber nicht', 'I’d rather not') });
  if (yes) openFeedback('other');
}
/** Wartet auf einen ruhigen Moment: nichts ist offen, und niemand tippt oder klickt gerade. */
function askSoon(end = false) {
  const asked = store.get('asked', '');
  if (game.developer || asked === 'sent' || asked === 'end' || (asked && !end) || askSoon.waiting) return;
  askSoon.waiting = setInterval(() => {
    const busy = view !== 'play' || tour.active || document.hidden || document.querySelector('dialog[open]') || !$('#toast').hidden || state.training || messages.list.length
      || ['#upgrades', '#handbook', '#menu', '#coach'].some((id) => !$(id).hidden) || performance.now() - lastTouch < 6000;
    if (busy) return;
    clearInterval(askSoon.waiting);
    askSoon.waiting = null;
    askFeedback(end);
  }, 1000);
}

/** Nach einem Absturz: Bericht zeigen und fragen. Ohne ein Ja wird nichts gesendet. */
function askCrash() {
  const box = $('#crashed'), note = box.querySelector('.feedback-note'), buttons = box.querySelectorAll('button');
  const answer = async (send) => {
    for (const b of buttons) b.disabled = true;
    if (send) note.textContent = tr('Einen Moment …', 'One moment …');
    try {
      const { sent } = await api('crash_report', { send, text: box.querySelector('textarea').value });
      if (send && !sent) note.textContent = tr('Das Senden hat gerade nicht geklappt. Hast du Internet? Beim nächsten Start fragt das Spiel noch einmal.', 'Sending didn’t work just now. Are you online? The game will ask again the next time it starts.');
      else box.close();
      if (sent) notify(tr('Bericht', 'Report'), tr('Danke!', 'Thank you!'), tr('Damit lässt sich der Fehler finden.', 'This helps to track the problem down.'));
    } catch (error) { note.textContent = error.message; }
    for (const b of buttons) b.disabled = false;
  };
  box.querySelector('pre').textContent = game.crashed;
  box.querySelector('[data-no]').onclick = () => answer(false);
  box.querySelector('form').onsubmit = (e) => { e.preventDefault(); answer(true); };
  box.showModal();
  box.querySelector('pre').scrollTop = 0;
}

/** Fehler in der Oberfläche merkt sich das Spiel für den nächsten Start, siehe game/crash.py. */
function watchErrors() {
  let left = 3;
  const tell = (error, place = '') => {
    const text = `${error?.name ?? 'Error'}: ${error?.message ?? error}\n${error?.stack ?? place}`;
    // Beim Schließen brechen Anfragen ab, und der ResizeObserver meldet nur, dass er ein Bild später dran ist
    if (left <= 0 || /fetch|NetworkError|Load failed|AbortError|ResizeObserver/.test(text)) return;
    left -= 1;
    api('page_error', { text }).catch(() => {});
  };
  watchErrors.tell = tell;
  addEventListener('error', (e) => tell(e.error ?? e.message, `${e.filename}:${e.lineno}`));
  addEventListener('unhandledrejection', (e) => tell(e.reason));
}

async function start() {
  game = await api('init');
  setLanguage(game.lang);
  farmOutput.dataset.empty = labOutput.dataset.empty = tr('Hier erscheint, was du mit print() ausgibst.', 'Whatever you print() shows up here.');
  await new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });   // Ladeanzeige erst zeichnen
  scene = new Scene($('#world'), game.times);
  if (store.get('quality', 'auto') === 'beyond' && !game.scenery.ready) store.set('quality', 'ultra');   // das Bildpaket ist nicht mehr da oder veraltet
  const quality = store.get('quality', 'auto');
  $('#quality').value = quality;
  scene.setQuality(quality, store.get('quality-auto', undefined));
  scene.onQuality = showQuality;
  showQuality(scene.governor);
  scene.warm().then(() => {
    if (!state || view !== 'menu') return;
    drawStart();
    if (document.activeElement === document.body) $('#play').focus();
    if (dive.soon) dive();
  });
  // Setzt Windows die Grafikkarte zurück, weil sie zu lange gebraucht hat: mit deutlich weniger Grafik neu laden
  $('#world').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (scene.governor.auto) store.set('quality-auto', scene.governor.fallback);
    clearTimeout(saveTimer);
    Promise.race([save().catch(() => {}), new Promise((done) => { setTimeout(done, 1500); })]).then(() => { if (view === 'play') reload(); else location.reload(); });
  });
  Object.assign(scripts, game.scripts);
  Object.assign(disk, game.scripts);
  editor = new Editor($('#editor'), game.api, () => {
    typed = performance.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(guard(save), 400);
  }, (upgrade) => (state?.levels[upgrade] ? null : game.upgrades.find((u) => u.key === upgrade)?.title), checkPaste);
  editor.stopsOf = (name) => game.desk.stops[name] ?? [];
  editor.onNumber = toggleStop;
  editor.onStops = (lines) => {
    if (!current || String(lines) === String(game.desk.stops[current] ?? [])) return;
    game.desk.stops[current] = lines;
    keepDesk.waiting = true;
    if (!saveTimer) guard(save)();   // beim Tippen geschieht das gleich zusammen mit dem Code
  };
  buildResources();
  buildPower();
  buildTree();
  steerBoard();
  buildSplit();
  buildFeedback();
  buildHandbook();
  stopwatch = new Played((seconds) => api('played', { seconds }), () => view !== 'menu');
  stopwatch.start();
  board = new Progress($('#progress'), game.items, () => state.known);
  coach = new Coach($('.coach-body'), tasks(), { paint, showBook, tour: () => startTour(true), brief: () => game.experienced, trouble: game.trouble,
    ask: async () => { await save(); return api('help', { name: current }); },
    showLine: (file, line) => { openScript(file); editor.show(line); },
    buy: () => sheet('#upgrades', true),
    go: guard(async () => { await $('#mission-file').onclick(); await coach.refresh(); }), place: () => $('#mission-file').textContent,
    seen: guard((key) => api('peeked', { key })),
    copy: guard(async (text) => { remember(text); await navigator.clipboard.writeText(text); return true; }) });
  scene.patient = () => tour.active;
  sights = new Sights(scene, { card: $('#sight'), pin: $('#sight-pin'), texts: game.sights, allowed: () => view === 'play' && !tour.active && !document.querySelector('dialog[open]'), top: () => $('#resources').getBoundingClientRect().bottom });
  tour = new Tour({ area: () => scene.free, started: () => program().start, expert: () => { skipAhead.offer = true; return setExperienced(true); },
    done: (single) => {
      if (single) { editor.focus(); return; }
      editor.toEnd();
      missionSince = performance.now();
      if (skipAhead.offer && stationsAhead().length && !document.querySelector('dialog[open]')) skipAhead();
      skipAhead.offer = false;
    } });
  riddles = new Riddles($('#riddles'), { paint, open: openRiddles, solved: () => state.riddles,
    check: async (key, answer) => { const result = await api('riddle', { key, answer }); if (result.right) sound.right(); return result; },
    gain: (reward) => reward.map(([item, amount]) => `+${amountOf(item, amount)}`).join(', '),
    coming: () => coming(game.riddles, openRiddles()), offered: () => Boolean(offers().riddle), aside: () => putAside('riddle', openRiddles()) });
  news = new ConceptWindow($('#concept'), paint, (tried) => {
    if (view !== 'play') return;
    if (tried && state.practice && current !== state.practice) openPractice();
    else if (isPractice(current) && current !== state.practice) toFarm();
    else editor.focus();
  });
  for (const id of ['#mission-news', '#mission-riddle', '#mission-project']) $(id).dataset.new = tr('Neu', 'New');
  $('#open-head').onclick = skipAhead;
  $('#open-back').onclick = $('#earlier button').onclick = goEarlier;
  $('#earlier .close').onclick = () => { seen.add(`stay:${state.jump.to}`); $('#earlier').hidden = true; };
  $('#open-tools').onclick = openTools;
  $('#experienced').checked = game.experienced;
  $('#experienced').onchange = (e) => setExperienced(e.target.checked);
  $('#explain').checked = game.explain;
  ending = new Ending($('#ending'), { save: download, name: { get: () => store.get('name', ''), set: (name) => store.set('name', name) } });
  $('#tips').checked = game.tips;
  $('#tips').onchange = (e) => setTips(e.target.checked);
  $('#story').checked = game.story;
  $('#story').onchange = guard(async (e) => { const on = e.target.checked; await api('set_story', { on }); game.story = on; });
  $('#explain').onchange = (e) => setExplain(e.target.checked);
  const last = store.get('script', 'main.py');
  openScript(last in scripts ? last : Object.keys(scripts)[0]);
  if (store.get('panel')) setPanel(Number(store.get('panel')));
  if (game.notice) dialog({ title: tr('Spielstand', 'Save file'), text: game.notice, cancel: null });

  let entered = false;
  const events = new EventSource(`/events?token=${encodeURIComponent(token)}`);
  events.onmessage = (e) => { 
    $('#lost')?.remove();
    receive(JSON.parse(e.data));
    if (entered) return;
    entered = true;
    if (isPractice(current) && current !== state.practice) openScript(farmFile() ?? current);
    // Nach einem Sprachwechsel oder bei laufendem Programm direkt weiter
    let resume = state.running;
    try { resume ||= sessionStorage.getItem('resume') === '1'; sessionStorage.removeItem('resume'); } catch { /* dann eben ins Menü */ }
    if (resume) dive(); else show('menu');
    sound.start();   // Wo der Browser noch einen Klick verlangt, geht der Ton danach an
  };
  events.onerror = () => {
    if (!$('#lost')) document.body.append(el('div', { id: 'lost', textContent: tr('Die Verbindung zum Spiel ist weg. Schließ das Fenster und starte While Submerged neu.', 'The connection to the game is gone. Close this window and start While Submerged again.') }));
  };

  let before = performance.now(), slow = 0, hidden = '';
  /** Verdeckt dieses Fenster das ganze Meer? Der Stahlrahmen deckt am Rand noch ein Stück ab. */
  const covers = (sheet) => {
    if (sheet.hidden || sheet.getAnimations().length) return false;
    const a = sheet.getBoundingClientRect(), b = scene.canvas.getBoundingClientRect(), rim = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap')) || 0;
    return a.left <= b.left + rim + 1 && a.top <= b.top + rim + 1 && a.right >= b.right - rim - 1 && a.bottom >= b.bottom - rim - 1;
  };
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = (now - before) / 1000;
    before = now;
    if (state && (slow += dt) > 0.15) {
      slow = 0;
      layout();
      drawStores();
      drawSea();
      drawMission();
      fitMission();
      drawConsole();
      drawTree();
      hidden = ['#upgrades', '#handbook'].find((id) => covers($(id)));
      placeCounters();
      fitControls();
      // Die Zeit steht, also kommt gerade nichts dazu: Die Zahl bleibt, sieht aber aus wie eine alte. Zwischen zwei kurzen Programmen flackert nichts
      const now = state.training?.field ? state.lab : state, busy = now.running && now.paused === null;
      if (busy) drawResources.busy = performance.now();
      const still = !busy && performance.now() - (drawResources.busy ?? -1e9) > 900;
      $('#resources').classList.toggle('halted', still);
      const last = still ? now.running ? tr('angehalten', 'paused') : tr('Stand vom letzten Lauf', 'value from the last run') : '';
      for (const [key, r] of Object.entries(resources)) {
        const rate = state.rates[key];
        put(r.last, 'textContent', last && rate ? ` · ${number(rate)}/min, ${last}` : '');
        put(r.told, 'textContent', last && rate ? `, ${last}` : '');
        put(r.rate, 'textContent', `${number(rate)}/min`);
        put(r.flow, 'textContent', `, ${r.rate.textContent}`);
        if (r.box.matches(':hover, .named')) placeLabel(r.box);
        const spoken = `${amountOf(key, Math.floor(state.items[key]))}, `;
        put(r.spoken, 'textContent', spoken);
        r.box.classList.toggle('empty', !state.items[key] && !state.rates[key]);
        for (const part of [r.box, r.coin]) put(part, 'hidden', !state.known.includes(key));   // Kapitel 2 erst zeigen, wenn es so weit ist
      }
    }
    scene.hide(view === 'ending' ? 0 : hidden && !$(hidden).hidden ? 2 : document.querySelector('dialog[open]') ? 1 : 0);
    scene.frame(dt, now / 1000);
    if (!state) return;
    let moving = 0;
    const active = state.training?.field ? state.lab : state;
    drawClock(active.running);
    drawPower(state.running);
    if (active.running && active.paused === null) for (const d of scene.drones.values()) moving += d.tilt > 0.3 ? 1 : 0;
    sound.moving(moving);
    drawControls();
    drawPace();
    drawOutdated();
    drawResources(dt);
    drawFloaters(dt);
    drawTip();
    sights.frame(now);
    sound.hush(scene.wonders.name && scene.wonders.t < 0.93 ? scene.wonders.name : null);
  };
  requestAnimationFrame(frame);

  $('#run').onclick = run;
  $('#outdated button').onclick = restartProgram;
  $('#outdated .close').onclick = () => { drawOutdated.closed = $('#outdated').dataset.key; };
  $('#step').onclick = step;
  $('#stop').onclick = stop;
  $('#pace').onclick = nextPace;
  $('#open-upgrades').onclick = () => sheet('#upgrades');
  $('#mission-buy').onclick = () => sheet('#upgrades', true);
  $('#mission-wanted').onclick = () => { sheet('#upgrades', true); pickPart(state.wanted?.[0]?.[0]); };
  $('#open-coach').onclick = () => toggleHelp();
  $('#mission-news').onclick = () => openNews();
  $('#mission-end').onclick = endPractice;
  $('#mission-fold').onclick = () => fold(!$('#mission').classList.contains('folded'));
  $('#mission h2').onclick = () => { if ($('#mission').classList.contains('folded')) fold(false); };
  $('#mission-all').onclick = showMissions;
  $('#missions .close').onclick = () => $('#missions').close();
  $('#projects .close').onclick = () => $('#projects').close();
  $('#takeaway .close').onclick = () => $('#takeaway').close();
  $('#refresh [data-yes]').onclick = () => { $('#missions').close(); openPractice(state.refresh); };
  $('#refresh [data-no]').onclick = guard(() => api('skip_refresh'));
  $('#ask').onsubmit = answer;
  $('#show-tour').onclick = () => { $('#menu').hidden = true; startTour(true); };
  $('#open-handbook').onclick = () => sheet('#handbook');
  for (const id of ['#upgrades', '#handbook', '#coach']) $(`${id} .close`).onclick = () => sheet(id, false);
  $('#close-menu').onclick = () => { $('#menu').hidden = true; if (view === 'menu') $('#start-settings').focus(); };
  $('#open-menu').onclick = $('#start-settings').onclick = () => {
    // Im Spiel steht der Fortschritt oben, im Hauptmenü kommen zuerst die Einstellungen
    if (view === 'menu') $('#version').before($('#menu-progress')); else $('#menu header').after($('#menu-progress'));
    $('#menu').hidden = !$('#menu').hidden;
    $('#menu').scrollTop = 0;
  };
  for (const name of ['music', 'effects']) {
    const slider = $(`#${name}`);
    slider.value = sound.volume[name];
    const fill = () => slider.style.setProperty('--p', `${slider.value}%`);   // so weit ist die Rille gefüllt
    fill();
    slider.oninput = () => { fill(); sound.setVolume(name, Number(slider.value)); store.set(name, slider.value); if (name === 'effects') sound.gain('nodule'); };
  }
  $('#play').onclick = dive;
  $('#start-photo').onclick = $('#photo').onclick = () => show('photo');
  $('#to-start').onclick = () => show('menu');
  $('#photo-save').onclick = savePhoto; $('#photo-long').onclick = guard(exposePhoto);
  $('#photo-help').onclick = () => photoKeys(!$('#photo-keys').classList.contains('open'));
  $('#photo-close').onclick = () => show(show.back);
  scene.onBuild = () => sound.build();
  // Licht auf dem Stahl: wandert in kleinen Schritten. Als Animation in jedem Bild halbierte es ohne Grafikkarte die Geschwindigkeit
  const light = $('#water-light');
  const walls = [light, $('#seep')];
  let drift = 0, seen = '';
  setInterval(() => {
    light.classList.toggle('dull', scene.level === 'low');
    if (document.hidden || scene.mode !== 'play') return;
    const { color, bright, ember } = scene.seep(), now = [`rgb(${color.map((v) => Math.round(v * 51) * 5).join(' ')})`, bright.toFixed(2), ember.toFixed(2)];   // in Stufen, damit nur dann etwas neu gemalt wird, wenn man es sieht
    if (seen !== (seen = now.join())) for (const wall of walls) ['--sea', '--bright', '--ember'].forEach((key, i) => wall.style.setProperty(key, now[i]));
    if (scene.reduced || scene.level === 'low') return;
    drift = (drift + 0.7) % 260;
    light.style.setProperty('--drift', `${drift.toFixed(1)}px`);
  }, 100);
  scene.wonders.onstart = (name) => sound.wonder(name);
  for (const [key, r] of Object.entries(resources)) scene.tints[key] = r.color;
  $('#sea').onclick = () => showBook(game.handbook.length - 1);
  $('#to-field').onclick = () => { scene.lookHome(); $('#world').focus({ preventScroll: true }); };
  $('#clock').onclick = () => showBook(0, tr('Zeit', 'Time'));
  document.addEventListener('click', (e) => { if (e.target.closest('button')) sound.click(); });
  for (const name of ['type', 'code']) {
    const choice = $(`#${name}`), apply = () => {
      document.documentElement.style.setProperty(`--${name}`, choice.value);
      editor.view.requestMeasure();
      if (!$('#upgrades').hidden) drawLinks();
      refit();
    };
    choice.value = store.get(name, '1');
    if (!choice.value) choice.value = '1';
    choice.onchange = () => { store.set(name, choice.value); apply(); };
    apply();
  }
  const font = $('#font');
  const dress = () => { document.documentElement.dataset.font = font.value; if (!$('#upgrades').hidden) drawLinks(); refit(); };
  font.value = store.get('font', 'normal');
  if (!font.value) font.value = 'normal';
  font.onchange = () => { store.set('font', font.value); dress(); };
  dress();
  const read = $('#read');
  voice = new Voice((on) => sound.quiet(on));
  news.onpage = ending.onpage = () => voice.stop();
  const who = $('#voice'), pace = $('#read-pace'), sample = $('#sample');
  const aloud = voice.changed = () => {
    voice.set(read.checked);
    $('#read-note').hidden = !read.checked || Boolean(voice.voice);
    $('#read-more').hidden = !read.checked || !voice.voice;
    const all = voice.choices, lands = new Set(all.map((v) => v.lang)).size > 1;   // „Hazel (GB)“ nur, wenn es auch andere gibt
    who.replaceChildren(...all.map((v, i) => new Option(nameOf(v) + (lands ? ` (${v.lang.split(/[-_]/)[1] ?? v.lang})` : '') + (i || all.length === 1 ? '' : tr(', empfohlen', ', recommended')), v.name)));
    who.value = voice.voice?.name ?? '';
    who.closest('label').hidden = all.length < 2;   // eine einzige kann man nicht wählen
    $('#read-note').textContent = tr('Auf diesem Computer fehlt noch eine deutsche Stimme. In den Windows-Einstellungen fügst du sie unter „Sprachausgabe“ hinzu.', 'This computer does not have an English voice yet. You can add one in the Windows settings under “Speech”.');
  };
  read.checked = store.get('read', '0') === '1';
  read.onchange = () => { store.set('read', read.checked ? '1' : '0'); aloud(); };
  const listen = () => voice.sample(sample, [tr('Hallo, hier ist deine Zentrale.', 'Hello, this is your control room.'), tr('So klingt es, wenn ich dir eine Aufgabe vorlese. Auch Befehle wie can_collect() und Item.ORE spreche ich richtig aus.', 'This is how it sounds when I read a task to you. I can also say commands like can_collect() and Item.ORE.')]);
  sample.dataset.idle = tr('Stimme anhören', 'Listen to the voice');
  voice.buttons.push(sample);
  sample.onclick = () => (voice.button === sample ? voice.stop() : listen());
  voice.wish = store.get('voice', '');
  who.onchange = () => { store.set('voice', voice.wish = who.value === voice.choices[0]?.name ? '' : who.value); listen(); };   // „empfohlen“ bleibt offen für noch bessere
  pace.value = store.get('pace', '1');
  if (!pace.value) pace.value = '1';
  pace.onchange = () => { store.set('pace', pace.value); voice.pace = Number(pace.value); listen(); };
  voice.pace = Number(pace.value);
  $('#more-voices').onclick = guard(betterVoice);
  aloud();
  const still = $('#still'), limit = $('#limit'), system = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const calm = () => { scene.reduced = still.checked; document.documentElement.classList.toggle('still', still.checked); };
  still.checked = store.get('still', system ? '1' : '0') === '1';
  still.onchange = () => { store.set('still', still.checked ? '1' : '0'); calm(); };
  calm();
  limit.value = store.get('limit', '0');
  if (!limit.value) limit.value = '0';
  limit.onchange = () => { store.set('limit', limit.value); scene.limit = Number(limit.value); };
  scene.limit = Number(limit.value);
  $('#open-keys').onclick = showKeys;
  $('#open-topics').onclick = () => { $('#menu').hidden = true; showTopics(); };
  $('#open-riddles').onclick = () => { $('#menu').hidden = true; openRiddleWindow(); };
  $('#open-projects').onclick = $('#mission-project').onclick = openProjectList;
  const looks = new LookWindow($('#look'), { look: droneLook, earned: () => state.earned.length, portrait: (canvas) => scene.portrait(canvas),
    choose: (look) => { game.desk.look = look; dressDrone(); guard(() => api('desk', { look }))(); } });
  freePlay = new FreePlay($('#free'), { state: () => state, resources, number, upgrades: () => sheet('#upgrades', true),
    swap: guard(() => api('free_swap')), aim: guard((kind, item, amount) => api('free_goal', { kind, item, amount })) });
  $('#open-free').onclick = $('#mission-free').onclick = () => { $('#menu').hidden = true; freePlay.open(); };
  $('#open-look').onclick = () => { $('#menu').hidden = true; looks.open(); };
  $('#open-takeaway').onclick = guard(openTakeaway);
  $('#open-progress').onclick = () => { $('#menu').hidden = true; showProgress(); };
  $('#slow button').onclick = () => { autoStep.on = !autoStep.on; autoStep.since = 0; };
  $('#quality').onchange = guard((e) => pickQuality(e.target.value));
  const fullscreen = guard(async () => {
    if (game.window) await api('fullscreen');
    else if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  });
  $('#fullscreen').onclick = fullscreen;
  $('#open-scripts').onclick = guard(() => api('open_scripts'));
  $('#start-new').onclick = guard(newGame);
  $('#start-load').onclick = guard(() => showRuns(false));
  $('#move-game').onclick = guard(() => { $('#menu').hidden = true; return showRuns(false); });
  $('#new-game').onclick = guard(() => { $('#menu').hidden = true; return showRuns(true); });
  $('#runs [data-cancel]').onclick = () => $('#runs').close();
  $('#version').textContent = `Version ${game.version} · © 2026 lLemmyl`;
  watchVersion();
  if (game.developer) buildDeveloper();
  if (game.crashed) askCrash();
  if (game.news?.length) { if (game.crashed) $('#crashed').addEventListener('close', () => showNews(game.news), { once: true }); else showNews(game.news); }
  else if (game.updated) { api('seen_news'); notify('Update', tr(`Jetzt Version ${game.version}`, `Now version ${game.version}`), tr('Dein Fortschritt ist noch da.', 'Your progress is still here.')); }
  const updates = $('#auto-update input');
  $('#auto-update').hidden = game.updates === null;
  updates.checked = game.updates;
  updates.onchange = guard(() => api('set_updates', { on: updates.checked }));
  $('#language').value = game.language;
  $('#language').onchange = guard(async (e) => {
    await save();
    await api('set_language', { language: e.target.value });
    restart();
  });
  addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu, #open-menu, #start-settings, #dialog, #supply')) $('#menu').hidden = true; });
  addEventListener('resize', () => { if (!$('#upgrades').hidden) { drawLinks(); if (own) lookAt(aim); else homeBoard(); } });
  addEventListener('focus', guard(syncScripts));
  // Vor dem Schließen des Fensters soll kein gerade getippter Buchstabe verloren gehen
  const flush = () => { if (saveTimer) guard(save)(); };
  addEventListener('blur', flush);
  document.documentElement.addEventListener('mouseleave', flush);
  addEventListener('keydown', (e) => { if (e.key === 'Alt') flush(); }, true);
  for (const kind of ['keydown', 'pointerdown']) addEventListener(kind, () => { lastTouch = performance.now(); }, true);
  // Nach einem Absturz des Grafiktreibers neu aufbauen, das Programm läuft dabei weiter
  $('#world').addEventListener('webglcontextlost', (e) => e.preventDefault());
  $('#world').addEventListener('webglcontextrestored', reload);
  const grip = $('#grip');
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    grip.setPointerCapture(e.pointerId);
    grip.onpointermove = (m) => setPanel(innerWidth - m.clientX);
    grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = null; };
  });
  grip.ondblclick = () => { document.documentElement.style.removeProperty('--panel'); store.set('panel', ''); };
  grip.onkeydown = (e) => {
    const by = { ArrowLeft: 24, ArrowRight: -24 }[e.key];
    if (by) { e.preventDefault(); setPanel($('#panel').offsetWidth + by); }
  };
  addEventListener('keydown', (e) => {
    const key = `${e.ctrlKey || e.metaKey ? 'Strg+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.key}`;
    if (e.key === 'F11') { e.preventDefault(); if (!e.repeat) fullscreen(); return; }
    // Strg+A meint den Code, nicht die Beschriftungen des ganzen Spiels
    if (key === 'Strg+a' && !e.target.closest('input, textarea, [contenteditable=true]')) { e.preventDefault(); if (view === 'play' && !tour.active && !document.querySelector('dialog[open]') && !helpOpen()) editor.selectAll(); return; }
    if (document.querySelector('dialog[open]')) {   // Erst die Frage beantworten
      if (/^F\d/.test(e.key)) e.preventDefault();
      return;
    }
    if (view !== 'play') {   // Im Menü und im Fotomodus sind die Spieltasten aus
      if (/^F(1|5|10)$/.test(e.key)) e.preventDefault();
      if (view === 'ending') { if (e.key === 'Escape' || (e.key === 'Enter' && e.target !== $('#skip'))) { e.preventDefault(); $('#skip').click(); } }
      else if (view === 'photo' && (e.key === 'Escape' || e.key === 'F2')) { e.preventDefault(); show(show.back); }
      else if (e.key === 'Escape') $('#menu').hidden = true;
      return;
    }
    if (tour.active) {   // Während der Einführung wirkt nur, was sie gerade zeigt
      if (e.key === 'Escape') tour.end(false);
      else if (e.key === 'F5' && tour.running) { if (!e.repeat) run(); } else if (!/^F\d/.test(e.key)) return;
      e.preventDefault();
      return;
    }
    const action = { F1: () => toggleHelp(), F2: () => show('photo'), F5: run, 'Shift+F5': stop, F9: () => toggleStop(), F10: step, 'Strg+s': guard(save) }[key];
    if (action) { e.preventDefault(); if (!e.repeat || key === 'F10') action(); }
    else if (key === 'Strg+f' && !$('#handbook').hidden && !e.target.closest('#editor')) { e.preventDefault(); $('#handbook-search').select(); }
    else if (key === 'Escape' && $('#resources').classList.contains('open') && !['#upgrades', '#handbook', '#coach'].some((id) => !$(id).hidden)) openCounters(false);
    else if (key === 'Escape' && !(e.target.id === 'handbook-search' && e.target.value)) { sheet('#upgrades', false); }
  }, true);
}

watchErrors();
start().catch((e) => {
  const graphics = /WebGL/.test(e.message);
  if (/fetch|NetworkError|Load failed|import/.test(e.message)) { window.boot.again(); return; }   // eine Datei fehlt noch
  watchErrors.tell(e);
  document.body.append(el('div', { id: 'lost', textContent: graphics ? tr('Dein Rechner kann die 3D-Grafik gerade nicht anzeigen. Meist hilft es, das System und den Treiber der Grafikkarte zu aktualisieren und neu zu starten.', 'Your computer can’t show the 3D graphics right now. Updating your system and the graphics driver and restarting usually helps.') : tr(`While Submerged konnte nicht starten: ${e.message}`, `While Submerged could not start: ${e.message}`) }));
  console.error(e);
});
