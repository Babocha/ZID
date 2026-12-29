/*
 * ZID — les nouveautés de chaque version, la plus récente en premier.
 * À remplir à chaque nouvelle version, en français et en anglais, avec des phrases courtes.
 * Le même texte sert dans l'appli (bouton de mise à jour, Réglages) et sur la page Releases de GitHub.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Nouveautes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LIST = [
    { version: '1.3.0',
      fr: ['Un bouton apparaît quand une nouvelle version de ZID est prête, avec ses nouveautés.',
        'Mmi Lhaja te parle en darija quand tu finis ta journée, quand tu donnes et quand tu épargnes.',
        'Le module Sadaqa et épargne.',
        'L’appli existe en français et en anglais.'],
      en: ['A button appears when a new version of ZID is ready, with what’s new.',
        'Mmi Lhaja talks to you in Darija when you finish your day, give or save.',
        'The Sadaqa and savings module.',
        'The app is available in French and English.'] },
  ];
  const TITLES = { fr: 'Français', en: 'English' };
  const of = (version) => LIST.find((x) => x.version === version) || null;
  // Le texte publié avec une version : un titre par langue, puis une liste
  const toText = (x) => Object.keys(TITLES).map((l) => `## ${TITLES[l]}\n\n${x[l].map((s) => `- ${s}`).join('\n')}`).join('\n\n') + '\n';
  // L'inverse : retrouver les listes dans le texte reçu avec une mise à jour
  function fromText(text) {
    const out = { fr: [], en: [] };
    let lang = null;
    for (const line of String(text || '').split(/\r?\n/)) {
      const h = line.match(/^##\s+(.+?)\s*$/);
      if (h) { lang = Object.keys(TITLES).find((l) => TITLES[l] === h[1]) || null; continue; }
      const m = lang && line.match(/^-\s+(.+?)\s*$/);
      if (m && out[lang].length < 12) out[lang].push(m[1].slice(0, 300));
    }
    return out;
  }
  return { LIST, of, toText, fromText };
});
