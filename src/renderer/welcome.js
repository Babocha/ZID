/*
 * ZID — le premier lancement.
 * 1. L'écran de bienvenue : prénom, activités de la semaine, modules, rappels.
 * 2. Le tutoriel : un tour de l'appli, menu par menu (à revoir dans Réglages).
 * Chargé avant app.js, dont il utilise les fonctions (S, P, save, render, icon…).
 */
'use strict';

const PRESETS = () => [
  { title: tr('Sport'), cat: 'sport', days: [1, 3, 5] },
  { title: tr('Marche'), cat: 'cardio', days: [1, 2, 3, 4, 5, 6, 0], detail: '30 min', minutes: 30 },
  { title: tr('Lecture'), cat: 'lecture', days: [1, 2, 3, 4, 5, 6, 0], detail: '10 pages' },
  { title: tr('Lire le Coran'), cat: 'coran', days: [1, 2, 3, 4, 5, 6, 0], detail: '2 pages' },
  { title: tr('Étudier'), cat: 'etude', days: [1, 2, 3, 4, 5], detail: '1 h', minutes: 60 },
  { title: tr('Apprendre une langue'), cat: 'etude', days: [1, 2, 3, 4, 5], detail: '15 min', minutes: 15 },
  { title: tr('Ménage'), cat: 'maison', days: [6] },
  { title: tr('Préparer mes repas'), cat: 'maison', days: [0] },
  { title: tr('Me coucher tôt'), cat: 'sante', days: [1, 2, 3, 4, 0] },
];
const WEEK = () => [1, 2, 3, 4, 5, 6, 0].map((d) => [d, P.DAYS[d][0].toUpperCase(), P.DAYS[d]]);

const CALL_LABELS = (name) => [['wlidi', 'Wlidi'], ['bnti', 'Bnti'], ['prenom', esc(name || tr('Mon prénom'))]];

const W = { on: false, step: 0, name: '', acts: [], cities: null, tour: -1, stops: [] };
const STEPS = [stepLang, stepName, stepActivities, stepModules, stepReminders];

function welcomeStart() {
  Object.assign(W, { on: true, step: 0, name: S.state.profile.name, acts: [], cities: null, tour: -1 });
  welcomePaint();
}
const wSwitch = (name, on) => `<label class="switch"><input type="checkbox" data-change="w-${name}" ${on ? 'checked' : ''}><span></span></label>`;

