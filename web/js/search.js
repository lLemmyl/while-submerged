// Suche im Handbuch: findet zu Fragen in ganzen Sätzen den passenden Abschnitt. Läuft ohne Internet und ohne Seite, siehe tests/search.mjs.

/** Wörter, die nichts über das Thema verraten */
const FILLERS = {
  de: 'aber alle allem alles als also am an auch auf aus bei beim bekomme bekommen bin bis bitte da dabei damit dann das dass dem den denn der des dich die dies diese diesen dieser dieses dir doch dort du ein eine einem einen einer eines er es etwas für gerade geht gehen gibt habe haben hat hatte hier ich ihm ihn ihr im in ins ist ja jetzt kann kannst kommt können könnte krieg kriege kriegen lassen lässt mache machen macht mal man mehr mein meine meinem meinen meiner mich mir mit möchte muss müssen nach nicht noch nun nur ob oder ohne schon sehr sein seine sich sie sind so soll sollen sollte sondern tun tut über um und uns unter vom von vor wann war warum was weil welche welcher welches wenn wer werde werden wie wieso wieder will wir wird wo wohin womit wozu würde zu zum zur zwischen',
  en: "a about after again all also am an and any anything are as at be because been being but by can can't could did do does doesn't doing don't else's for from get gets getting give go goes going got had has have having he her here him how i i'm if in into is isn't it it's its just let like make makes making may me mean means more my need needs no not now of off on one only or other our out over please should so some something than that the their them then there these they thing this those to too us use used using very want was way we were what when where which who why will with won't work works would you your",
};
/** Stehen sie allein oder zu zweit da, geht es um den Baustein aus Python */
const CODE = new Set('and as break class continue def elif else except false finally for from global if import in is lambda none not or pass raise return true try while with'.split(' '));
/** Diese kommen im Englischen auch ohne Python dauernd vor */
const JOINING = new Set('and as from in is not or with'.split(' '));

