// Vorlesen: Knöpfe mit data-read="Stelle, Stelle" lesen genau diese Texte vor, nie Programmcode. Alles bleibt auf diesem Gerät.
import { tr } from './lang.js';
import { nameOf, sentences, spoken, voicesFor } from './say.js';

/** Stille nach einem Absatz in ms. Windows hängt an jedes Stück selbst schon rund 700 ms an, andere Systeme fast nichts. */
const PAUSE = { heading: 260, text: 60, item: 0 }, OWN = /Win/.test(navigator.platform) ? 0 : 420;
const BLOCK = /^(block|flex|grid|list-item|table|flow-root)/, SKIP = 'pre, .coach-code, button, svg, [aria-hidden=true]';

/** Die Absätze unter einem Knoten: Text, Art und wo jedes Zeichen im Dokument steht */
function blocks(root) {
  const found = [];
  let now = null;
  const flush = () => { if (now?.text.trim()) found.push(now); now = null; };
  const walk = (node, kind) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.data) return;
      now ??= { text: '', kind, nodes: [] };
      now.nodes.push([now.text.length, node]);
      now.text += node.data;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(SKIP) || !node.checkVisibility()) return;
    if (node.tagName === 'BR') return flush();
    const own = BLOCK.test(getComputedStyle(node).display);
    if (own) flush();
    for (const child of node.childNodes) walk(child, /^H\d$/.test(node.tagName) ? 'heading' : node.tagName === 'LI' ? 'item' : kind);
    if (own) flush();
  };
  walk(root, 'text');
  flush();
  return found.flatMap((block) => {   // Zeilenumbrüche im Text sind auch eigene Absätze
    if (!block.text.includes('\n') || !/^pre/.test(getComputedStyle(block.nodes[0][1].parentElement).whiteSpace)) return [block];
    let at = 0;
    return block.text.split('\n').map((text) => { const part = { ...block, text, from: at }; at += text.length + 1; return part; }).filter((part) => part.text.trim());
  });
}

/** Der Bereich im Dokument für ein Stück eines Absatzes */
function range({ nodes, from = 0 }, start, end) {
  const spot = (at, last) => { const [begin, node] = nodes.findLast(([b]) => (last ? b < at : b <= at)) ?? nodes[0]; return [node, Math.min(node.length, at - begin)]; };
  const area = document.createRange();
  area.setStart(...spot(from + start, false));
  area.setEnd(...spot(from + end, true));
  return area;
}

export class Voice {
  /** quiet(an): Musik leiser, solange vorgelesen wird */
  constructor(quiet) {
    Object.assign(this, { quiet, on: false, button: null, wish: '', pace: 1, api: window.speechSynthesis });
    this.api?.getVoices();   // die Liste kommt erst nach der ersten Frage
    this.api?.addEventListener?.('voiceschanged', () => this.changed?.());
    this.buttons = [...document.querySelectorAll('[data-read]')];
    for (const button of this.buttons) button.onclick = () => (this.button === button ? this.stop() : this.read(button));
    // Wer weiterblättert oder schließt, will den alten Text nicht mehr hören
    for (const box of document.querySelectorAll('dialog')) box.addEventListener('close', () => this.stop());
    addEventListener('pagehide', () => this.stop());
    this.draw();
  }

  /** Alle, die zur Sprache passen, die natürlichste zuerst */
  get choices() { return voicesFor(this.api?.getVoices() ?? [], tr(false, true)); }

  get voice() { const all = this.choices; return all.find((v) => v.name === this.wish) ?? all[0] ?? null; }

  set(on) { this.on = on; if (!on) this.stop(); this.draw(); }

  draw() {
    for (const button of this.buttons) {
      button.hidden = !this.on || !this.voice;
      button.textContent = this.button === button ? tr('Stopp', 'Stop') : button.dataset.idle ?? tr('Vorlesen', 'Read aloud');
      button.ariaPressed = String(this.button === button);
    }
  }

  read(button) {
    const found = [...document.querySelectorAll(button.dataset.read)].filter((n) => n.checkVisibility() && !n.closest(SKIP));
    this.say(button, found.filter((n) => !found.some((other) => other !== n && other.contains(n))).flatMap(blocks));
  }

  /** Ein paar Sätze ohne Text auf dem Bildschirm, zum Beispiel die Hörprobe */
  sample(button, texts) { this.say(button, texts.map((text) => ({ text, kind: 'text' }))); }

  say(button, all) {
    this.stop();
    const voice = this.voice, english = tr(false, true);
    const parts = all.map((block) => {
      let text = '';
      const marks = sentences(block.text, english).flatMap(([from, to]) => {
        const words = spoken(block.text.slice(from, to), english);
        if (!words) return [];
        const mark = { at: text ? text.length + 1 : 0, from, to };
        text += (text ? ' ' : '') + words;
        return [mark];
      });
      return { block, text, marks };
    }).filter((part) => part.text);
    if (!voice || !parts.length) return;
    this.button = button;
    this.quiet(true);
    this.draw();
    this.next(this.run = { parts, voice, at: 0 });
  }

  next(run) {
    const part = run.parts[run.at];
    if (run !== this.run) return;
    if (!part) return this.stop();
    // „run.now“ muss bleiben: Ohne Merken räumt der Browser das Stück mitten im Satz weg
    const now = run.now = Object.assign(new SpeechSynthesisUtterance(part.text), { voice: run.voice, lang: run.voice.lang, rate: 0.95 * this.pace });
    let shown = null;
    const show = (at) => {
      const mark = part.marks.findLast((m) => m.at <= at) ?? part.marks[0];
      if (run === this.run && mark !== shown) this.show(part.block, shown = mark);
    };
    now.onstart = () => show(0);
    now.onboundary = (e) => show(e.charIndex);
    now.onerror = () => { if (run === this.run) this.stop(); };
    now.onend = () => { run.at++; run.wait = setTimeout(() => this.next(run), run.parts[run.at] ? OWN + PAUSE[part.block.kind] : 0); };
    this.api.speak(now);
  }

  /** Den Satz hinterlegen, der gerade zu hören ist, und in Sicht holen */
  show(block, mark) {
    if (!block.nodes || !block.nodes[0][1].isConnected) return;
    const area = range(block, mark.from, mark.to);
    if (window.Highlight && CSS.highlights) CSS.highlights.set('spoken', new Highlight(area));
    const here = area.getBoundingClientRect(), node = block.nodes[0][1].parentElement;
    let box = node.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (!box) return;
    const view = box.getBoundingClientRect(), move = here.top < view.top ? here.top - view.top - 24 : here.bottom > view.bottom ? Math.min(here.bottom - view.bottom + 48, here.top - view.top - 24) : 0;
    if (move) box.scrollBy({ top: move, behavior: document.documentElement.classList.contains('still') ? 'instant' : 'smooth' });
  }

  stop() {
    if (!this.button) return;
    clearTimeout(this.run?.wait);
    this.button = this.run = null;
    CSS.highlights?.delete('spoken');
    this.api.cancel();
    this.quiet(false);
    this.draw();
  }
}

export { nameOf };
