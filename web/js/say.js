// Wie man einen Text ausspricht: Code-Wörter, Zeichen und Pausen. Ohne Browser prüfbar (tests/say.mjs).

/** So geschrieben, dass eine deutsche Stimme es englisch ausspricht. Nur, was sie sonst falsch sagt: an den Lauten von Windows geprüft. */
const GERMAN = {
  elif: 'el if', def: 'deff', range: 'rehndsch', measure: 'mescher', receive: 'rissiev', salvage: 'sälwidsch', tune: 'tjuhn', unlock: 'anlock',
  str: 'string', sum: 'samm', lower: 'loher', isupper: 'is upper', islower: 'is loher', randint: 'rand int', type: 'taip', deque: 'deck', surface: 'sörfiss', main: 'mehn', py: 'P Y', txt: 'T X T',
};
const ENGLISH = { elif: 'el if', def: 'deff', str: 'string', isupper: 'is upper', islower: 'is lower', randint: 'rand int', deque: 'deck', py: 'P Y', txt: 'T X T' };

/** Zeichen, in dieser Reihenfolge: lange zuerst, sonst wird aus == zweimal = */
const SIGNS = [
  ['[::-1]', 'eckige Klammern mit zwei Doppelpunkten und minus 1', 'square brackets with two colons and minus 1'],
  ['==', 'doppeltes Gleich', 'double equals'], ['!=', 'ungleich', 'not equal'], ['<=', 'kleiner oder gleich', 'less than or equal to'], ['>=', 'größer oder gleich', 'greater than or equal to'],
  ['+=', 'plus gleich', 'plus equals'], ['-=', 'minus gleich', 'minus equals'], ['**', 'hoch', 'to the power of'], ['//', 'ganzzahlig geteilt durch', 'floor divided by'],
  ['""', 'leere Anführungszeichen', 'empty quotes'], ['()', 'runde Klammern', 'round brackets'], ['[]', 'eckige Klammern', 'square brackets'], ['{}', 'geschweifte Klammern', 'curly brackets'],
  ['=', 'Gleichheitszeichen', 'equals sign'], ['<', 'kleiner als', 'less than'], ['>', 'größer als', 'greater than'], ['+', 'plus', 'plus'], ['*', 'Sternchen', 'asterisk'], ['#', 'Raute', 'hash'], ['%', 'Prozent', 'percent'],
  ['{', 'geschweifte Klammer auf', 'open curly bracket'], ['}', 'geschweifte Klammer zu', 'close curly bracket'], ['[', 'eckige Klammer auf', 'open square bracket'], [']', 'eckige Klammer zu', 'close square bracket'],
  ['/', 'Schrägstrich', 'slash'], ['\\', 'umgekehrter Schrägstrich', 'backslash'],
];
const escape = (text) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');
const SIGN = new RegExp(SIGNS.map(([sign]) => escape(sign)).join('|'), 'g');

/** So, wie man es sagen würde: can_collect() -> can collect, Item.ORE -> Item ore, 0.5 -> 0 Punkt 5 */
export function spoken(text, english = false) {
  const words = english ? ENGLISH : GERMAN, names = Object.keys(words).join('|');
  const word = (name) => (name.length > 1 && name === name.toUpperCase() ? name.toLowerCase() : name);
  const known = (name) => (Object.hasOwn(words, name) ? words[name] : name);
  return text
    .replace(/[‹›✓„“”]/g, '')
    .replace(/\[\s+\]/g, '[]').replace(/\(…\)/g, '()').replace(/(?<![\p{L}\p{N}])_{2,}(?![\p{L}_])/gu, ' ').replace(/__(\p{L}+)__/gu, '$1')
    .replace(/(\d)\.(?=\d{3}(?!\d))/g, english ? '$1.' : '$1')   // 1.000 ist tausend
    .replace(/(\d)\.(?=\d)/g, english ? '$1 point ' : '$1 Punkt ')
    // Namen mit Punkt oder Unterstrich: jedes Stück für sich, GROSSES nicht buchstabieren
    .replace(/[\p{L}_][\p{L}\p{N}]*(?:[._]+[\p{L}\p{N}]+)+(?:\(\))?/gu, (name) => {
      const file = /\.(py|txt)$/.test(name), dot = english ? ' dot ' : ' Punkt ';
      return name.replace(/\(\)$/, '').split('.').map((part) => part.split('_').filter(Boolean).map((piece) => known(word(piece))).join(' ')).join(file ? dot : ' ');
    })
    .replace(/([\p{L}\p{N}])\(\)/gu, '$1')
    .replace(/(^|[^\p{L}])\.(?=\p{L})/gu, '$1')   // .items()
    // data[0] -> data 0: Klammern um eine Stelle hört niemand gern
    .replace(/(\p{L})\[(\d+)\]/gu, '$1 $2').replace(/\[(\d+)\]/g, english ? 'square brackets $1' : 'eckige Klammern $1')
    .replace(new RegExp(`(?<![\\p{L}\\p{N}_])(?:${names})(?![\\p{L}\\p{N}_])`, 'gu'), known)
    .replace(/(^|\s)-(?=\d|[\s,.]|$)/g, '$1minus ')
    .replace(SIGN, (sign) => { const [, german, other] = SIGNS.find(([s]) => s === sign); return ` ${english ? other : german} `; })
    .replace(/["…]/g, ' ')
    .replace(/\s+/g, ' ').replace(/ (?=[,.:;!?)])/g, '').replace(/\( /g, '(').trim();
}

/** Ein Absatz in Sätzen: [Anfang, Ende] im Text. „z. B.“ und „!=“ sind kein Satzende. */
export function sentences(text, english = false) {
  const cuts = [];
  let from = 0;
  for (const { segment, index } of new Intl.Segmenter(english ? 'en' : 'de', { granularity: 'sentence' }).segment(text)) {
    const end = index + segment.length;
    if (end < text.length && (!/\s$/.test(segment) || /(^|[\s(])(z|B|bzw|usw|ca|Nr|e|g|i)\.\s*$/.test(segment))) continue;
    if (text.slice(from, end).trim()) cuts.push([from, end]);
    from = end;
  }
  return cuts;
}

/** Wie menschlich eine Stimme klingt. Neuere Stimmen tragen es im Namen, die übrigen sind von Hand sortiert. */
export function rank({ name }) {
  if (/natural|neural|premium|siri/i.test(name)) return 5;
  if (/enhanced|erweitert|verbessert/i.test(name)) return 4;
  if (/espeak|compact|eloquence|\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|fred|junior|kathy|ralph)\b/i.test(name)) return 0;
  if (/katja|mark|zira|samantha|anna\b/i.test(name)) return 3;
  return /stefan|susan|david|daniel/i.test(name) ? 2.5 : 2;
}

/** Nur Stimmen, die auf diesem Gerät liegen, die natürlichste zuerst. Andere schicken den Text ins Internet. */
export const voicesFor = (voices, english) => voices.filter((v) => v.localService && v.lang.toLowerCase().startsWith(english ? 'en' : 'de'))
  .map((voice, at) => ({ voice, at })).sort((a, b) => rank(b.voice) - rank(a.voice) || Number(b.voice.default) - Number(a.voice.default) || a.at - b.at).map(({ voice }) => voice);

/** „Microsoft Katja - German (Germany)“ -> „Katja“ */
export const nameOf = ({ name }) => name.replace(/^(Microsoft|Google|Apple)\s+/, '').replace(/\s+-\s+.*$/, '').replace(/\s+Desktop$/, '').trim();
