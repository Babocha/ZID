const test = require('node:test');
const assert = require('node:assert');
const Plan = require('../src/core/plan');
const Duaa = require('../src/core/duaa');
const { dueReminders } = require('../src/core/reminders');

const day = '2030-01-07'; // un lundi
const make = () => ({ ...Plan.seedState(), createdAt: '2030-01-01', onboarded: true });

test('une activité apparaît seulement les bons jours, à partir de son début', () => {
  const s = make();
  Plan.addActivity(s, { title: 'Sport', cat: 'sport', days: [1, 3] }, day);
  assert.equal(Plan.getTasks(s, day).length, 1);
  assert.equal(Plan.getTasks(s, '2030-01-08').length, 0);
  assert.equal(Plan.getTasks(s, '2030-01-09').length, 1);
  assert.equal(Plan.getTasks(s, '2030-01-02').length, 0);
});
test("modifier ou supprimer une activité ne change pas les jours passés", () => {
  const s = make();
  const a = Plan.addActivity(s, { title: 'Sport', cat: 'sport', days: [1] }, day);
  Plan.setDone(s, day, `ac-${a.id}`, true);
  Plan.editActivity(s, a.id, { title: 'Boxe', cat: 'sport', days: [2] }, '2030-01-14');
  assert.equal(Plan.getTasks(s, day)[0].title, 'Sport');
  assert.equal(Plan.getTasks(s, day)[0].done, true);
  assert.equal(Plan.getTasks(s, '2030-01-14').length, 0);
  assert.equal(Plan.getTasks(s, '2030-01-15')[0].title, 'Boxe');
  Plan.removeActivity(s, a.id, '2030-01-15');
  assert.equal(Plan.getTasks(s, '2030-01-15').length, 0);
  assert.equal(Plan.getTasks(s, day)[0].done, true);
});
test('la série compte les jours faits et saute les jours libres', () => {
  const s = make();
  const a = Plan.addActivity(s, { title: 'Sport', cat: 'sport', days: [1, 3] }, day);
  Plan.setDone(s, day, `ac-${a.id}`, true);
  Plan.setDone(s, '2030-01-09', `ac-${a.id}`, true);
  assert.equal(Plan.streak(s, '2030-01-10'), 2);
  assert.equal(Plan.streak(s, '2030-01-14'), 2);
  assert.equal(Plan.streak(s, '2030-01-15'), 0);
});
test('un objectif de défi devient une tâche le jour prévu', () => {
  const s = make();
  s.challenges.push({ id: 'c1', month: '2030-01', title: 'Défi', items: [], goal: { title: '10 km', date: day } });
  assert.equal(Plan.getTasks(s, day)[0].goal, true);
});
test('chaque moment a ses douaas, sans répétition avant la fin de la liste', () => {
  const at = (h, d = 7) => new Date(2030, 0, d, h);
  assert.deepEqual([3, 4, 10, 11, 16, 17, 21, 22].map((h) => Duaa.moment(at(h))), ['nuit', 'matin', 'matin', 'jour', 'jour', 'soir', 'soir', 'nuit']);
  for (const h of [8, 13, 19, 23]) {
    const n = Duaa.listFor(Duaa.moment(at(h))).length;
    assert.ok(n >= 5);
    assert.equal(new Set(Array.from({ length: n }, (_, i) => Duaa.pick(at(h), i).text)).size, n);
  }
  assert.equal(Duaa.pick(at(23)).text, Duaa.pick(at(2, 8)).text);
  assert.notEqual(Duaa.pick(at(12)).text, Duaa.pick(at(13)).text);
  assert.ok(Duaa.listFor('matin').every((d) => !/أَمْسَيْنَا وَأَمْسَى/.test(d.text)));
  assert.ok(Duaa.listFor('soir').every((d) => !/أَصْبَحْنَا وَأَصْبَحَ/.test(d.text)));
});
test('les rappels : rien avant la bienvenue, poids seulement si activé', () => {
  const s = make();
  s.settings.reminders.weighDay = 1;
  const now = new Date(2030, 0, 7, 12, 0);
  s.onboarded = false;
  assert.equal(dueReminders(now, s, {}).length, 0);
  s.onboarded = true;
  assert.equal(dueReminders(now, s, {}).length, 1);
  s.settings.modules.weight = true;
  assert.equal(dueReminders(now, s, {}).length, 2);
});

const Haja = require('../src/core/haja');
test('la Haja : des phrases propres, quel que soit le caractère, le moment et le prénom', () => {
  const seen = new Set();
  for (const call of Haja.CALLS) for (const tone of Haja.TONES) for (const name of ['Yasmine', '']) for (const kind of Object.keys(Haja.LINES)) for (let i = 0; i < 4; i++) {
    const s = make(); s.profile.name = name; Object.assign(s.settings.haja, { call, tone });
    const t = Haja.speak(kind, s, { task: 'Lire', left: 2, prayer: 'Asr dans 5 min' }, i).text;
    assert.ok(!/[{}]|undefined| {2}| ,|^[,. ]| a a /.test(t), t);
    if (name || call !== 'prenom') seen.add(`${call.padEnd(6)} ${kind.padEnd(8)} ${t}`);
  }
  if (process.env.VOIR) require('fs').writeFileSync('/tmp/phrases.txt', [...seen].join('\n'));
});
test('la Haja suit la journée', () => {
  const s = make(), at = (h) => new Date(2030, 0, 7, h), a = { title: 'Sport' }, b = { title: 'Lire' };
  const kind = (h, tasks, o = {}) => Haja.now({ state: s, date: at(h), tasks, next: tasks.find((t) => !t.done), ...o }).kind;
  assert.equal(kind(9, [a, b]), 'matin');
  assert.equal(kind(14, [a, b]), 'journee');
  assert.equal(kind(17, [a, b]), 'attend');
  assert.equal(kind(17, [{ ...a, done: true }, b]), 'suite');
  assert.equal(kind(21, [a, b]), 'soir');
  assert.equal(kind(23, [a, b]), 'nuit');
  assert.equal(kind(23, [{ ...a, done: true }]), 'fini');
  assert.equal(kind(10, []), 'libre');
  assert.equal(kind(10, [], { empty: true }), 'vide');
  assert.equal(kind(14, [a], { prayer: { fr: 'Asr', minutes: 10 } }), 'priere');
});
