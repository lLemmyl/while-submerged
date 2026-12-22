// Das Fenster am Ende eines Kapitels: die letzten Sätze der Geschichte, eine Zusammenfassung, die Urkunde und der Abspann.
import { locale, tr } from './lang.js';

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
  [tr('Schriften', 'Fonts'), 'Chakra Petch, Inter, JetBrains Mono'],
  [tr('Mit an Bord', 'On board'), tr('Ada, die Leitstelle und eine sehr geduldige Drohne', 'Ada, control and one very patient drone')],
  [tr('Und vor allem', 'And above all'), tr('du. Danke fürs Spielen!', 'you. Thank you for playing!')],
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

  /** data: { chapter, title, text, station, more, seconds, missions, lines, ideas, topics, picture }. Erfüllt sich beim Schließen. */
  async open(data) {
    this.data = data;
    this.part('.story-end').textContent = data.text;
    this.part('.facts').replaceChildren(...[
      [duration(data.seconds), tr('Zeit auf dem Meeresgrund', 'time on the seabed')],
      [number(data.missions), tr('Missionen geschafft', 'missions completed')],
      [number(data.lines), tr('Zeilen Code in deinen Programmen', 'lines of code in your programs')],
      [number(data.ideas), tr('neue Befehle und Ideen gelernt', 'new commands and ideas learned')],
    ].map(([value, text]) => el('li', {}, el('b', { textContent: value }), el('span', { textContent: text }))));
    this.part('.topics').replaceChildren(...data.topics.map((text) => el('li', { textContent: text })));
    this.part('dl').replaceChildren(...credits().flatMap(([job, who]) => [el('dt', { textContent: job }), el('dd', { textContent: who })]));
    this.part('.more').textContent = data.more;
    this.part('input').value = this.name.get();
    // Die Schrift der Überschriften muss geladen sein, sonst malt die Leinwand mit einer anderen
    await Promise.all(['600 90px "Chakra Petch"', '500 40px "Chakra Petch"', '500 30px Inter'].map((font) => document.fonts.load(font))).catch(() => {});
    this.image = data.picture ? await createImageBitmap(data.picture).catch(() => null) : null;
    this.draw();
    this.box.showModal();
    this.go(0);
    await new Promise((done) => { this.box.addEventListener('close', done, { once: true }); });
    this.image?.close();
    this.image = null;
  }

  go(index) {
    this.index = index;
    this.pages.forEach((page, i) => { page.hidden = i !== index; });
    this.part('small').textContent = this.data.chapter;
    this.part('h2').textContent = [this.data.title, tr('Das hast du geschafft', 'What you have achieved'), tr('Deine Urkunde', 'Your certificate'), tr('Abspann', 'Credits')][index];
    this.back.hidden = index === 0;
    this.next.textContent = index + 1 < this.pages.length ? tr('Weiter', 'Next') : tr('Weiterspielen', 'Keep playing');
    this.part('.ending-body').scrollTop = 0;
    this.next.focus();
  }

  draw() {
    const c = this.canvas.getContext('2d'), d = this.data, image = this.image, name = this.part('input').value.trim(), middle = WIDTH / 2;
    c.fillStyle = '#06303f';
    c.fillRect(0, 0, WIDTH, HEIGHT);
    if (image) {   // Das Bild füllt die Fläche, was übersteht, fällt weg
      const scale = Math.max(WIDTH / image.width, HEIGHT / image.height), w = image.width * scale, h = image.height * scale;
      c.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
    }
    c.fillStyle = 'rgba(2, 20, 30, .66)';
    c.fillRect(0, 0, WIDTH, HEIGHT);
    c.strokeStyle = '#ffb71c';
    c.lineWidth = 5;
    c.strokeRect(44, 44, WIDTH - 88, HEIGHT - 88);
    c.strokeStyle = 'rgba(95, 240, 220, .55)';
    c.lineWidth = 2;
    c.strokeRect(60, 60, WIDTH - 120, HEIGHT - 120);
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    /** Schreibt eine Zeile und macht sie kleiner, falls sie nicht hineinpasst. */
    const write = (text, y, size, color, family = '"Chakra Petch"', weight = 600, widest = WIDTH - 260) => {
      const font = (px) => `${weight} ${px}px ${family}, sans-serif`;
      c.font = font(size);
      c.font = font(Math.min(size, size * widest / Math.max(1, c.measureText(text).width)));
      c.fillStyle = color;
      c.fillText(text, middle, y);
    };
    write('While Submerged', 150, 40, '#9fe9e4', undefined, 500);
    write(tr('Urkunde', 'Certificate'), 270, 104, '#ffcb52');
    write(d.chapter, 335, 34, '#cfe4ea', 'Inter', 500);
    write(name || ' ', 510, 92, '#ffffff');
    c.fillStyle = 'rgba(255, 183, 28, .8)';
    c.fillRect(middle - 420, 540, 840, 3);
    const lines = d.station ? [tr('hat mit echtem Python eine Station', 'has built a station on the seabed'), tr('auf dem Meeresgrund gebaut.', 'with real Python.')]
      : [tr('hat sich mit echtem Python vom Meeresgrund', 'has programmed the way from the seabed'), tr('zurück ans Licht programmiert.', 'back to the light with real Python.')];
    lines.forEach((text, i) => write(text, 625 + i * 56, 42, '#eef8fa', 'Inter', 500));
    write([tr(`${number(d.missions)} Missionen`, `${number(d.missions)} missions`), tr(`${number(d.lines)} Zeilen Code`, `${number(d.lines)} lines of code`), duration(d.seconds)].join('   ·   '), 790, 40, '#ffcb52', undefined, 500);
    // Gelerntes auf so viele Zeilen verteilen, wie es braucht
    c.font = '500 27px Inter, sans-serif';
    const rows = [''];
    for (const topic of d.topics) {
      const row = rows.at(-1), longer = row ? `${row}   ·   ${topic}` : topic;
      if (c.measureText(longer).width > WIDTH - 300) rows.push(topic); else rows[rows.length - 1] = longer;
    }
    rows.forEach((text, i) => write(text, 856 + i * 40, 27, '#b9d3db', 'Inter', 500));
    write(new Date().toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }), HEIGHT - 82, 28, '#cfe4ea', 'Inter', 500);
    this.canvas.ariaLabel = `${tr('Urkunde', 'Certificate')}${name ? `: ${name}` : ''}. ${lines.join(' ')}`;
  }
}
