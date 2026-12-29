/*
 * ZID — le "cerveau" de l'application.
 * Ce fichier sait, pour n'importe quel jour, quelles tâches il faut faire et dans quel ordre.
 * Il est partagé entre la fenêtre (affichage) et le programme principal (rappels),
 * et il ne dépend de rien d'autre : il pourra servir tel quel pour une future version iPhone.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./i18n'));
  else root.Plan = factory(root.I18n);
})(typeof self !== 'undefined' ? self : this, function (I18n) {
  'use strict';
  const { tr } = I18n;

  /* ---------- Dates (toujours en heure locale, format "AAAA-MM-JJ") ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
  const dow = (k) => parse(k).getDay(); // 0 = dimanche
  const todayKey = () => key(new Date());
  const mondayOf = (k) => addDays(k, -((dow(k) + 6) % 7));
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const inRange = (k, a, b) => k >= a && k <= b;

  const FR = { DAYS: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    DAYS_SHORT: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'],
    MONTHS: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    MONTHS_SHORT: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'] };
  const ENG = { DAYS: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    DAYS_SHORT: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    MONTHS: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    MONTHS_SHORT: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  const cal = () => (I18n.en ? ENG : FR);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const dayNum = (n) => (n === 1 && !I18n.en ? '1er' : String(n));
  const fmtLong = (k) => { const d = parse(k); return cap(`${cal().DAYS[d.getDay()]} ${dayNum(d.getDate())} ${cal().MONTHS[d.getMonth()]}`); };
  const fmtShort = (k) => { const d = parse(k); return `${cal().DAYS_SHORT[d.getDay()]} ${dayNum(d.getDate())} ${cal().MONTHS_SHORT[d.getMonth()]}`; };
  const fmtTiny = (k) => { const d = parse(k); return `${dayNum(d.getDate())} ${cal().MONTHS_SHORT[d.getMonth()]}`; };
  const fmtDayMonth = (k) => { const d = parse(k); return `${dayNum(d.getDate())} ${cal().MONTHS[d.getMonth()]}`; };
  const fmtMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return cap(`${cal().MONTHS[m - 1]} ${y}`); };

  /* ---------- Catégories ---------- */
  const CATEGORIES = {
    sport:   { get label() { return tr('Sport'); } },
    cardio:  { get label() { return tr('Marche et course'); } },
    etude:   { get label() { return tr('Études'); } },
    travail: { get label() { return tr('Travail'); } },
    lecture: { get label() { return tr('Lecture'); } },
    coran:   { get label() { return tr('Coran'); } },
    maison:  { get label() { return tr('Maison'); } },
    sante:   { get label() { return tr('Santé'); } },
    autre:   { get label() { return tr('Autre'); } },
  };
  const ORDER = Object.keys(CATEGORIES);

  /* ---------- La semaine type ----------
   * Une activité = { id, from, end, days, cat, title, detail, reps, km, minutes, old }
   * « from » : premier jour où elle compte. « end » : dernier jour (null = sans fin).
   * « old » : les anciennes versions, pour que modifier une activité ne change pas les jours passés.
   */
  const ACT_FIELDS = ['title', 'detail', 'cat', 'days', 'reps', 'km', 'minutes'];
  const versionAt = (a, k) => (k >= a.from ? a : (a.old || []).find((v) => k >= v.from && k <= v.end)) || null;
  const liveActivities = (state) => (state.activities || []).filter((a) => !a.end);

  function addActivity(state, v, from = todayKey()) {
    const a = { id: uid(), from, end: null, old: [] };
    ACT_FIELDS.forEach((f) => { a[f] = v[f]; });
    state.activities.push(a);
    return a;
  }
  function editActivity(state, id, v, today = todayKey()) {
    const a = state.activities.find((x) => x.id === id);
    if (!a) return;
    if (a.from < today) {
      const past = { from: a.from, end: addDays(today, -1) };
      ACT_FIELDS.forEach((f) => { past[f] = a[f]; });
      a.old = [...(a.old || []), past];
      a.from = today;
    }
    ACT_FIELDS.forEach((f) => { a[f] = v[f]; });
  }
  // On arrête l'activité à partir d'aujourd'hui ; les jours passés restent dans la progression.
  function removeActivity(state, id, today = todayKey()) {
    const a = state.activities.find((x) => x.id === id);
    if (!a) return;
    if (a.from >= today && !(a.old || []).length) state.activities = state.activities.filter((x) => x !== a);
    else a.end = addDays(today, -1);
  }
  function moveActivity(state, id, dir) {
    const live = liveActivities(state), i = live.findIndex((a) => a.id === id), other = live[i + dir];
    if (i < 0 || !other) return;
    const l = state.activities, x = l.indexOf(live[i]), y = l.indexOf(other);
    [l[x], l[y]] = [l[y], l[x]];
  }

  /* ---------- Les objectifs (la date finale d'un défi) ---------- */
  const goals = (state) => (state.challenges || []).filter((c) => c.goal && c.goal.date && c.goal.title)
    .map((c) => ({ date: c.goal.date, title: c.goal.title, taskId: `goal-${c.id}`, challenge: c.title }))
    .sort((a, b) => a.date.localeCompare(b.date));

  /* ---------- Les tâches "prévues" d'un jour (avant les modifications) ---------- */
  function baseTasks(k, state) {
    const tasks = [];
    const wd = dow(k);
    for (const a of state.activities || []) {
      if (a.end && k > a.end) continue;
      const v = versionAt(a, k);
      if (!v || !(v.days || []).includes(wd)) continue;
      tasks.push({ id: `ac-${a.id}`, cat: v.cat || 'autre', title: v.title, detail: v.detail || '', reps: v.reps, km: v.km, minutes: v.minutes });
    }
    for (const ch of state.challenges || []) {
      for (const it of ch.items || []) {
        if ((it.dates || []).includes(k)) {
          tasks.push({ id: `ch-${it.id}`, cat: it.cat || 'autre', title: it.title, detail: it.detail || ch.title,
            reps: it.reps || undefined, km: it.km || undefined, challenge: ch.title });
        }
      }
    }
    for (const g of goals(state)) if (g.date === k) tasks.push({ id: g.taskId, cat: 'autre', title: g.title, detail: tr('Objectif du défi · {0}', g.challenge), goal: true });
    return tasks;
  }

  /* ---------- Les tâches réelles d'un jour (avec tes ajouts, modifs et décalages) ---------- */
  function dayData(state, k) { return (state.days && state.days[k]) || {}; }

  function getTasks(state, k) {
    const dd = dayData(state, k);
    const removed = dd.removed || {}, moved = dd.moved || {}, edits = dd.edits || {};
    let list = baseTasks(k, state).filter((t) => !removed[t.id] && !moved[t.id]);
    list = list.concat((dd.added || []).map((t) => ({ ...t, added: true })));
    list = list.map((t) => {
      const e = edits[t.id];
      const out = e ? { ...t, ...e } : { ...t };
      out.done = !!(dd.done && dd.done[t.id]);
      out.value = dd.values ? dd.values[t.id] : undefined;
      return out;
    });
    return list;
  }

  /* ---------- Modifications ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function ensureDay(state, k) {
    state.days = state.days || {};
    state.days[k] = state.days[k] || {};
    return state.days[k];
  }
  function setDone(state, k, id, done, value) {
    const dd = ensureDay(state, k);
    dd.done = dd.done || {};
    if (done) dd.done[id] = true; else delete dd.done[id];
    if (value !== undefined) { dd.values = dd.values || {}; dd.values[id] = value; }
  }
  function addTask(state, k, task) {
    const dd = ensureDay(state, k);
    dd.added = dd.added || [];
    const t = { id: 'a' + uid(), cat: task.cat || 'autre', title: task.title, detail: task.detail || '' };
    ['reps', 'km', 'minutes', 'movedFrom', 'session', 'goal', 'needsValue', 'unit'].forEach((f) => { if (task[f] !== undefined) t[f] = task[f]; });
    dd.added.push(t);
    return t;
  }
  function editTask(state, k, id, changes) {
    const dd = ensureDay(state, k);
    const added = (dd.added || []).find((t) => t.id === id);
    if (added) { Object.assign(added, changes); return; }
    dd.edits = dd.edits || {};
    dd.edits[id] = { ...(dd.edits[id] || {}), ...changes };
  }
  function removeTask(state, k, id) {
    const dd = ensureDay(state, k);
    const i = (dd.added || []).findIndex((t) => t.id === id);
    if (i >= 0) dd.added.splice(i, 1);
    else { dd.removed = dd.removed || {}; dd.removed[id] = true; }
    if (dd.done) delete dd.done[id];
  }
  function moveTask(state, from, id, to) {
    if (from === to) return;
    const task = getTasks(state, from).find((t) => t.id === id);
    if (!task) return;
    const dd = ensureDay(state, from);
    const i = (dd.added || []).findIndex((t) => t.id === id);
    if (i >= 0) dd.added.splice(i, 1);
    else { dd.moved = dd.moved || {}; dd.moved[id] = to; }
    if (dd.done) delete dd.done[id];
    const copy = { ...task };
    delete copy.done; delete copy.value; delete copy.added; delete copy.id;
    copy.movedFrom = task.movedFrom || from;
    addTask(state, to, copy);
  }
  function restoreDay(state, k) {
    const dd = ensureDay(state, k);
    delete dd.removed; delete dd.edits;
  }

  /* ---------- Statistiques ---------- */
  function computeStats(state, from, to) {
    const cats = {};
    ORDER.forEach((c) => (cats[c] = { planned: 0, done: 0 }));
    const totals = { planned: 0, done: 0, reps: 0, km: 0, minutes: 0 };
    for (let k = from; k <= to; k = addDays(k, 1)) {
      for (const t of getTasks(state, k)) {
        const c = cats[t.cat] || cats.autre;
        c.planned++; totals.planned++;
        if (!t.done) continue;
        c.done++; totals.done++;
        totals.reps += Number(t.reps) || 0;
        totals.km += Number(t.km) || 0;
        totals.minutes += Number(t.minutes) || 0;
      }
    }
    return { cats, totals };
  }
  // Jours d'affilée avec au moins une tâche faite. Un jour sans rien de prévu ne casse pas la série,
  // et aujourd'hui ne la casse pas non plus tant que la journée n'est pas finie.
  function streak(state, today = todayKey()) {
    let n = 0;
    for (let k = today; k >= state.createdAt; k = addDays(k, -1)) {
      const tasks = getTasks(state, k);
      if (tasks.some((t) => t.done)) n++;
      else if (tasks.length && k !== today) break;
    }
    return n;
  }

  /* ---------- Données de départ ---------- */
  function defaultSettings() {
    return {
      lang: 'fr',                 // 'fr' | 'en', choisi au premier écran
      theme: 'system',            // 'system' | 'light' | 'dark'
      autostart: false,           // proposé dans l'écran de bienvenue
      startOpen: true,            // au démarrage du PC : ouvrir la fenêtre (sinon rester près de l'horloge)
      modules: { prayers: false, duaa: false, weight: false, giving: false }, // choisis dans l'écran de bienvenue
      haja: { on: true, name: 'Mmi Lhaja', call: 'prenom', tone: 'taquine' }, // voir src/core/haja.js
      fx: { anim: true, sound: true, voice: true }, // petites animations et sons, voir src/renderer/fete.js
      shutdown: { at: null, daily: false, time: '23:30', action: 'off', warn: 5, skip: null, id: null }, // arrêt programmé du PC
      reminders: { enabled: true, daily: '09:00', evening: '21:00', weighDay: 0, weighTime: '10:00' },
    };
  }
  function seedState() {
    return { version: 1, app: 'zid', createdAt: todayKey(), onboarded: false, profile: { name: '' }, settings: defaultSettings(),
      activities: [], days: {}, weights: [], challenges: [], notes: [], events: [], giving: { currency: '€', actId: null, gifts: [], goals: [] } }; // giving : voir src/core/giving.js
  }

  return {
    // dates
    key, parse, addDays, dow, todayKey, mondayOf, diffDays, inRange, pad,
    get DAYS() { return cal().DAYS; }, get DAYS_SHORT() { return cal().DAYS_SHORT; }, get MONTHS() { return cal().MONTHS; }, get MONTHS_SHORT() { return cal().MONTHS_SHORT; }, fmtLong, fmtShort, fmtTiny, fmtDayMonth, fmtMonth, cap,
    // semaine type
    CATEGORIES, ORDER, goals, liveActivities, addActivity, editActivity, removeActivity, moveActivity,
    // tâches
    getTasks, setDone, addTask, editTask, removeTask, moveTask, restoreDay, uid,
    // stats & données
    computeStats, streak, defaultSettings, seedState,
  };
});