// Tout premier écran, dans les deux langues : on ne sait pas encore laquelle choisir
function stepLang() {
  return `<h1>Choisis ta langue<br><span class="muted">Choose your language</span></h1>
    <div class="w-langs">${I18n.LANGS.map((l) => `<button class="w-lang ${l === I18n.lang ? 'on' : ''}" lang="${l}" data-act="w-lang" data-v="${l}">${FLAGS[l]}<b>${LANG_NAMES[l]}</b><span class="w-ok">${icon('check')}</span></button>`).join('')}</div>`;
}
function stepName() {
  const h = S.state.settings.haja;
  return `<h1>${tr('Marhba bik !')}</h1>
    <p>${tr("Moi, c'est {0}. Chaque jour, je te dis quoi faire, une chose à la fois. Et quand tu t'arrêtes, je te dis : zid !", esc(h.name))}</p>
    <div class="field"><label for="w-name">${tr("Comment tu t'appelles ?")}</label>
      <input class="input w-big" id="w-name" maxlength="40" autocomplete="off" placeholder="${tr('Ton prénom')}" value="${esc(W.name)}"></div>
    <div class="field"><label>${tr("Et moi, je t'appelle comment ?")}</label>${seg('w-call', [['wlidi', tr('Wlidi (mon fils)')], ['bnti', tr('Bnti (ma fille)')], ['prenom', tr('Par mon prénom')]], h.call)}</div>
    <div class="field"><label>${tr('Tu me préfères comment ?')}</label>${seg('w-tone', [['douce', tr('Douce')], ['taquine', tr('Taquine')], ['stricte', tr('Stricte')]], h.tone)}</div>
    <p class="muted small">${tr("Tes données restent sur ce PC. Il n'y a pas de compte à créer.")}</p>`;
}
function stepActivities() {
  const chosen = (t) => W.acts.some((a) => a.title === t);
  return `<h1>${tr("Qu'est-ce que tu veux faire de tes semaines ?")}</h1>
    <p>${tr('Choisis tes activités, puis les jours. Tu pourras tout changer plus tard.')}</p>
    <div class="chips">${PRESETS().map((x, i) => `<button class="chip ${chosen(x.title) ? 'on' : ''}" data-act="w-preset" data-i="${i}" aria-pressed="${chosen(x.title)}">${esc(x.title)}</button>`).join('')}</div>
    <div class="row w-add"><input class="input grow" id="w-custom" maxlength="60" autocomplete="off" placeholder="${tr('Autre activité')}"><button class="btn" data-act="w-custom">${icon('plus')} ${tr('Ajouter')}</button></div>
    <div class="w-acts">${W.acts.map((a, i) => `<div class="w-act"><span class="grow">${esc(a.title)}${a.detail ? ` <span class="muted small">${esc(a.detail)}</span>` : ''}</span>
      <span class="w-days">${WEEK().map(([d, l, full]) => `<button class="${a.days.includes(d) ? 'on' : ''}" data-act="w-day" data-i="${i}" data-d="${d}" aria-label="${full}" aria-pressed="${a.days.includes(d)}">${l}</button>`).join('')}</span>
      <button class="icon-btn plain" data-act="w-remove" data-i="${i}" aria-label="${tr('Retirer')}">${icon('x')}</button></div>`).join('')}</div>
    <div class="error" id="w-error"></div>`;
}
function stepModules() {
  const m = S.state.settings.modules, p = prSettings();
  const city = !m.prayers ? '' : `<div class="w-city">
      ${p.lat != null ? `<div class="row spread"><span>${icon('mappin')} ${tr('Horaires pour')} <b>${esc(p.place || tr('ta position'))}</b></span><button class="btn small" data-act="w-city-reset">${tr('Changer')}</button></div>`
        : `<div class="row"><input class="input grow" id="w-city" autocomplete="off" placeholder="${tr('Ta ville')}"><button class="btn" data-act="w-city">${tr('Chercher')}</button></div>
      <div class="pr-results" id="w-cities">${cityResults()}</div>`}
      <div class="row spread w-mode"><span>${tr("À l'heure de la prière")}</span>${seg('w-adhan', [['adhan', 'Adhan'], ['notif', tr('Notification')]], p.mode.dhuhr === 'adhan' ? 'adhan' : 'notif')}</div></div>`;
  const row = (id, ic, title, text, extra = '') => `<div class="card w-mod"><div class="row"><span class="w-ic">${icon(ic)}</span><div class="grow"><b>${title}</b><div class="muted small">${text}</div></div>${wSwitch(id, m[id])}</div>${extra}</div>`;
  return `<h1>${tr("Je t'aide avec autre chose ?")}</h1>
    <p>${tr('Active seulement ce qui te sert. Tout se change dans Réglages.')}</p>
    ${row('prayers', 'sunrise', tr('Prières'), tr('Les horaires de ta ville, les mosquées proches et l’adhan.'), city)}
    ${row('duaa', 'duaa', tr('Douaas'), tr('Une douaa du matin, du soir, et entre les deux : rizq, sabr, apaisement…'))}
    ${row('weight', 'scale', tr('Suivi du poids'), tr('Note ton poids et regarde ta courbe.'))}
    ${row('giving', 'heart', tr('Sadaqa et épargne'), tr('Donner un peu chaque semaine, et mettre de côté pour tes projets.'))}
    <div class="card w-mod soon"><div class="row"><span class="w-ic">${icon('moon')}</span><div class="grow"><b>${tr('Ramadan')}</b><div class="muted small">${tr('Le ftour, le shour, tes jours jeûnés et ta lecture du Coran.')}</div></div><span class="badge soft">${tr('Bientôt')}</span></div></div>`;
}
function stepReminders() {
  const r = S.state.settings.reminders;
  return `<h1>${tr("Je te rappelle à l'ordre quand ?")}</h1>
    <p>${tr("Je t'envoie une notification Windows avec ce que tu as à faire.")}</p>
    <div class="card settings-group">
      <div class="set-row"><div class="grow"><div>${tr('Recevoir des rappels')}</div></div>${wSwitch('rem', r.enabled)}</div>
      <div class="set-row ${r.enabled ? '' : 'off'}"><div class="grow"><div>${tr('Ta liste du jour')}</div></div><input class="input" type="time" data-change="w-time" data-key="daily" value="${esc(r.daily)}"></div>
      <div class="set-row ${r.enabled ? '' : 'off'}"><div class="grow"><div>${tr("Ce qu'il te reste à faire")}</div><div>${tr("Seulement s'il reste des tâches.")}</div></div><input class="input" type="time" data-change="w-time" data-key="evening" value="${esc(r.evening)}"></div>
      <div class="set-row"><div class="grow"><div>${tr("Lancer ZID quand j'allume le PC")}</div><div>${tr('Conseillé : les rappels marchent seulement si ZID est ouvert.')}</div></div>${wSwitch('auto', S.state.settings.autostart)}</div>
    </div>`;
}
const cityResults = () => (!W.cities ? '' : W.cities.error ? `<div class="warn small">${W.cities.error}</div>`
  : W.cities.map((c, i) => `<button class="pr-result" data-act="w-pick" data-i="${i}"><b>${esc(c.name)}</b><span>${esc(c.detail)}</span></button>`).join(''));

