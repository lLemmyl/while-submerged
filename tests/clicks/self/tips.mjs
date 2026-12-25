// Die vier kleinen Hinweise, jeder nur beim ersten Mal
import { begin, sleep, until } from './kit.mjs';
const t = await begin('tips', { calm: false });
const { P, vis, text, press, click, ev, command, reloaded, api, close, say } = t, E = 'Start › Die Einführung › ';
const light = () => ev(`(() => { const a = document.querySelector('#tour-light').getBoundingClientRect(); return [a.x + a.width / 2, a.y + a.height / 2]; })()`);
/** Der Lichtkegel liegt auf diesem Knopf */
const on = (s) => until(async () => { const [x, y] = await light(), [a, b, w, h] = await t.rect(s); return x > a && x < a + w && y > b && y < b + h; }, 5000);
await ev(`localStorage.setItem('tour','1');localStorage.setItem('quality','low');localStorage.setItem('tips','help,step,book')`);
await reloaded(() => command('Page.reload')); await click('#play'); await sleep(800); await t.watchToasts(); await t.explained();
const single = async (name, trigger, title, where, again) => {
  await trigger();
  const came = await until(() => vis('#tour'), 9000), head = await text('#tour h2'), points = came && (await on(where));
  if (came) await press('#tour button', 'Verstanden');
  await (again ?? trigger)();
  await sleep(4500);
  const twice = await vis('#tour');
  P(E + name, came && head === title && points && !twice, `„${head}“ zeigt auf ${where}: ${points}, noch einmal: ${twice}`);
  if (twice) await press('#tour button', 'Verstanden');
};
await single('Hinweis „Ein Fehler? Klick hier“', () => t.run('collct()'), 'Ein Fehler? Klick hier', '#open-coach');
await api('developer', { on: true });
await reloaded(() => command('Page.reload')); await sleep(400); if (await vis('#start')) await click('#play'); await sleep(900); await t.calm();
const explain = (key) => async () => { await t.jump(key); await until(() => ev(`document.querySelector('#concept').open`), 9000); for (let i = 0; i < 9 && (await vis('#concept')); i++) { await click('#concept .primary'); await sleep(450); } };
await single('Hinweis „Zeile für Zeile zusehen“', explain('repeat'), 'Zeile für Zeile zusehen', '#step');
await single('Hinweis „Zum Nachlesen“', explain('first_move'), 'Zum Nachlesen', '#open-handbook');
// Beim ersten Kauf, mitten im Spiel
await t.jump('buoy'); await t.explained();
await t.dev('stock', 5000000); await sleep(500);
await ev(`localStorage.removeItem('pace')`);
await single('Hinweis „Zeitraffer freigeschaltet!“', async () => { await click('#open-upgrades'); await sleep(500); await ev(`[...document.querySelectorAll('.node')].find(n => n.innerText.includes('Zeitraffer')).querySelector('button').click()`); await sleep(900); await click('#upgrades .close'); }, 'Zeitraffer freigeschaltet!', '#pace', async () => {});
await close();
