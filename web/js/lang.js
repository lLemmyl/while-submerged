// Sprache der Oberfläche. Der Server erkennt sie und schickt sie beim Start mit.
let lang = navigator.language.startsWith('de') ? 'de' : 'en';

export const tr = (german, english) => (lang === 'de' ? german : english);
export const locale = () => tr('de-DE', 'en-US');

/** Stellt die Sprache ein und übersetzt die festen Texte aus index.html. */
export function setLanguage(value) {
  lang = value;
  document.documentElement.lang = lang;
  if (lang === 'de') return;
  for (const node of document.querySelectorAll('[data-en]')) node.textContent = node.dataset.en;
  for (const node of document.querySelectorAll('[data-en-label]')) {
    if (node.placeholder) node.placeholder = node.dataset.enLabel;
    node.setAttribute(node.hasAttribute('title') ? 'title' : 'aria-label', node.dataset.enLabel);
  }
}
