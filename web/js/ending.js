// Das Fenster am Ende eines Kapitels: die letzten Sätze der Geschichte, eine Zusammenfassung, die Urkunde und der Abspann.
import { turnPage } from './leaf.js';
import { locale, tr } from './lang.js';
import { sinceText } from './played.js';

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const WIDTH = 1600, HEIGHT = 1130;
const number = (n) => Math.round(n).toLocaleString(locale());

export function duration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60)), hours = Math.floor(minutes / 60);
  return hours ? tr(`${number(hours)} Std. ${minutes % 60} Min.`, `${number(hours)} h ${minutes % 60} min`) : `${minutes} ${tr('Min.', 'min')}`;
}

const credits = () => [
  [tr('Spiel und Geschichte', 'Game and story'), 'lLemmyl'],
  [tr('Gebaut mit', 'Built with'), 'Python, Three.js, CodeMirror, pywebview'],
  [tr('Schriften', 'Fonts'), 'Barlow, Saira Stencil, Bitter, Patrick Hand, JetBrains Mono'],
  [tr('Fotos, Scans und Gesichter für „Tiefsee“', 'Photos, scans and faces for “Deep Sea”'), 'Poly Haven, MakeHuman (CC0)'],
  [tr('Aufnahmen von Instrumenten, Wasser und Metall', 'Recordings of instruments, water and metal'), 'VSCO 2 CE (Versilian Studios), National Park Service, NOAA, rubberduck, Kenney (CC0, public domain)'],
  [tr('Mit an Bord', 'On board'), tr('Ada, die Leitstelle und eine sehr geduldige Drohne', 'Ada, control and one very patient drone')],
  [tr('Und vor allem', 'And above all'), tr('du. Danke fürs Spielen!', 'you. Thank you for playing!')],
  ['© 2026 lLemmyl', tr('Alle Rechte vorbehalten', 'All rights reserved')],
];

