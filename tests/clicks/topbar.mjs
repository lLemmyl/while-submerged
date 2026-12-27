// Klicktest: Die Reihe oben im Pult (Skripte, +, Upgrades, Handbuch, Menü) bleibt in jeder Größe ordentlich.
// node tests/clicks/topbar.mjs de|en
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de';
const { say, bad, ev, api, click, command, shot, reloaded, close } = await open({ name: `topbar_${lang}`, lang, mission: 'every_row', speed: '1', size: '1400x850', minutes: 14 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const calm = async () => { for (let quiet = 0; quiet < 6; quiet++) { await sleep(250); if (await ev(`(() => { const all = [...document.querySelectorAll('dialog[open]')]; for (const d of all) d.close(); for (const s of ['#coach', '#upgrades']) { const n = document.querySelector(s); if (!n.hidden) n.querySelector('.close').click(); } return all.length; })()`)) quiet = -1; } };
const NAMES = ['algen', 'ernte_hilfe', 'muscheln', 'wege', 'drohnen_flotte', 'sonar', 'perlen', 'krake', 'tiefsee_plan'];

/** Alles, was an der Reihe falsch sein kann. */
const look = () => ev(`(() => {
  const $ = (s) => document.querySelector(s), box = (n) => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const wrong = [], row = $('.top'), panel = box($('#panel')), files = box($('#files')), tab = $('#files [aria-selected=true]'), mine = box(tab), cross = $('#files .delete'), below = row.classList.contains('below');
  const fixed = [...document.querySelectorAll('#file-tools button, .views button')], all = fixed.map(box);
  if (mine.l < files.l - 1 || mine.r > files.r + 1) wrong.push('offenes Skript abgeschnitten ' + JSON.stringify([mine, files]));
  if (cross && box(cross).r > files.r + 1) wrong.push('× abgeschnitten');
  if (!$('#new-script')?.checkVisibility()) wrong.push('+ fehlt');
  all.forEach((r, i) => {
    if (r.l < panel.l || r.r > innerWidth + 1) wrong.push(fixed[i].id + ' ragt heraus');
    if (r.w < 36 || r.h < 36) wrong.push(fixed[i].id + ' zu klein ' + r.w + 'x' + r.h);
    if (!below && Math.abs((r.t + r.b) / 2 - (mine.t + mine.b) / 2) > 4) wrong.push(fixed[i].id + ' nicht in der Reihe');
    if (all.some((q, k) => k > i && r.l < q.r - 1 && q.l < r.r - 1 && r.t < q.b - 1 && q.t < r.b - 1) || r.l < files.r - 4 && r.r > files.l && r.t < files.b - 4 && r.b > files.t + 4) wrong.push(fixed[i].id + ' liegt über etwas');
    const said = fixed[i].ariaLabel || fixed[i].textContent.trim();
    if (!said) wrong.push(fixed[i].id + ' ohne Namen');
    if (!fixed[i].innerText.trim().replace('+', '') && !fixed[i].title && fixed[i].id !== 'open-menu') wrong.push(fixed[i].id + ' sagt beim Zeigen nichts');
  });
  if (row.classList.contains('signs') && !below) for (const s of ['#open-upgrades', '#open-handbook']) if (!$(s + ' svg').checkVisibility() || $(s + ' span').getBoundingClientRect().width > 2) wrong.push(s + ' ist kein Zeichen');
  if (below) { const v = [...document.querySelectorAll('.views button')].map(box); if (v[0].l - files.l > 8 || panel.r - v.at(-1).r > 40) wrong.push('Lücke in der zweiten Reihe'); if (v[0].t < files.b - 4) wrong.push('Reihenfolge'); }
  const some = $('#files').scrollWidth > $('#files').clientWidth + 2;
  if (some && !row.classList.contains('signs')) wrong.push('rollt, bevor die Knöpfe Zeichen sind');
  if (some !== ($('#files').matches('.more-left, .more-right'))) wrong.push('kein Auslaufen am Rand');
  return { wrong, shape: row.className.replace('top', '').trim() || 'ganz', some };
})()`);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await calm();
await ev(`document.head.append(Object.assign(document.createElement('style'), { textContent: '#dev, #toast { display: none !important }' }))`);
const seen = {}, SIZES = [[1400, 850], [960, 600], [768, 480], [700, 560], [640, 400]];
let had = 1;
for (const many of [1, 4, 10]) {
  if (many > 1) {
    for (; had < many; had++) await api('create_script', { name: NAMES[had - 1] });
    await reloaded(() => ev(`(sessionStorage.setItem('resume', '1'), location.reload())`));
    await calm();
    await ev(`document.head.append(Object.assign(document.createElement('style'), { textContent: '#dev, #toast { display: none !important }' }))`);
  }
  for (const [width, height] of SIZES) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    for (const wide of ['', 'schmal', 'breit']) {
      if (wide && width < 900) continue;
      const wrong = [];
      for (const type of ['1', '1.3']) for (const which of many === 1 ? [0] : [0, many - 1, many >> 1]) {
        await ev(`(() => { const root = document.documentElement.style; ${wide ? `root.setProperty('--panel', '${wide === 'schmal' ? 400 : width - 420}px')` : `root.removeProperty('--panel')`}; root.setProperty('--type', '${type}'); dispatchEvent(new Event('resize')); })()`);
        await ev(`[...document.querySelectorAll('#files [role=tab]')][${which}].click()`);
        await sleep(120);
        const now = await look();
        seen[now.shape] = (seen[now.shape] ?? 0) + 1;
        for (const w of now.wrong) wrong.push(`${type}/${which}/${now.shape}: ${w}`);
        if (which || many === 1) await shot(`${many}_${width}${wide && '_' + wide}_${type}_${which}`);
      }
      T(`${many} Skripte, ${width}x${height} ${wide}`, !wrong.length, wrong);
    }
  }
}
T('Alle Formen kamen vor', ['ganz', 'plain', 'signs'].every((s) => seen[s]), seen);
say(JSON.stringify(seen));

// --- Mit dem Mausrad rollen
await ev(`document.querySelector('#files [role=tab]').click()`);
const before = await ev(`document.querySelector('#files').scrollLeft`), at = await ev(`(() => { const r = document.querySelector('#files').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
await command('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at[0], y: at[1], deltaX: 0, deltaY: 120 });
T('Das Mausrad rollt die Skripte', await until(() => ev(`document.querySelector('#files').scrollLeft > ${before} + 40`), 3000));
close();
