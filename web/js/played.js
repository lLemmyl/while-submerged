// Zählt, wie lange jemand wirklich spielt. Lesen, Nachdenken und Tippen gehören dazu. Nicht dazu gehört die Zeit im Hauptmenü, hinter anderen
// Fenstern und wenn ein paar Minuten lang niemand etwas tut. Gespeichert wird nur im Spielstand auf diesem Rechner, siehe cmd_played in server.py.
const PAUSE = 180, AWAY = 12, SEND = 15;   // Sekunden: so lange ohne Eingabe, so lange nach dem Wechsel in ein anderes Fenster, so oft wird gemeldet

export class Played {
  /** send(seconds): zählt sie im Spielstand dazu und gibt den neuen Stand zurück. playing(): Ist gerade das Spiel zu sehen und nicht das Hauptmenü? */
  constructor(send, playing, now = () => performance.now() / 1000) {
    Object.assign(this, { send, playing, now, waiting: 0, last: now(), until: now() + PAUSE });
  }

  start() {
    for (const kind of ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart', 'focus']) addEventListener(kind, () => this.touch(), { passive: true, capture: true });
    addEventListener('blur', () => { this.until = Math.min(this.until, this.now() + AWAY); });
    document.addEventListener('visibilitychange', () => { this.count(document.hidden); if (document.hidden) this.flush().catch(() => {}); });
    setInterval(() => { this.count(); if (this.waiting >= SEND) this.flush().catch(() => {}); }, 1000);
  }

  touch() { this.count(); this.until = this.now() + PAUSE; }

  /** Rechnet die Zeit seit dem letzten Mal an, höchstens bis die Geduld zu Ende war. War der Rechner im Ruhezustand, fehlt ein großes Stück: Das zählt nicht */
  count(leaving = false) {
    const now = this.now(), passed = Math.min(now, this.until) - this.last;
    if (passed > 0 && passed < 5 && this.playing() && (leaving || !document.hidden)) this.waiting += passed;
    this.last = now;
  }

  /** Meldet, was noch nicht im Spielstand steht, und erfährt, wie viel es jetzt ist */
  async flush() {
    const seconds = this.waiting; this.waiting = 0;
    try { return await this.send(seconds); } catch (e) { this.waiting += seconds; throw e; }
  }
}

/** Was unter der gespielten Zeit steht, wenn ein Teil davon nicht bekannt ist */
export const sinceText = (played, tr) => (played?.since ? tr(`gezählt seit Version ${played.since}`, `counted since version ${played.since}`) : '');