function welcomePaint(focus = true) {
  const old = $('.w-body'), top = old && !focus ? old.scrollTop : 0;
  const last = W.step === STEPS.length - 1;
  $('#welcome-root').innerHTML = `<div class="welcome" role="dialog" aria-modal="true" aria-label="${tr('Bienvenue')}"><div class="w-haja">${hajaImg(['salut', 'salut', 'guide', 'the', 'montre'][W.step], focus ? 'pop-in' : '')}</div><div class="w-panel">
    <div class="w-dots" aria-label="${tr('Étape {0} sur {1}', W.step + 1, STEPS.length)}">${STEPS.map((_, i) => `<i class="${i <= W.step ? 'on' : ''}"></i>`).join('')}</div>
    <div class="w-body">${STEPS[W.step]()}</div>
    <div class="w-foot">${W.step ? `<button class="btn" data-act="w-back">${tr('Retour')}</button>` : ''}<span class="grow"></span><button class="btn primary" data-act="w-next">${last ? tr('Yallah, on y va') : tr('Continuer')}</button></div>
  </div></div>`;
  $('.w-body').scrollTop = top;
  if (focus) { const i = $('#w-name') || $('.w-lang.on'); if (i) i.focus(); }
}
function welcomeKeep() { const n = $('#w-name'); if (n) W.name = n.value.trim(); }

function welcomeFinish() {
  S.state.profile.name = W.name;
  for (const a of W.acts) P.addActivity(S.state, a);
  S.state.onboarded = true;
  W.on = false;
  $('#welcome-root').innerHTML = '';
  S.view = 'today'; S.date = S.today;
  save(); render();
  if (S.state.settings.modules.prayers && prSettings().lat != null) prFindMosques();
  tourStart();
}