const tokens = (text) => text.toLowerCase().replaceAll('’', "'").match(/[\p{L}\p{N}_]+(?:'[a-z]+)?|==|!=|<=|>=|\*\*|\/\/|[%#=<>+*/]/gu) ?? [];

/** Wortstamm: Einzahl, Mehrzahl und Beugung werden gleich. Er muss nicht schön sein, nur überall derselbe. */
const STEM = {
  de(word) {
    if (word.includes('_')) return word;
    let w = word.replace('zähl', 'zaehl').replaceAll('ä', 'a').replaceAll('ö', 'o').replaceAll('ü', 'u').replaceAll('ß', 'ss');
    for (const ending of [/(ungen|ung|lich|isch)$/, /(ern|em|er|en|es|et|est|st|te|ten|e|n|s|t)$/, /(er|en|e|n|t)$/]) if (w.length > 4) { const short = w.replace(ending, ''); if (short.length > 2) w = short; }
    if (w.length === 4) w = w.replace(/e$/, '');
    return w.replace(/([^aeioul])l$/, '$1el').replace(/([^aeiour])r$/, '$1er');
  },
  en(word) {
    if (word.includes('_')) return word;
    let w = word.replace(/'.*$/, '');
    if (w.length > 4) w = w.replace(/ies$/, 'y').replace(/(sses|xes|ches|shes)$/, (m) => m.slice(0, -2));
    if (w.length > 3) w = w.replace(/([^su])s$/, '$1');
    if (w.length > 5) w = w.replace(/(ing|ed|er|est|ly)$/, '').replace(/([bdgklmnprt])\1$/, '$1');
    return w.length > 3 ? w.replace(/e$/, '') : w;
  },
};

/** Vertippt? Höchstens so viele Buchstaben dürfen anders, zu viel, zu wenig oder vertauscht sein. */
function near(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return false;
  let before, row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    if (Math.min(...next) > most) return false;
    [before, row] = [row, next];
  }
  return row[b.length] <= most;
}

/** Trennbare Verben: „Wie gebe ich etwas aus?“ meint „ausgeben“ */
const PARTS = new Set('ab an auf aus ein frei los um weg weiter zu zurück zusammen'.split(' '));

const MOST = 6;   // lieber wenige gute Treffer
const WEIGHT = { hint: 4, heading: 4, title: 1.4, body: 1 };

export class Search {
  /** handbook: [[Titel, Text], …], hints: Abschnitt -> womit Leute danach fragen, siehe game/search.py */
  constructor(handbook, hints, lang) {
    const plain = STEM[lang] ?? STEM.en, known = new Map();
    this.stem = (word) => { let stem = known.get(word); if (stem === undefined) known.set(word, stem = CODE.has(word) ? `${word}:` : plain(word)); return stem; };   // „and“ ist nicht der Stamm von „ändern“
    this.fillers = new Set((FILLERS[lang] ?? FILLERS.en).split(' '));
    this.parts = lang === 'de' ? PARTS : new Set();
    this.sections = handbook.flatMap(([title, text], chapter) => {
      const name = title.replace(/^\d+\. /, ''), all = text.split(/^(?=[#?] )/m).filter((part) => !part.startsWith('~ '));
      if (/^[#?] /.test(all[0])) all.unshift('');   // auch das Kapitel selbst ist ein Treffer
      // Jeder Abschnitt und jede Frage ist ein eigener Treffer
      return all.map((part, number) => {
        const [line, ...rest] = part.split('\n'), heading = /^[#?] /.test(line) ? line.slice(2) : '';
        const hint = hints[heading ? `${title} > ${heading}` : title] ?? hints[heading] ?? '', body = heading ? rest.join(' ') : part;
        return { chapter, title, heading, first: !number, whole: !number && !heading, question: line.startsWith('? '), empty: !body.trim() && number > 0,
          names: tokens(heading || name).map(this.stem), hints: tokens(hint).map(this.stem), points: this.weigh({ hint, heading: heading || name, title: name, body }) };
      });
    });
    // Je seltener ein Wort, desto mehr verrät es
    const everywhere = new Map();
    for (const { points } of this.sections) for (const stem of points.keys()) everywhere.set(stem, (everywhere.get(stem) ?? 0) + 1);
    const worth = (n) => Math.log(1 + this.sections.length / (n + 0.5)) ** 1.5;
    this.worth = new Map([...everywhere].map(([stem, n]) => [stem, worth(n)]));
    this.rare = worth(1);
  }

  /** Wie viel jedes Wort über einen Abschnitt sagt: In der Überschrift mehr als mitten im Text */
  weigh(fields) {
    const points = new Map();
    for (const [field, text] of Object.entries(fields)) {
      const count = new Map();
      for (const word of tokens(text)) { const stem = this.stem(word); count.set(stem, (count.get(stem) ?? 0) + 1); }
      for (const [stem, n] of count) {
        const had = points.get(stem) ?? 0;
        points.set(stem, field === 'body' ? had + WEIGHT.body * n / (n + 1.2) : field === 'title' ? had + WEIGHT.title : Math.max(had, WEIGHT[field]) + (had ? 0.5 : 0));
      }
    }
    return points;
  }

  /** Alle Wörter im Handbuch, die gemeint sein könnten: [Wortstamm, wie sicher]. last: Dieses Wort wird vielleicht noch getippt */
  meant(stem, last) {
    if (this.worth.has(stem) && !last) return [[stem, 1]];
    const found = [];
    for (const word of this.worth.keys()) {
      if (word === stem) found.push([word, 1]);
      else if (stem.length > 2 && word.startsWith(stem)) found.push([word, last ? 0.8 : 0.6]);
      else if (stem.length > 2 && word.endsWith(stem) || stem.length > 3 && word.includes(stem) && !word.includes('_')) found.push([word, 0.6]);   // „schleife“ steckt in „Endlosschleife“
    }
    if (found.length || stem.length < 5) return found;
    for (const word of this.worth.keys()) if (word[0] === stem[0] && !word.includes('_') && near(stem, word, stem.length > 7 ? 2 : 1)) found.push([word, 0.6]);
    return found;
  }

  closest(stem, meant) { return meant.map(([word]) => word).sort((a, b) => near(stem, b, 1) - near(stem, a, 1) || this.worth.get(a) - this.worth.get(b))[0]; }

  /** Die besten Abschnitte zu einer Frage, die passendsten zuerst. Leer: Dazu steht nichts im Handbuch */
  find(question) {
    let all = tokens(question);
    const typing = /[\p{L}_]$/u.test(question), end = all.at(-1);
    if (all.length > 2 && this.parts.has(end)) all = all.slice(0, -1).map((word) => (this.worth.has(this.stem(end + word)) ? end + word : word));
    const about = all.filter((w) => CODE.has(w) && !JOINING.has(w));   // „Wie benutze ich if und else?“
    const asked = about.length > 1 ? about : all.filter((w) => (all.length < 3 && CODE.has(w)) || !this.fillers.has(w)), words = [...new Set((asked.length || all.length > 1 ? asked : all).map(this.stem))];
    if (!words.length) return [];
    const wanted = words.map((stem, i) => { const meant = this.meant(stem, typing && i === words.length - 1); return { meant, worth: this.worth.get(stem) ?? (meant.length ? Math.min(...meant.map(([word]) => this.worth.get(word))) : this.rare) }; });
    if (words.length === 1 && !this.worth.has(words[0]) && wanted[0].meant.length && !wanted[0].meant.some(([word]) => word.includes(words[0]))) words[0] = this.closest(words[0], wanted[0].meant);   // vertippt
    const total = wanted.reduce((sum, { worth }) => sum + worth, 0), said = new Set(all.map(this.stem)), hits = [];
    for (const section of this.sections) {
      if (section.empty || section.whole && all.length > 1) continue;   // eine Zwischenüberschrift, oder die Frage ist genauer als ein ganzes Kapitel
      let points = 0, covered = 0;
      for (const { meant, worth } of wanted) {
        let best = 0;
        for (const [word, sure] of meant) best = Math.max(best, (section.points.get(word) ?? 0) * sure);
        points += best * worth;
        if (best) covered += worth;
      }
      if (!points) continue;
      const share = covered / total, alike = section.names.filter((name) => said.has(name)).length / Math.max(section.names.length, said.size);   // auch „mir“ und „zu“ zählen ein wenig
      hits.push({ section, share, points: points * (0.35 + share) * (1 + 0.6 * alike), exact: this.exact(section, words[0], all.length, words.length) });
    }
    if (!hits.some((hit) => hit.share >= 0.45)) return [];   // das Wichtigste an der Frage kommt nirgends vor
    const best = Math.max(...hits.map((hit) => hit.points));
    return hits.filter((hit) => hit.exact || hit.points > best * 0.5).sort((a, b) => b.exact - a.exact || b.points - a.points).slice(0, MOST).map(({ section }) => section);
  }

  /** Ein einzelnes Wort: Heißt ein Kapitel so, kommt das zuerst, dann eine Überschrift, die so beginnt. all, words: wie viele Wörter es mit und ohne Füllwörter sind */
  exact({ whole, heading, names, hints }, word, all, words) {
    if (words > 1) return 0;
    if (word.endsWith(':')) return names.includes(word) && !whole ? 5 : hints.includes(word) ? 4 : 0;   // ein Baustein wie if oder and
    if (all > 1) return names.length === 1 && names[0] === word && !whole ? 1 : 0;   // „Was ist eine Liste?“ findet das Wörterbuch
    if (whole) return names.length === 1 && names[0] === word ? 5 : names.some((w) => w === word || word.length > 2 && w.endsWith(word)) ? 3 : 0;
    if (names[0] === word) return /[(:]/.test(heading) ? 4 : 3;
    return word.length > 2 && names[0]?.startsWith(word) ? (/^[a-z_]+\(/.test(heading) ? 4 : 2) : 0;   // ein halb getippter Befehl
  }
}
