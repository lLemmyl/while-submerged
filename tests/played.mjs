// Zählt web/js/played.js nur die Zeit, in der wirklich gespielt wird? Start: node tests/played.mjs
import assert from 'node:assert';
import { Played } from '../web/js/played.js';

globalThis.document = { hidden: false };
let now = 0, view = 'play', sent = 0, broken = false;
const clock = new Played(async (seconds) => { if (broken) throw new Error('weg'); sent += seconds; return { seconds: sent }; }, () => view !== 'menu', () => now);
const wait = (seconds, step = 1) => { for (let i = 0; i < seconds; i += step) { now += step; clock.count(); } }, got = async () => { await clock.flush(); const all = sent; sent = 0; return Math.round(all); };

wait(100); assert.equal(await got(), 100, 'lesen und nachdenken zählt');
wait(1000); assert.equal(await got(), 80, 'drei Minuten ohne Eingabe, dann ist Pause');
clock.touch(); wait(60); assert.equal(await got(), 60, 'die nächste Eingabe zählt weiter, die Pause davor nicht');
clock.touch(); view = 'menu'; wait(50); view = 'play'; assert.equal(await got(), 0, 'das Hauptmenü zählt nicht');
clock.touch(); document.hidden = true; wait(50); document.hidden = false; assert.equal(await got(), 0, 'im Hintergrund zählt nichts');
clock.touch(); wait(10); now += 36000; clock.count(); wait(5); assert.equal(await got(), 10, 'der Ruhezustand zählt nicht');
clock.touch(); wait(30); broken = true; await clock.flush().catch(() => {}); broken = false; assert.equal(await got(), 30, 'geht das Melden schief, ist nichts verloren');
console.log('Spielzeit wird richtig gezählt');