export class Ending {
  /** save(blob, name) legt das Bild ab, name: { get, set } merkt sich den Namen auf der Urkunde. */
  constructor(box, { save, name }) {
    Object.assign(this, { box, save, name, pages: [...box.querySelectorAll('[data-page]')] });
    const part = this.part = (selector) => box.querySelector(selector);
    this.next = part('.primary');
    this.back = part('[data-back]');
    this.canvas = part('canvas');
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.next.onclick = () => { if (this.index + 1 < this.pages.length) this.go(this.index + 1); else box.close(); };
    this.back.onclick = () => this.go(this.index - 1);
    part('.close').onclick = () => box.close();
    part('input').oninput = () => { name.set(part('input').value); this.draw(); };
    part('input').onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };
    part('[data-save]').onclick = () => this.canvas.toBlob((blob) => save(blob, tr('urkunde', 'certificate')), 'image/png');
  }

  /** data: { chapter, title, text, station, more, played: { seconds, since }, seconds, missions, lines, ideas, topics, picture }. Erfüllt sich beim Schließen. */
  async open(data) {
    this.data = data;
    this.part('.story-end').textContent = data.text;
    this.part('.facts').replaceChildren(...[
      [duration(data.played.seconds), [tr('hast du gespielt', 'you have played'), sinceText(data.played, tr)].filter(Boolean).join(', ')],
      [duration(data.seconds), tr('liefen deine Programme', 'your programs ran')],
      [number(data.missions), tr('Missionen geschafft', 'missions completed')],
      [number(data.lines), tr('Zeilen Code in deinen Programmen', 'lines of code in your programs')],
      [number(data.ideas), tr('neue Befehle und Ideen gelernt', 'new commands and ideas learned')],
    ].map(([value, text]) => el('li', {}, el('b', { textContent: value }), el('span', { textContent: text }))));
    this.part('.topics').replaceChildren(...data.topics.map((text) => el('li', { textContent: text })));
    this.part('dl').replaceChildren(...credits().flatMap(([job, who]) => [el('dt', { textContent: job }), el('dd', { textContent: who })]));
    this.part('.more').textContent = data.more;
    this.part('input').value = this.name.get();
    // Die Schrift der Überschriften muss geladen sein, sonst malt die Leinwand mit einer anderen
    await Promise.all(['700 90px "Patrick Hand"', '700 40px Bitter', '500 30px Bitter'].map((font) => document.fonts.load(font))).catch(() => {});
    this.paper = await Promise.all(['paper', 'leather'].map(async (name) => { const image = new Image(); image.src = `surfaces/${name}.webp`; await image.decode(); return image; })).catch(() => null);
    this.image = data.picture ? await createImageBitmap(data.picture).catch(() => null) : null;
    this.draw();
    this.turned = false;
    this.box.showModal();
    this.go(0);
    await new Promise((done) => { this.box.addEventListener('close', done, { once: true }); });
    this.image?.close();
    this.image = null;
  }

  go(index) {
    this.onpage?.();
    const before = this.index, fresh = !this.turned;
    this.index = index;
    this.turned = true;
    if (fresh) this.fill(index); else turnPage(this.part('.folio'), () => this.fill(index), index > before);
    this.next.focus();
  }

  fill(index) {
    this.pages.forEach((page, i) => { page.hidden = i !== index; });
    this.part('small').textContent = this.data.chapter;
    this.part('h2').textContent = [this.data.title, tr('Das hast du geschafft', 'What you have achieved'), tr('Deine Urkunde', 'Your certificate'), tr('Abspann', 'Credits')][index];
    this.back.hidden = index === 0;
    this.next.textContent = index + 1 < this.pages.length ? tr('Weiter', 'Next') : tr('Weiterspielen', 'Keep playing');
    this.part('.ending-body').scrollTop = 0;
  }

  draw() {
    const c = this.canvas.getContext('2d'), d = this.data, image = this.image, name = this.part('input').value.trim(), middle = WIDTH / 2;
    // Eine Seite aus dem Logbuch: Leder, darauf Papier, und das Bild vom Meer blass wie ein altes Foto dahinter
    const [paper, leather] = this.paper ?? [], fill = (image, color, x, y, w, h) => { c.fillStyle = image ? c.createPattern(image, 'repeat') : color; c.fillRect(x, y, w, h); };
    fill(leather, '#5c2d1c', 0, 0, WIDTH, HEIGHT);
    fill(paper, '#e9d9ae', 34, 34, WIDTH - 68, HEIGHT - 68);
    if (image) {   // Das Bild füllt die Fläche, was übersteht, fällt weg
      const scale = Math.max(WIDTH / image.width, HEIGHT / image.height), w = image.width * scale, h = image.height * scale;
      c.save();
      c.beginPath();
      c.rect(34, 34, WIDTH - 68, HEIGHT - 68);
      c.clip();
      c.globalAlpha = 0.12;
      c.globalCompositeOperation = 'multiply';
      c.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
      c.restore();
    }
    c.setLineDash([16, 10]);
    c.strokeStyle = '#e0b878';
    c.lineWidth = 4;
    c.strokeRect(17, 17, WIDTH - 34, HEIGHT - 34);
    c.setLineDash([]);
    c.strokeStyle = '#1c2f6b';
    c.lineWidth = 4;
    c.strokeRect(62, 62, WIDTH - 124, HEIGHT - 124);
    c.lineWidth = 1.5;
    c.strokeRect(73, 73, WIDTH - 146, HEIGHT - 146);
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    /** Schreibt eine Zeile und macht sie kleiner, falls sie nicht hineinpasst. */
    const write = (text, y, size, color, family = 'Bitter', weight = 700, widest = WIDTH - 260) => {
      const font = (px) => `${weight} ${px}px ${family}, serif`;
      c.font = font(size);
      c.font = font(Math.min(size, size * widest / Math.max(1, c.measureText(text).width)));
      c.fillStyle = color;
      c.fillText(text, middle, y);
    };
    write('While Submerged', 134, 36, '#57432b');
    write(tr('Urkunde', 'Certificate'), 276, 124, '#98251b', '"Patrick Hand"');
    write(d.chapter, 335, 34, '#26283a', undefined, 500);
    write(name || ' ', 512, 126, '#1c2f6b', '"Patrick Hand"');
    c.fillStyle = '#1c2f6b';
    c.fillRect(middle - 420, 540, 840, 3);
    const lines = d.station ? [tr('hat mit echtem Python eine Station', 'has built a station on the seabed'), tr('auf dem Meeresgrund gebaut.', 'with real Python.')]
      : [tr('hat sich mit echtem Python vom Meeresgrund', 'has programmed the way from the seabed'), tr('zurück ans Licht programmiert.', 'back to the light with real Python.')];
    lines.forEach((text, i) => write(text, 625 + i * 56, 42, '#1a1c2b', undefined, 500));
    write([tr(`${number(d.missions)} Missionen`, `${number(d.missions)} missions`), tr(`${number(d.lines)} Zeilen Code`, `${number(d.lines)} lines of code`), duration(d.played.since ? d.seconds : d.played.seconds)].join('   ·   '), 790, 40, '#98251b');
    // Gelerntes auf so viele Zeilen verteilen, wie es braucht
    c.font = '500 27px Bitter, serif';
    const rows = [''];
    for (const topic of d.topics) {
      const row = rows.at(-1), longer = row ? `${row}   ·   ${topic}` : topic;
      if (c.measureText(longer).width > WIDTH - 300) rows.push(topic); else rows[rows.length - 1] = longer;
    }
    rows.forEach((text, i) => write(text, 856 + i * 40, 27, '#26283a', undefined, 500));
    write(new Date().toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }), HEIGHT - 92, 28, '#57432b', undefined, 500);
    this.canvas.ariaLabel = `${tr('Urkunde', 'Certificate')}${name ? `: ${name}` : ''}. ${lines.join(' ')}`;
  }
}
