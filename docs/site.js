// Die Szenen bewegen sich, sobald man zu ihnen kommt. Geht das nicht oder ist es nicht erwünscht, stehen dort einfach die Bilder.
const less = matchMedia('(prefers-reduced-motion: reduce)'), button = document.querySelector('#still'), films = [];
let still = false;

/** near: gleich zu sehen, also laden. seen: zu sehen, also abspielen */
const near = new IntersectionObserver((list) => { for (const { target, isIntersecting } of list) if (isIntersecting) { near.unobserve(target); target.src = target.dataset.src; } }, { rootMargin: '400px 0px' });
const seen = new IntersectionObserver((list) => {
  for (const { target, intersectionRatio: part } of list) {
    target.seen = part >= 0.3;
    if (!part && target.currentTime) target.currentTime = 0;   // Wer zurückkommt, sieht die Szene wieder von vorn
    roll(target);
  }
}, { threshold: [0, 0.3] });

function roll(film) {
  if (still || !film.seen) film.pause();
  else film.play().catch((problem) => { if (problem.name === 'NotAllowedError') drop(film); });   // etwa im Stromsparmodus
  offer();
}
/** Der Knopf ist nur da, solange sich etwas bewegt. Sonst läge er über dem Text */
function offer() { button.hidden = !films.some((film) => film.seen); }
function drop(film) {
  near.unobserve(film); seen.unobserve(film); film.remove();
  films.splice(films.indexOf(film), 1);
  offer();
}
function start() {
  if (less.matches || navigator.connection?.saveData) return;
  for (const shot of document.querySelectorAll('[data-film]')) {
    const film = document.createElement('video'), { film: src, first } = shot.dataset;
    Object.assign(film, { muted: true, playsInline: true, loop: true, preload: 'auto', disablePictureInPicture: true, onerror: () => drop(film) });
    film.setAttribute('aria-hidden', 'true');
    film.dataset.src = src;
    if (first) film.poster = first;
    shot.append(film); films.push(film); near.observe(film); seen.observe(film);
  }
}
button.onclick = () => {
  still = !still;
  button.classList.toggle('on', still);
  button.title = button.ariaLabel = still ? button.dataset.goLabel : button.dataset.stopLabel;
  films.forEach(roll);
};
less.onchange = () => { for (const film of [...films]) drop(film); start(); };
start();

// ---------------------------------------------------------------- Einmal scrollen: eine ganze Szene weiter
const root = document.documentElement, parts = [...document.querySelectorAll('main > section')], TIME = 750, REST = 140, EDGE = 4;
let moving = false, last = 0, strength = 0;
/** Rastet die Seite ein? Nicht bei „Weniger Bewegung“ und nicht in sehr flachen Fenstern, siehe site.css */
const snaps = () => getComputedStyle(root).scrollSnapType.startsWith('y');

/** Wohin es in diese Richtung geht. null: In einem Abschnitt, der höher ist als das Fenster, geht es erst einmal normal weiter */
function next(way) {
  const high = innerHeight, boxes = parts.map((part) => part.getBoundingClientRect()), now = Math.max(0, boxes.findLastIndex(({ top }) => top <= high / 2)), box = boxes[now];
  if (way > 0 ? box.bottom - high > EDGE : box.top < -EDGE) return null;
  const goal = boxes[now + way];
  if (!goal) return null;
  return scrollY + (way > 0 ? goal.top : Math.max(goal.top, goal.bottom - high));
}
function glide(goal) {
  const from = scrollY, begin = performance.now();
  moving = true;
  root.style.scrollSnapType = 'none';   // sonst zöge das Einrasten unterwegs dagegen
  requestAnimationFrame(function step(now) {
    const t = Math.min(1, Math.max(0, now - begin) / TIME), ease = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    scrollTo({ top: from + (goal - from) * ease, behavior: 'instant' });
    if (t < 1) return requestAnimationFrame(step);
    root.style.scrollSnapType = '';
    moving = false;
  });
}
addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY || !snaps() && !moving) return;
  // Ein Touchpad schickt nach dem Wischen noch lange Schwung hinterher. Der zählt nicht als neues Scrollen, ein neuer Ruck schon
  const now = performance.now(), power = Math.abs(e.deltaY), wheel = e.deltaMode || power >= 100, fresh = now - last > REST || wheel || power > strength * 1.4 + 4;
  last = now; strength = power;
  if (moving) return e.preventDefault();
  const goal = next(Math.sign(e.deltaY));
  if (goal === null) return;
  e.preventDefault();
  if (fresh) glide(goal);
}, { passive: false });
addEventListener('keydown', (e) => {
  const way = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (!way || e.ctrlKey || e.altKey || e.metaKey || e.key === ' ' && e.target.closest?.('a, button') || !snaps() && !moving) return;
  const goal = moving ? null : next(way);
  if (goal !== null || moving) e.preventDefault();
  if (goal !== null) glide(goal);
});
document.querySelector('.down').onclick = (e) => { if (snaps() && !moving) { e.preventDefault(); glide(next(1) ?? scrollY + innerHeight); } };

// ---------------------------------------------------------------- Der Knopf lädt gleich die neueste Fassung
// Antwortet GitHub nicht oder läuft dieses Skript nicht, führt der Knopf wie bisher auf die Seite mit den Dateien.
const HOME = 'https://github.com/lLemmyl/while-submerged/releases/download/';
fetch('https://api.github.com/repos/lLemmyl/while-submerged/releases/latest', { signal: AbortSignal.timeout(8000), credentials: 'omit', referrerPolicy: 'no-referrer' })
  .then((answer) => (answer.ok ? answer.json() : Promise.reject(answer.status)))
  .then(({ tag_name: tag, assets }) => {
    const setup = assets.find(({ name }) => /-Windows-Setup\.exe$/.test(name));
    if (!setup?.browser_download_url.startsWith(HOME)) return;
    for (const line of document.querySelectorAll('.release')) {
      const text = line.querySelector('span');
      text.textContent = line.dataset.facts.replace('{version}', tag.replace(/^v/, '')).replace('{size}', Math.round(setup.size / 1048576));
      line.hidden = false;
    }
    for (const key of document.querySelectorAll('a.key')) {
      key.href = setup.browser_download_url;
      key.addEventListener('click', () => { const line = key.parentElement.querySelector('.release'); line.firstElementChild.textContent = line.dataset.runs; });
    }
    for (const step of document.querySelectorAll('[data-direct]')) step.textContent = step.dataset.direct;
  })
  .catch(() => {});
