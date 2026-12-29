const test = require('node:test');
const assert = require('node:assert');
const Plan = require('../src/core/plan');
const G = require('../src/core/giving');

test('la sadaqa apparaît les jours choisis, sans changer les jours passés', () => {
  const s = Plan.seedState();
  G.setDays(s, [5], '2030-01-01'); // mardi
  assert.equal(Plan.getTasks(s, '2030-01-04').length, 1);
  assert.equal(Plan.getTasks(s, '2030-01-07').length, 0);
  G.setDays(s, [1], '2030-01-08');
  assert.equal(Plan.getTasks(s, '2030-01-04').length, 1, 'vendredi passé gardé');
  assert.equal(Plan.getTasks(s, '2030-01-11').length, 0);
  assert.equal(Plan.getTasks(s, '2030-01-14').length, 1);
  G.setDays(s, [], '2030-01-15');
  assert.equal(Plan.getTasks(s, '2030-01-21').length, 0);
  assert.equal(Plan.getTasks(s, '2030-01-14').length, 1);
});
test('donner coche la tâche du jour, avec ou sans montant', () => {
  const s = Plan.seedState();
  G.setDays(s, [5], '2030-01-01');
  G.give(s, { date: '2030-01-04', amount: 0, note: 'un repas' });
  G.give(s, { date: '2030-01-05', amount: 5.555 });
  assert.ok(Plan.getTasks(s, '2030-01-04')[0].done);
  assert.deepEqual(s.giving.gifts.map((x) => x.amount), [null, 5.56]);
});
test('le bocal : total juste, jamais sous zéro, plein une seule fois', () => {
  const s = Plan.seedState(), g = G.addGoal(s, { title: 'Voyage', target: 10 });
  assert.equal(G.move(g, 0.1, 'x'), false); G.move(g, 0.2, 'x');
  assert.equal(G.saved(g), 0.3);
  G.move(g, -50, 'x'); assert.equal(G.saved(g), 0);
  assert.equal(G.move(g, 12, 'x'), true); assert.equal(G.move(g, 1, 'x'), false);
  assert.equal(G.pct(g), 1);
});
test('les anciennes données reçoivent le module, coupé', () => {
  assert.deepEqual(G.fix(undefined), { currency: '€', actId: null, gifts: [], goals: [] });
  assert.equal(Plan.defaultSettings().modules.giving, false);
});
test('chaque phrase enregistrée a son fichier, son sens, et une version pour chaque façon d’appeler', () => {
  const fs = require('fs'), path = require('path'), Haja = require('../src/core/haja');
  for (const call of Haja.CALLS) for (const kind of Object.keys(Haja.VOICED)) Haja.VOICED[kind].forEach((_, i) => {
    const s = Plan.seedState(); s.profile.name = 'Yasmine'; s.settings.haja.call = call;
    const v = Haja.voiced(kind, s, i);
    assert.ok(fs.statSync(path.join(__dirname, '../src/assets/voix', v.file)).size > 5000, v.file);
    assert.ok(v.sens && !/[{}]|Yasmine| {2}/.test(v.text), v.text);
  });
});