/* ---------- Le tutoriel ---------- */
function tourStops() {
  const m = S.state.settings.modules;
  return [
    ['today', tr("Aujourd'hui"), tr('Ici, je te dis quoi faire, une chose à la fois. Quand tu as fini, clique sur « C’est fait ». Pour modifier une tâche ou la mettre un autre jour, clique sur son nom dans la liste.')],
    ['routine', tr('Planning'), tr('Dans « Semaine type », ajoute ce que tu fais chaque semaine. « Semaine » et « Calendrier » montrent la suite, avec tes rendez-vous.'), 'week'],
    ['challenges', tr('Défis'), tr('Un défi pour le mois, ça motive. Choisis ce que tu veux faire, quels jours, et ton objectif final. Il s’ajoute tout seul à tes journées.')],
    ['progress', tr('Progression'), `${tr('Je note tout, moi. Tes tâches faites, ta série de jours et tes résultats par catégorie.')}${m.weight ? tr(' Ton poids a son onglet ici.') : ''}`],
    ['notes', tr('Notes'), tr('Écris tes idées et tes listes avant de les oublier. Avec « Afficher sur le bureau », une note reste sous tes yeux, comme un post-it.')],
    ...(m.prayers ? [['prayers', tr('Prières'), tr('Les horaires du jour. Choisis ta mosquée, la voix de l’adhan, et ajuste les horaires à la minute.')]] : []),
    ...(m.giving ? [['giving', tr('Sadaqa et épargne'), tr('Choisis les jours où tu veux donner, et remplis tes bocaux petit à petit. Ici, pas de score : c’est entre toi et toi.')]] : []),
    ['settings', tr('Réglages'), tr('Mon caractère, tes rappels, tes modules, le mode sombre, la sauvegarde et l’arrêt du PC. Tu peux revoir ce tutoriel ici. Quand tu fermes la fenêtre, ZID reste près de l’horloge.')],
  ];
}
function tourStart() { closeSheet(); W.on = true; W.stops = tourStops(); W.tour = 0; tourPaint(); }
function tourPaint() {
  const [view, title, text, nav] = W.stops[W.tour];
  S.view = view; S.date = S.today; render();
  const item = $(`.nav-item[data-view="${nav || view}"]`), b = item.getBoundingClientRect();
  const last = W.tour === W.stops.length - 1;
  $('#welcome-root').innerHTML = `<div class="tour"><div class="tour-hole" style="left:${b.left - 4}px;top:${b.top - 4}px;width:${b.width + 8}px;height:${b.height + 8}px"></div>
    <div class="tour-card" role="dialog" aria-modal="true" aria-label="${tr('Tutoriel')}" style="left:${b.right + 18}px">${hajaOn() ? hajaImg(last ? 'salut' : 'guide', `tour-haja ${last ? '' : 'flip'}`) : ''}
      <div class="muted small">${tr('{0} sur {1}', W.tour + 1, W.stops.length)}</div><h3>${title}</h3><p>${text}</p>
      <div class="row">${last ? '' : `<button class="btn ghost small" data-act="tour-end">${tr('Passer')}</button>`}<span class="grow"></span>
        ${W.tour ? `<button class="btn small" data-act="tour-back">${tr('Retour')}</button>` : ''}<button class="btn small primary" data-act="tour-next">${last ? tr('Terminer') : tr('Suivant')}</button></div></div></div>`;
  const card = $('.tour-card'), h = card.offsetHeight;
  card.style.top = `${Math.max(16, Math.min(window.innerHeight - h - 16, b.top - 12))}px`;
  $('[data-act="tour-next"]').focus();
}
function tourEnd() {
  W.on = false; W.tour = -1; $('#welcome-root').innerHTML = '';
  S.view = 'today'; S.date = S.today; render();
}

/* ---------- Clavier : Entrée pour avancer, Échap pour quitter le tutoriel ---------- */
function welcomeKey(e) {
  if (W.tour >= 0) {
    if (e.key === 'Escape') tourEnd();
    if (e.key === 'ArrowRight') WELCOME_ACT['tour-next']();
    if (e.key === 'ArrowLeft' && W.tour) WELCOME_ACT['tour-back']();
    return;
  }
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  e.preventDefault();
  if (e.target.id === 'w-custom') WELCOME_ACT['w-custom']();
  else if (e.target.id === 'w-city') WELCOME_ACT['w-city']();
  else if (e.target.id === 'w-name') WELCOME_ACT['w-next']();
}
window.addEventListener('resize', () => { if (W.on && W.tour >= 0) tourPaint(); });

