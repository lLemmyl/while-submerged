// Vorlesen: Knöpfe mit data-read="Stelle, Stelle" lesen genau diese Texte vor, nie Programmcode.
import { tr } from './lang.js';

/** Nur Stimmen, die auf diesem Gerät liegen. Andere schicken den Text ins Internet. */
export function pickVoice(voices, english) {
  const fits = voices.filter((v) => v.localService && v.lang.toLowerCase().startsWith(english ? 'en' : 'de'));
  return fits.find((v) => v.default) ?? fits[0] ?? null;
}

/** So, wie man es sagen würde: collect() -> collect, Item.ORE -> Item ORE */
export const spoken = (text) => text.replace(/\(\)/g, '').replace(/(\w)[._](?=[A-Za-z])/g, '$1 ').replace(/[„“”"‹›✓]/g, '').replace(/\s+/g, ' ').trim();

export class Voice {
  /** quiet(an): Musik leiser, solange vorgelesen wird */
  constructor(quiet) {
    Object.assign(this, { quiet, on: false, button: null, api: window.speechSynthesis });
    this.api?.getVoices();   // die Liste kommt erst nach der ersten Frage
    this.api?.addEventListener?.('voiceschanged', () => this.changed?.());
    this.buttons = [...document.querySelectorAll('[data-read]')];
    for (const button of this.buttons) button.onclick = () => (this.button === button ? this.stop() : this.read(button));
    // Wer weiterblättert oder schließt, will den alten Text nicht mehr hören
    for (const box of document.querySelectorAll('dialog')) box.addEventListener('close', () => this.stop());
    addEventListener('pagehide', () => this.stop());
    this.draw();
  }

  get voice() { return pickVoice(this.api?.getVoices() ?? [], tr(false, true)); }

  set(on) { this.on = on; if (!on) this.stop(); this.draw(); }

  draw() {
    for (const button of this.buttons) {
      button.hidden = !this.on || !this.voice;
      button.textContent = this.button === button ? tr('Stopp', 'Stop') : tr('Vorlesen', 'Read aloud');
      button.ariaPressed = String(this.button === button);
    }
  }

  read(button) {
    this.stop();
    const voice = this.voice, found = [...document.querySelectorAll(button.dataset.read)].filter((n) => n.checkVisibility() && !n.closest('pre, .coach-code'));
    const texts = found.filter((n) => !found.some((other) => other !== n && other.contains(n)))
      .flatMap((n) => n.innerText.split('\n')).map(spoken).filter(Boolean);
    if (!voice || !texts.length) return;
    this.button = button;
    this.quiet(true);
    texts.forEach((text, i) => {
      const part = Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang, rate: 0.95 });
      part.onerror = part.onend = (e) => { if (this.last === part || e.type === 'error' && this.parts?.includes(part)) this.stop(); };
      if (i === texts.length - 1) this.last = part;
      (this.parts ??= []).push(part);   // ohne Merken räumt der Browser sie mittendrin weg
      this.api.speak(part);
    });
    this.draw();
  }

  stop() {
    if (!this.button) return;
    this.button = this.last = this.parts = null;
    this.api.cancel();
    this.quiet(false);
    this.draw();
  }
}
