/*
 * ZID — la langue de l'appli : français ('fr') ou anglais ('en').
 * Dans le code, chaque texte est écrit en français : tr('Ajouter une tâche'), tr('Dans {0} jours', n).
 * L'anglais est dans en.js. Un test vérifie qu'aucun texte n'y manque.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./en'));
  else { root.I18n = factory(root.EN); root.tr = root.I18n.tr; root.I18n.set(new URLSearchParams(location.search).get('lang')); }
})(typeof self !== 'undefined' ? self : this, function (EN) {
  'use strict';

  const LANGS = ['fr', 'en'];
  const I18n = {
    LANGS, lang: 'fr',
    fix: (l) => (LANGS.includes(l) ? l : 'fr'),
    set(l) { I18n.lang = I18n.fix(l); },
    get en() { return I18n.lang === 'en'; },
    tr(fr, ...v) {
      const s = I18n.en && EN[fr] !== undefined ? EN[fr] : fr;
      return v.length ? s.replace(/\{(\d)\}/g, (_, i) => (v[i] == null ? '' : v[i])) : s;
    },
    // « 2 tâches », « 0 notes » : l'anglais met le pluriel aussi pour zéro
    pl: (n) => ((I18n.en ? n !== 1 : n > 1) ? 's' : ''),
    dec: (n) => (I18n.en ? String(n) : String(n).replace('.', ',')),
    // Textes écrits directement dans les pages HTML
    paint(doc) {
      doc.documentElement.lang = I18n.lang;
      doc.querySelectorAll('[data-t]').forEach((el) => { el.textContent = I18n.tr(el.dataset.t); });
      doc.querySelectorAll('[data-t-title]').forEach((el) => { el.title = I18n.tr(el.dataset.tTitle); });
      doc.querySelectorAll('[data-t-ph]').forEach((el) => { el.placeholder = I18n.tr(el.dataset.tPh); });
    },
  };
  return I18n;
});
