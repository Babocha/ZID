/*
 * ZID — décide QUAND envoyer un rappel et QUOI y écrire.
 * Ce fichier ne sait pas COMMENT le rappel est envoyé (Windows, iPhone…) :
 * c'est le rôle des "canaux" dans src/notifiers/. Pour ajouter l'iPhone plus tard,
 * il suffira d'ajouter un canal, sans toucher à ce fichier.
 */
const { tr } = require('./i18n');
const Plan = require('./plan');
const Notes = require('./notes');
const Haja = require('./haja');

const toMin = (hhmm) => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return h * 60 + (m || 0); };

function listLines(tasks, max = 6) {
  const lines = tasks.slice(0, max).map((t, i) => `${i + 1}. ${t.title}`);
  if (tasks.length > max) lines.push(tr('… et {0} de plus', tasks.length - max));
  return lines.join('\n');
}

/**
 * Renvoie la liste des rappels à envoyer maintenant.
 * @param {Date} now
 * @param {object} state  toutes les données
 * @param {object} fired  rappels déjà envoyés { "daily:2026-12-20": true, ... }
 */
function dueReminders(now, state, fired) {
  const r = (state.settings && state.settings.reminders) || Plan.defaultSettings().reminders;
  if (!r.enabled || !state.onboarded) return [];
  const today = Plan.key(now);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const tasks = Plan.getTasks(state, today);
  const left = tasks.filter((t) => !t.done);
  const out = [];
  const haja = Haja.fix(state.settings.haja);
  const say = (praise) => Haja.now({ state, date: now, tasks, next: left[0], praise, empty: false }).text;

  // Les événements du calendrier du jour (rendez-vous, etc.)
  const events = (state.events || []).filter((e) => e.date === today)
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const eventsLine = events.length ? '\n' + tr('Agenda :') + ' ' + events.map((e) => (e.time ? `${e.time} ` : '') + e.title).join(' · ') : '';

  // 1) Le rappel du jour (envoyé aussi en rattrapage si le PC est allumé plus tard, avant le rappel du soir)
  if (!fired[`daily:${today}`] && minutes >= toMin(r.daily) && minutes < toMin(r.evening)) {
    out.push({
      key: `daily:${today}`,
      face: haja.on,
      title: haja.on ? haja.name : state.profile && state.profile.name ? tr("{0}, voici ce que tu as à faire aujourd'hui", state.profile.name) : tr("Voici ce que tu as à faire aujourd'hui"),
      body: (haja.on ? say() + (left.length > 1 ? `\n${listLines(left)}` : '') : !tasks.length ? tr('Journée libre : repose-toi.')
        : !left.length ? tr('Tout est déjà fait. Bravo !')
        : listLines(left) + '\n' + tr('Fatigué ? Fais au moins les deux premières.')) + eventsLine,
    });
  }

  // 2) Le rappel du soir, seulement s'il reste quelque chose
  if (!fired[`evening:${today}`] && minutes >= toMin(r.evening) && left.length) {
    out.push({
      key: `evening:${today}`,
      face: haja.on,
      title: haja.on ? haja.name : left.length === 1 ? tr('Il te reste 1 tâche') : tr('Il te reste {0} tâches', left.length),
      body: (haja.on ? `${say()}\n` : '') + listLines(left),
    });
  }

  // 3) Le rappel du poids (par défaut le dimanche), si le module Poids est activé
  const weighedToday = (state.weights || []).some((w) => w.date === today);
  if (state.settings.modules.weight && !fired[`weight:${today}`] && now.getDay() === Number(r.weighDay) && minutes >= toMin(r.weighTime) && !weighedToday) {
    out.push({ key: `weight:${today}`, title: tr('Pense à noter ton poids'), body: tr('Ouvre Progression, onglet Poids, et note ton poids du jour.'), view: 'weight' });
  }
  // 4) Les rappels posés sur une note (envoyés aussi en rattrapage pendant 24 h si le PC était éteint)
  for (const n of state.notes || []) {
    if (!n.remindAt || n.deletedAt) continue;
    const at = new Date(n.remindAt);
    if (isNaN(at) || now < at || now - at > 864e5) continue;
    const key = `note:${n.remindAt.slice(0, 10)}:${n.id}:${n.remindAt}`;
    if (fired[key]) continue;
    const lines = Notes.lines(n.body).filter((l) => l.text.trim() && !(l.type === 'todo' && l.done)).slice(0, 4)
      .map((l) => (l.type === 'todo' ? '☐ ' : l.type === 'bullet' ? '• ' : '') + l.text.trim());
    out.push({ key, title: tr('Note : {0}', Notes.title(n)), body: lines.join('\n') || tr('Ouvre ta note.'), view: 'notes' });
  }
  return out;
}

module.exports = { dueReminders, toMin };
