// Prüft die Aussprache beim Vorlesen und die Wahl der Stimme: node tests/say.mjs
import assert from 'node:assert/strict';
import { nameOf, sentences, spoken, voicesFor } from '../web/js/say.js';

const cases = [   // Text, deutsch, englisch
  ['can_collect()', 'can collect', 'can collect'],
  ['Item.ORE', 'Item ore', 'Item ore'],
  ['count(Item.‹ROHSTOFF›)', 'count(Item rohstoff)', 'count(Item rohstoff)'],
  ['while', 'while', 'while'],
  ['„elif“ und def', 'el if und deff', 'el if und deff'],
  ['range(3)', 'rehndsch(3)', 'range(3)'],
  ['def-Zeile', 'deff-Zeile', 'deff-Zeile'],
  ['get_x() > 0.5', 'get x größer als 0 Punkt 5', 'get x greater than 0 point 5'],
  ['a == b, a != b', 'a doppeltes Gleich b, a ungleich b', 'a double equals b, a not equal b'],
  ['data[0]', 'data 0', 'data 0'],
  ['(), [] und {}', 'runde Klammern, eckige Klammern und geschweifte Klammern', 'round brackets, square brackets und curly brackets'],
  ['__init__', 'init', 'init'],
  ['main.py', 'mehn Punkt P Y', 'main dot P Y'],
  ['.items()', 'items', 'items'],
  ['35 % von 1.000', '35 Prozent von 1000', '35 percent von 1 point 000'],
  ['Definition, Summe, Strang, Type', 'Definition, Summe, Strang, Type', 'Definition, Summe, Strang, Type'],   // nur ganze Wörter
  ['Gut gemacht! ✓', 'Gut gemacht!', 'Gut gemacht!'],
];
for (const [text, german, english] of cases) {
  assert.equal(spoken(text), german);
  assert.equal(spoken(text, true), english);
}

const cut = (text) => sentences(text).map(([a, b]) => text.slice(a, b).trim());
assert.deepEqual(cut('Fahr los. Was liegt dort, z. B. Erz? Nimm es mit!'), ['Fahr los.', 'Was liegt dort, z. B. Erz?', 'Nimm es mit!']);
assert.deepEqual(cut('Mit != fragst du, ob 0.5 anders ist.'), ['Mit != fragst du, ob 0.5 anders ist.']);

const voice = (name, lang = 'de-DE', localService = true, standard = false) => ({ name, lang, localService, default: standard });
const names = (all, english = false) => voicesFor(all, english).map(nameOf);
assert.deepEqual(names([voice('Microsoft Hedda - German (Germany)', 'de-DE', true, true), voice('Microsoft Katja - German (Germany)'), voice('Microsoft Seraphina Online (Natural) - German (Germany)', 'de-DE', false)]), ['Katja', 'Hedda']);
assert.deepEqual(names([voice('Eddy'), voice('Anna'), voice('Anna (Premium)'), voice('Markus (Erweitert)')]), ['Anna (Premium)', 'Markus (Erweitert)', 'Anna', 'Eddy']);
assert.deepEqual(names([voice('Einzige', 'de_DE')]), ['Einzige']);
assert.deepEqual(names([voice('Hedda'), voice('Zira', 'en-US')], true), ['Zira']);
assert.deepEqual(names([voice('Netz', 'de-DE', false)]), []);   // nie eine Stimme, die den Text ins Internet schickt
console.log('ALLES OK');
