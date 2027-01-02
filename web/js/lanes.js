// Bahnen, auf denen die Tiere durch das Meer ziehen. Eine Bahn ist wie ein Gummiband: Sie folgt dem gedachten Weg, legt sich aber
// um alles herum, was gerade dort steht (solids in environment.js). Gerechnet wird nur, wenn sich etwas ändert, danach gleitet sie in die neue Lage.
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export class Lane {
  /** path(t): gedachter Weg für t von 0 bis 1. loop: Er schließt sich. margin: So viel Platz braucht, wer hier schwimmt, low: So hoch über dem Boden bleibt er, over: nie hintenherum */
  constructor(path, { margin, low = 0.9, loop = true, count = 160, over = false }) {
    Object.assign(this, { path, margin, low, loop, count, over, t: 1, goal: null, from: null, now: null });
  }

  /** Legt die Bahn um alle Hindernisse. at once: ohne Übergang */
  plan(solids, height, once = false) {
    const { count: n, loop, margin } = this, p = new Float64Array(n * 3), near = (i) => (loop ? (i + n) % n : Math.min(n - 1, Math.max(0, i)));
    for (let i = 0; i < n; i++) p.set(this.path(loop ? i / n : i / (n - 1)), i * 3);
    const base = p.slice(), floor = Float64Array.from({ length: n }, (_, i) => height(p[i * 3], p[i * 3 + 2]) + this.low);
    const blocks = solids.filter((o) => o.on !== false && (o.k !== 0 || o.on)).map(({ at, r, turn = 0 }) => ({ at, r: r.map((v) => v + margin), c: Math.cos(turn), s: Math.sin(turn), way: new Int8Array(n) }))
      .filter(({ at, r }) => { const far = Math.max(r[0], r[2]) + 3; for (let i = 0; i < n; i++) if (Math.hypot(p[i * 3] - at[0], p[i * 3 + 2] - at[2]) < far) return true; return false; });
    /** Wie weit muss Punkt i nach oben (1) oder nach hinten (-1), bis er frei ist? 0 = er ist es schon */
    const out = (o, i, way) => {
      const x = p[i * 3] - o.at[0], y = p[i * 3 + 1] - o.at[1], z = p[i * 3 + 2] - o.at[2], a = (x * o.c - z * o.s) / o.r[0], b = y / o.r[1], c = (x * o.s + z * o.c) / o.r[2], inside = a * a + b * b + c * c - 1;
      if (inside >= 0) return 0;
      const da = way > 0 ? 0 : o.s / o.r[0], db = way > 0 ? 1 / o.r[1] : 0, dc = way > 0 ? 0 : -o.c / o.r[2], q = da * da + db * db + dc * dc, h = a * da + b * db + c * dc;
      return (-h + Math.sqrt(h * h - q * inside)) / q;
    };
    /** Jedes Stück der Bahn entscheidet sich einmal für ganzes Hindernis: darüber hinweg oder dahinter vorbei, was der kürzere Umweg ist */
    const decide = (o) => {
      const inside = Array.from({ length: n }, (_, i) => out(o, i, 1) > 0);
      for (let i = 0; i < n; i++) if (inside[i] && !o.way[i]) {
        const run = [i];
        for (let k = 1; k < n && inside[near(i + k)] && !run.includes(near(i + k)); k++) run.push(near(i + k));
        for (let k = 1; k < n && inside[near(i - k)] && !run.includes(near(i - k)); k++) run.push(near(i - k));
        const known = run.map((k) => o.way[k]).find(Boolean), way = known ?? (this.over && o.r[1] < 12 || Math.max(...run.map((k) => out(o, k, 1))) <= Math.max(...run.map((k) => out(o, k, -1))) * 1.15 ? 1 : -1);
        for (const k of run) o.way[k] ||= way;
      }
    };
    const clear = () => { for (const o of blocks) { decide(o); for (let i = 0; i < n; i++) if (o.way[i]) { const by = out(o, i, o.way[i]); if (by > 0) p[i * 3 + (o.way[i] > 0 ? 1 : 2)] += by * o.way[i]; } } for (let i = 0; i < n; i++) p[i * 3 + 1] = Math.max(p[i * 3 + 1], floor[i]); };
    clear();
    for (let round = 0; round < 70; round++) {
      const old = p.slice();
      for (let i = loop ? 0 : 1; i < (loop ? n : n - 1); i++) for (let k = 0; k < 3; k++) { const j = i * 3 + k; p[j] += 0.5 * ((old[near(i - 1) * 3 + k] + old[near(i + 1) * 3 + k]) / 2 - old[j]) + 0.012 * (base[j] - old[j]); }
      clear();
    }
    this.gentle(p); this.goal = this.even(p);
    if (once || !this.now) { this.now = this.goal.slice(); this.t = 1; } else { this.from = this.now.slice(); this.t = 0; }
  }

  /** Kein Tier taucht wie ein Stein: Vor und hinter einem Hindernis steigt die Bahn so früh an, dass sie nirgends steiler wird als SLOPE */
  gentle(p) {
    const { count: n, loop } = this, SLOPE = 0.42, legs = loop ? n : n - 1, wide = Float64Array.from({ length: legs }, (_, i) => { const a = i * 3, b = ((i + 1) % n) * 3; return Math.hypot(p[b] - p[a], p[b + 2] - p[a + 2]) * SLOPE; });
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < legs; i++) { const b = ((i + 1) % n) * 3 + 1; p[b] = Math.max(p[b], p[i * 3 + 1] - wide[i]); }
      for (let i = legs - 1; i >= 0; i--) p[i * 3 + 1] = Math.max(p[i * 3 + 1], p[((i + 1) % n) * 3 + 1] - wide[i]);
    }
    for (let round = 0; round < 24; round++) {   // die Knicke rund, aber nie tiefer als nötig
      const old = Float64Array.from({ length: n }, (_, i) => p[i * 3 + 1]);
      for (let i = loop ? 0 : 1; i < legs; i++) p[i * 3 + 1] = Math.max(old[i], (old[(i - 1 + n) % n] + old[(i + 1) % n]) / 2);
    }
  }

  /** Verteilt die Punkte gleichmäßig: So schwimmt überall gleich schnell, auch auf dem Umweg */
  even(p) {
    const { count: n, loop } = this, legs = loop ? n : n - 1, far = [0], out = new Float32Array(n * 3);
    for (let i = 0; i < legs; i++) { const a = i * 3, b = ((i + 1) % n) * 3; far.push(far[i] + Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2])); }
    this.long = far[legs];
    for (let i = 0, k = 0; i < n; i++) {
      const s = this.long * i / legs;
      while (k < legs - 1 && far[k + 1] < s) k++;
      const t = (s - far[k]) / (far[k + 1] - far[k] || 1), a = k * 3, b = ((k + 1) % n) * 3;
      for (let j = 0; j < 3; j++) out[i * 3 + j] = p[a + j] + (p[b + j] - p[a + j]) * t;
    }
    return out;
  }

  /** Gleitet in ein paar Sekunden in die neue Lage */
  update(dt) {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / 4);
    const k = smoother(this.t), { now, from, goal } = this;
    for (let i = 0; i < now.length; i++) now[i] = from[i] + (goal[i] - from[i]) * k;
  }

  /** Punkt auf der Bahn, weich zwischen den Stützstellen */
  at(t, out = [0, 0, 0]) {
    const { count: n, loop, now } = this, f = loop ? (t - Math.floor(t)) * n : Math.min(1, Math.max(0, t)) * (n - 1), i = Math.min(Math.floor(f), loop ? n - 1 : n - 2), u = f - i, near = (k) => (loop ? (k + n) % n : Math.min(n - 1, Math.max(0, k))) * 3;
    const a = near(i - 1), b = near(i), c = near(i + 1), d = near(i + 2);
    for (let k = 0; k < 3; k++) { const p = now[a + k], q = now[b + k], r = now[c + k], s = now[d + k]; out[k] = q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p))); }
    return out;
  }
}
