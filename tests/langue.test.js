const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const I18n = require('../src/core/i18n');
const EN = require('../src/core/en');
const Plan = require('../src/core/plan');
const Haja = require('../src/core/haja');
const Duaa = require('../src/core/duaa');
const Pr = require('../src/core/prayer');

const root = path.join(__dirname, '..');
const files = ['main.js', ...['core', 'main', 'renderer'].flatMap((d) => fs.readdirSync(path.join(root, 'src', d)).filter((f) => /\.(js|html)$/.test(f) && !['en.js', 'i18n.js'].includes(f)).map((f) => `src/${d}/${f}`))];
const inEnglish = (fn) => { I18n.set('en'); try { return fn(); } finally { I18n.set('fr'); } };

test('chaque texte du code a sa traduction anglaise, avec les mêmes {0}', () => {
  const missing = [];
  let n = 0;
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    const keys = f.endsWith('.html') ? [...src.matchAll(/data-t(?:-title|-ph)?="([^"]+)"/g)].map((m) => m[1])
      : [...src.matchAll(/\btr\((?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)].map((m) => m[1] ?? m[2]);
    for (const k of keys) {
      n++;
      if (EN[k] === undefined) { missing.push(`${f} : ${k}`); continue; }
      for (const v of EN[k].match(/\{\d\}/g) || []) assert.ok(k.includes(v), k);
    }
  }
  assert.ok(n > 400, `${n} textes trouvés`);
  assert.deepEqual(missing, []);
});
test('le français reste le même, l’anglais change dates, catégories et prières', () => {
  assert.equal(Plan.fmtLong('2030-01-01'), 'Mardi 1er janvier');
  assert.equal(Plan.CATEGORIES.lecture.label, 'Lecture');
  inEnglish(() => {
    assert.equal(Plan.fmtLong('2030-01-01'), 'Tuesday 1 January');
    assert.equal(Plan.CATEGORIES.lecture.label, 'Reading');
    assert.equal(Pr.NAMES[1].fr, 'Sunrise');
  });
});
test('la Haja parle anglais, avec des phrases propres', () => inEnglish(() => {
  assert.deepEqual(Object.keys(Haja.LINES_EN), Object.keys(Haja.LINES));
  for (const call of Haja.CALLS) for (const tone of Haja.TONES) for (const name of ['Yasmine', '']) for (const kind of Object.keys(Haja.LINES)) for (let i = 0; i < 4; i++) {
    const s = Plan.seedState(); s.profile.name = name; Object.assign(s.settings.haja, { call, tone });
    const t = Haja.speak(kind, s, { task: 'Read', left: 2, prayer: 'Asr in 5 min' }, i).text;
    assert.ok(!/[{}]|undefined| {2}| [,!?.]|^[,. ]| a a |[àâéèêç]|\b(tu|je|et|la|il)\b/i.test(t), t);
  }
}));
test('chaque douaa a un sens en français et en anglais, même texte arabe', () => {
  assert.ok(Duaa.LIST.every((d) => d.fr && d.en && d.text));
  const at = new Date(2030, 0, 7, 12), fr = Duaa.pick(at), en = inEnglish(() => Duaa.pick(at));
  assert.equal(fr.text, en.text);
  assert.equal(en.sens, en.en);
  inEnglish(() => { for (const d of Duaa.LIST) if (d.when === 'jour') assert.ok(EN[d.theme], d.theme); });
});
test('une langue inconnue devient le français', () => assert.equal(I18n.fix('xx'), 'fr'));
test('aucune fenêtre grise de Windows : confirm() et alert() sont interdits', () => {
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../src/renderer');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const code = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/\b(confirm|alert)\(/.test(code), f);
  }
});
