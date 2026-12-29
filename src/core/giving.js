/*
 * ZID — le module « Sadaqa et épargne ».
 * La sadaqa est une activité de la semaine type : elle suit donc les mêmes règles (les jours passés ne changent pas).
 * Pas de score ni de série ici, exprès. Les montants sont notés à la main et restent sur le PC.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plan'), require('./i18n'));
  else root.Giving = factory(root.Plan, root.I18n);
})(typeof self !== 'undefined' ? self : this, function (Plan, I18n) {
  'use strict';
  const { tr } = I18n;
  const CURRENCIES = ['€', 'DH', '$', '£'];
  const cents = (n) => Math.round(Number(n) * 100) / 100;

  function fix(g) {
    const s = { currency: '€', actId: null, gifts: [], goals: [], ...(g && typeof g === 'object' ? g : {}) };
    if (!CURRENCIES.includes(s.currency)) s.currency = '€';
    if (!Array.isArray(s.gifts)) s.gifts = [];
    s.goals = (Array.isArray(s.goals) ? s.goals : []).map((x) => ({ ...x, moves: Array.isArray(x.moves) ? x.moves : [] }));
    return s;
  }

  /* ---------- Sadaqa ---------- */
  const activity = (state) => Plan.liveActivities(state).find((a) => a.id === state.giving.actId) || null;
  const days = (state) => { const a = activity(state); return a ? a.days : []; };
  function setDays(state, list, today) {
    const a = activity(state);
    if (!list.length) { if (a) Plan.removeActivity(state, a.id, today); state.giving.actId = null; return; }
    if (a) Plan.editActivity(state, a.id, { ...a, days: list }, today);
    else state.giving.actId = Plan.addActivity(state, { title: tr('Sadaqa'), detail: tr('Un sourire, un repas, un peu d’argent…'), cat: 'autre', days: list }, today).id;
  }
  // Donner coche aussi la tâche du jour, si elle est prévue
  function give(state, { date, amount, note }) {
    state.giving.gifts.push({ id: 's' + Plan.uid(), date, amount: amount > 0 ? cents(amount) : null, note: note || '' });
    const t = Plan.getTasks(state, date).find((x) => x.id === `ac-${state.giving.actId}`);
    if (t && !t.done) Plan.setDone(state, date, t.id, true);
  }

  /* ---------- Épargne ---------- */
  const saved = (goal) => cents(goal.moves.reduce((n, m) => n + m.amount, 0));
  const pct = (goal) => (goal.target > 0 ? Math.max(0, Math.min(1, saved(goal) / goal.target)) : 0);
  function addGoal(state, { title, target }) {
    const g = { id: 'e' + Plan.uid(), title, target: cents(target), moves: [] };
    state.giving.goals.push(g);
    return g;
  }
  // amount négatif = on reprend de l'argent. Renvoie true si l'objectif vient d'être atteint.
  function move(goal, amount, date) {
    const before = pct(goal);
    const a = Math.max(cents(amount), -saved(goal));
    if (!a) return false;
    goal.moves.push({ id: 'm' + Plan.uid(), date, amount: a });
    return before < 1 && pct(goal) >= 1;
  }

  return { CURRENCIES, fix, activity, days, setDays, give, saved, pct, addGoal, move };
});
