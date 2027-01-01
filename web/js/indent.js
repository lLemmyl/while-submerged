/** else, elif, except und finally gehören auf die Höhe der Zeile, zu der sie passen. Gibt die Einrückung zurück oder null, wenn schon alles stimmt.
    above: die Zeilen darüber, text: die Zeile selbst. Ohne Inhalt darunter kommt eine Zeile nicht in Frage, sonst rutscht else unter ein leeres while */
export function placeFor(above, text) {
  const [, now, word] = /^(\s*)(else|elif|except|finally)\b/.exec(text) ?? [], wide = (s) => s.match(/^\s*/)[0].replaceAll('\t', '    ').length;
  if (!word) return null;
  const fits = { else: /^(if|elif|except|for|while)\b/, elif: /^(if|elif)\b/, except: /^(try|except)\b/, finally: /^(try|except|else)\b/ }[word], levels = [];
  let least = Infinity, first = true;
  for (let i = above.length - 1; i >= 0 && least > 0; i--) {
    const line = above[i].trim(); if (!line || line.startsWith('#')) continue;
    if (wide(above[i]) < least) { least = wide(above[i]); if (!first && fits.test(line)) levels.push([least, /^(for|while)/.test(line)]); }
    first = false;
  }
  const at = wide(now); if (!levels.length || levels.some(([n]) => n === at)) return null;
  const best = levels.some(([, loop]) => !loop) ? levels.filter(([, loop]) => !loop) : levels;   // else zu einer Schleife gibt es, aber kaum jemand meint es
  return (best.find(([n]) => n < at) ?? best.at(-1))[0];
}