const WELCOME_ACT = {
  'w-lang'(el) {
    const before = PRESETS();
    setLang(el.dataset.v);
    // Les activités proposées déjà choisies suivent la langue
    const after = PRESETS();
    for (const a of W.acts) { const i = before.findIndex((x) => x.title === a.title); if (i >= 0) Object.assign(a, { title: after[i].title, detail: after[i].detail }); }
    render({ anim: false }); welcomePaint(false);
  },
  'w-call'(el) { welcomeKeep(); S.state.settings.haja.call = el.dataset.v; save(); welcomePaint(false); },
  'w-tone'(el) { welcomeKeep(); S.state.settings.haja.tone = el.dataset.v; save(); welcomePaint(false); },
  'w-back'() { welcomeKeep(); W.step -= 1; welcomePaint(); },
  'w-next'() {
    welcomeKeep();
    if (STEPS[W.step] === stepActivities) {
      const empty = W.acts.find((a) => !a.days.length);
      if (empty) { $('#w-error').textContent = tr('Choisis au moins un jour pour « {0} ».', empty.title); return; }
    }
    if (W.step === STEPS.length - 1) return welcomeFinish();
    W.step += 1; welcomePaint();
  },
  'w-preset'(el) {
    const x = PRESETS()[Number(el.dataset.i)], i = W.acts.findIndex((a) => a.title === x.title);
    if (i >= 0) W.acts.splice(i, 1); else W.acts.push({ ...x, days: [...x.days] });
    welcomePaint(false);
  },
  'w-custom'() {
    const t = $('#w-custom').value.trim();
    if (t && !W.acts.some((a) => a.title === t)) W.acts.push({ title: t, cat: 'autre', days: [1, 2, 3, 4, 5] });
    welcomePaint(false); $('#w-custom').focus();
  },
  'w-day'(el) {
    const a = W.acts[Number(el.dataset.i)], d = Number(el.dataset.d);
    a.days = a.days.includes(d) ? a.days.filter((x) => x !== d) : [...a.days, d];
    welcomePaint(false);
  },
  'w-remove'(el) { W.acts.splice(Number(el.dataset.i), 1); welcomePaint(false); },
  async 'w-city'() {
    const q = $('#w-city').value.trim(); if (!q) return;
    $('#w-cities').innerHTML = `<div class="muted small">${tr('Recherche…')}</div>`;
    const r = await window.api.geocode(q);
    W.cities = !Array.isArray(r) ? { error: tr('Pas de réponse. Vérifie Internet, ou choisis ta ville plus tard dans Prières.') } : r.length ? r : { error: tr('Aucune ville trouvée.') };
    const box = $('#w-cities'); if (box) box.innerHTML = cityResults();
  },
  'w-pick'(el) {
    const c = W.cities[Number(el.dataset.i)];
    Object.assign(prSettings(), { lat: c.lat, lon: c.lon, accuracy: null, place: c.name, mosque: null, mosques: [], ...(c.cc ? { method: PR.methodFor(c.cc) } : {}) });
    W.cities = null; save(); welcomePaint(false);
  },
  'w-city-reset'() { Object.assign(prSettings(), { lat: null, lon: null, place: '' }); save(); welcomePaint(false); },
  'w-adhan'(el) { const p = prSettings(); for (const k of Object.keys(p.mode)) if (k !== 'sunrise') p.mode[k] = el.dataset.v; save(); welcomePaint(false); },
  'tour-start'() { tourStart(); },
  'tour-next'() { if (W.tour === W.stops.length - 1) return tourEnd(); W.tour += 1; tourPaint(); },
  'tour-back'() { W.tour -= 1; tourPaint(); },
  'tour-end'() { tourEnd(); },
};
const wModule = (name) => (el) => { S.state.settings.modules[name] = el.checked; onModule(name, el.checked); save(); welcomePaint(false); };
const WELCOME_CHG = {
  'w-prayers': wModule('prayers'), 'w-duaa': wModule('duaa'), 'w-weight': wModule('weight'), 'w-giving': wModule('giving'),
  'w-rem'(el) { S.state.settings.reminders.enabled = el.checked; save(); welcomePaint(false); },
  'w-time'(el) { if (el.value) { S.state.settings.reminders[el.dataset.key] = el.value; save(); } },
  async 'w-auto'(el) {
    S.state.settings.autostart = el.checked; save();
    if (S.info.packaged) S.info.autostart = await window.api.setAutostart(el.checked);
  },
};
