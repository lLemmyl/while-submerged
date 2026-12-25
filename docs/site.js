// Die Szenen bewegen sich, sobald man zu ihnen kommt. Geht das nicht oder ist es nicht erwünscht, stehen dort einfach die Bilder.
const less = matchMedia('(prefers-reduced-motion: reduce)'), button = document.querySelector('#still'), films = [];
let still = false;

/** near: gleich zu sehen, also laden. seen: zu sehen, also abspielen */
const near = new IntersectionObserver((list) => { for (const { target, isIntersecting } of list) if (isIntersecting) { near.unobserve(target); target.src = target.dataset.src; } }, { rootMargin: '400px 0px' });
const seen = new IntersectionObserver((list) => { for (const { target, isIntersecting } of list) { target.seen = isIntersecting; roll(target); } }, { threshold: 0.3 });

function roll(film) {
  film.hidden = still && !film.loop;   // angehalten steht dort das letzte Bild der Szene
  if (still || !film.seen) film.pause();
  else if (!film.ended) film.play().catch((problem) => { if (problem.name === 'NotAllowedError') drop(film); });   // etwa im Stromsparmodus
  offer();
}
/** Der Knopf ist nur da, solange sich etwas bewegt. Sonst läge er über dem Text */
function offer() { button.hidden = !films.some((film) => film.seen && (still || !film.ended)); }
function drop(film) {
  near.unobserve(film); seen.unobserve(film); film.remove();
  films.splice(films.indexOf(film), 1);
  offer();
}
function start() {
  if (less.matches || navigator.connection?.saveData) return;
  for (const shot of document.querySelectorAll('[data-film]')) {
    const film = document.createElement('video'), { film: src, first, loop } = shot.dataset;
    Object.assign(film, { muted: true, playsInline: true, loop: loop !== undefined, preload: 'auto', disablePictureInPicture: true, onerror: () => drop(film), onended: offer });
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
