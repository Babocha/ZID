/* ZID — les écrans. */
'use strict';
const P = window.Plan;
const SD = window.Shutdown;
const DU = window.Duaa;
const PR = window.Prayer;
const HJ = window.Haja;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d = 1) => Number(n).toLocaleString(I18n.en ? 'en-GB' : 'fr-FR', { maximumFractionDigits: d });
const parseNum = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const S = {
  state: null, info: {}, view: 'today',
  today: P.todayKey(), date: P.todayKey(), weekStart: P.mondayOf(P.todayKey()),
  range: 'all', wRange: 'all', pop: null, sheet: null,
  calMonth: P.todayKey().slice(0, 7), calSel: P.todayKey(), noteId: null, nq: '', nf: 'all', ncolor: null,
  later: new Set(), praise: 0, hajaPose: '', duaaShift: 0, duaaMoment: null, prBusy: null, prErr: '', prMosqErr: '', prKey: null,
};

/* ---------- Sauvegarde ---------- */
let saveTimer = null;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => window.api.saveState(S.state), 200); }
window.addEventListener('beforeunload', () => { if (saveTimer) { clearTimeout(saveTimer); window.api.saveState(S.state); } });

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- Langue ---------- */
const FLAGS = {
  fr: '<svg class="flag" viewBox="0 0 60 40" aria-hidden="true"><path fill="#fff" d="M0 0h60v40H0z"/><path fill="#0055A4" d="M0 0h20v40H0z"/><path fill="#EF4135" d="M40 0h20v40H40z"/></svg>',
  en: '<svg class="flag" viewBox="0 0 60 40" aria-hidden="true"><path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#C8102E" stroke-width="3" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#C8102E" stroke-width="8" d="M30 0v40M0 20h60"/></svg>',
};
const LANG_NAMES = { fr: 'Français', en: 'English' }; // chaque langue garde son propre nom
const langSeg = () => seg('lang', I18n.LANGS.map((l) => [l, `${FLAGS[l]} ${LANG_NAMES[l]}`]), I18n.lang);
function applyLang() { I18n.set(S.state.settings.lang); I18n.paint(document); }
function setLang(l) { S.state.settings.lang = I18n.fix(l); applyLang(); save(); }

/* ---------- Affichage ---------- */
function render(opts = {}) {
  const anim = opts.anim !== false;
  const mod = S.state.settings.modules;
  if (S.view === 'prayers' && !mod.prayers) S.view = 'today';
  if (S.view === 'giving' && !mod.giving) S.view = 'today';
  if (S.view === 'weight' && !mod.weight) S.view = 'progress';
  document.querySelectorAll('.nav-item[data-view]').forEach((b) => {
    b.classList.toggle('active', (b.dataset.group || b.dataset.view).split(' ').includes(S.view));
    if (b.dataset.module) b.hidden = !mod[b.dataset.module];
  });
  const c = $('#content');
  const top = c.scrollTop;
  c.innerHTML = `<div class="view" style="${anim ? '' : 'animation:none'}">${VIEWS[S.view]()}</div>`;
  if (!anim) c.scrollTop = top; else c.scrollTop = 0;
  S.pop = null;
}

const TABS = {
  planning: () => [['week', tr('Semaine')], ['calendar', tr('Calendrier')], ['routine', tr('Semaine type')]],
  progress: () => (S.state.settings.modules.weight ? [['progress', tr('Activités')], ['weight', tr('Poids')]] : []),
};
const tabsHtml = (name) => { const t = TABS[name](); return t.length ? `<div class="seg tabs">${t.map(([v, l]) => `<button class="${v === S.view ? 'on' : ''}" data-act="nav" data-view="${v}">${l}</button>`).join('')}</div>` : ''; };
function header({ eyebrow, title, right = '', subtitle = '', tabs = '' }) {
  return `${tabs ? tabsHtml(tabs) : ''}<div class="eyebrow">${eyebrow || '&nbsp;'}</div>
    <div class="title-row"><h1>${title}</h1><div class="row">${right}</div></div>
    ${subtitle ? `<p class="subtitle">${subtitle}</p>` : '<div style="height:24px"></div>'}`;
}
const seg = (act, items, current) => `<div class="seg">${items.map(([v, label]) => `<button class="${v === current ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`).join('')}</div>`;
function ring(pct, label) {
  const r = 19, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 46 46"><circle class="bg" cx="23" cy="23" r="${r}"/><circle class="fg" cx="23" cy="23" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/><text x="23" y="23">${label}</text></svg>`;
}

/* ========================================================================
   1. AUJOURD'HUI
   ======================================================================== */
function relTitle(k) {
  const d = P.diffDays(S.today, k);
  if (d === 0) return tr("Aujourd'hui");
  if (d === 1) return tr('Demain');
  if (d === -1) return tr('Hier');
  return P.cap(P.DAYS[P.dow(k)]);
}
function goalCards() {
  return P.goals(S.state).filter((g) => P.diffDays(S.today, g.date) <= 60).slice(0, 4).map((g) => {
    const d = P.diffDays(S.today, g.date);
    if (d < -3) return '';
    const t = P.getTasks(S.state, g.date).find((x) => x.id === g.taskId);
    const achieved = t && t.done;
    if (d < 0 && !achieved) return '';
    const when = achieved ? tr('Objectif atteint. Bravo !') : d === 0 ? tr("C'est aujourd'hui !") : d === 1 ? tr('Demain') : tr('Dans {0} jours', d);
    return `<div class="goal ${achieved ? 'achieved' : d === 0 ? 'today' : ''}">
      ${icon(achieved ? 'check' : 'target')}
      <div><div class="goal-label">${tr('Objectif · {0}', esc(P.fmtShort(g.date)))}</div><div class="goal-title">${esc(g.title)}</div><div class="goal-when">${when}</div></div>
    </div>`;
  }).join('');
}
function taskRow(t, i, nextIdx) {
  const isNext = i === nextIdx;
  const badges = [];
  if (isNext) badges.push(`<span class="badge accent">${tr('À faire maintenant')}</span>`);
  if (t.goal && !isNext) badges.push(`<span class="badge soft">${tr('Objectif')}</span>`);
  if (t.movedFrom) badges.push(`<span class="badge gray">${tr('Décalée du {0}', esc(P.fmtTiny(t.movedFrom)))}</span>`);
  let detail = esc(t.detail || '');
  if (t.needsValue && t.value != null) detail += ` · ${tr('ton résultat :')} <b>${esc(t.value)}</b>`;
  return `<div class="task ${t.done ? 'done' : ''} ${isNext ? 'next' : ''} ${i < 2 ? 'first-two' : ''} ${S.pop === t.id ? 'pop' : ''}">
    <span class="num">${i + 1}</span>
    <button class="check" data-act="toggle" data-date="${S.date}" data-id="${esc(t.id)}" aria-label="${t.done ? tr('Décocher') : tr('Cocher')} ${esc(t.title)}">${icon('check')}</button>
    <div class="task-body" data-act="edit-task" data-id="${esc(t.id)}"><div class="task-title">${esc(t.title)}</div>${detail ? `<div class="task-detail">${detail}</div>` : ''}</div>
    ${badges.join('')}
    <button class="icon-btn plain task-edit" data-act="edit-task" data-id="${esc(t.id)}" aria-label="${tr('Modifier')}">${icon('edit')}</button>
  </div>`;
}
/* ---------- La Haja : une bulle, une seule chose à faire à la fois ---------- */
const hajaOn = () => S.state.settings.haja.on;
const hajaImg = (pose, cls = '') => `<img class="haja-img ${cls}" src="../assets/haja/${pose}.webp" alt="" draggable="false">`;
// Dans une page vide, c'est elle qui parle ; sans elle, on garde l'icône
const hajaEmpty = (ic, pose) => (hajaOn() ? hajaImg(pose, 'small') : icon(ic));
function hajaNext(tasks) {
  const left = tasks.filter((t) => !t.done);
  return left.find((t) => !S.later.has(t.id)) || left[0];
}
function hajaPrayer(now) {
  const p = prSettings();
  if (!S.state.settings.modules.prayers || p.lat == null) return null;
  const nx = PR.next(p, now); if (!nx || nx.tomorrow || nx.id === 'sunrise') return null;
  const minutes = Math.ceil((nx.time - now) / 60000);
  return minutes <= 15 ? { fr: nx.fr, minutes } : null;
}
function hajaCard(tasks) {
  if (!hajaOn()) return '';
  const now = new Date(), next = hajaNext(tasks);
  const empty = !P.liveActivities(S.state).length && !S.state.challenges.length;
  const said = HJ.now({ state: S.state, date: now, tasks, next, praise: S.praise > Date.now(), prayer: hajaPrayer(now), empty });
  const showTask = next && said.kind !== 'nuit';
  const more = tasks.filter((t) => !t.done).length > 1;
  return `<section class="haja ${S.hajaPose === said.pose ? '' : 'enter'}" data-pose="${said.pose}" aria-label="${esc(S.state.settings.haja.name)}">
    ${hajaImg((S.hajaPose = said.pose))}
    <div class="haja-say"><div class="haja-name">${esc(S.state.settings.haja.name)}</div>
      <p class="haja-text" aria-live="polite">${esc(said.text)}</p>
      ${showTask ? `<div class="haja-task"><div class="grow"><b>${esc(next.title)}</b>${next.detail ? `<span>${esc(next.detail)}</span>` : ''}</div>
        ${more ? `<button class="btn small" data-act="haja-later" data-id="${esc(next.id)}">${tr('Plus tard')}</button>` : ''}
        <button class="btn small primary" data-act="toggle" data-date="${S.today}" data-id="${esc(next.id)}">${icon('check')} ${tr("C'est fait")}</button></div>` : ''}
      ${empty && !tasks.length ? `<button class="btn primary" data-act="nav" data-view="routine">${icon('plus')} ${tr('Créer ma semaine type')}</button>` : ''}
    </div></section>`;
}
function viewToday() {
  const k = S.date;
  const isToday = k === S.today;
  const tasks = P.getTasks(S.state, k);
  const done = tasks.filter((t) => t.done).length;
  const nextTask = isToday && hajaOn() ? hajaNext(tasks) : tasks.find((t) => !t.done);
  const nextIdx = tasks.indexOf(nextTask);
  const right = `${tasks.length ? `<span class="counter">${tr('{0} / {1} faites', done, tasks.length)}</span>` : ''}
    <button class="icon-btn" data-act="day-shift" data-n="-1" aria-label="${tr('Jour précédent')}">${icon('left')}</button>
    ${isToday ? '' : `<button class="btn small" data-act="go-today">${tr("Aujourd'hui")}</button>`}
    <button class="icon-btn" data-act="day-shift" data-n="1" aria-label="${tr('Jour suivant')}">${icon('right')}</button>`;
  let list;
  if (!tasks.length) {
    list = isToday && hajaOn() ? '' : P.liveActivities(S.state).length || S.state.challenges.length
      ? `<div class="card empty">${icon('moon')}<h3>${tr('Journée libre')}</h3><div>${tr('Rien de prévu. Profites-en pour te reposer.')}</div></div>`
      : `<div class="card empty">${icon('week')}<h3>${tr('Ta semaine est encore vide')}</h3><div>${tr('Ajoute les activités que tu fais chaque semaine : elles apparaîtront ici toutes seules.')}</div><div style="margin-top:14px"><button class="btn primary" data-act="nav" data-view="routine">${icon('plus')} ${tr('Créer ma semaine type')}</button></div></div>`;
  } else {
    list = `${done === tasks.length && !(isToday && hajaOn()) ? `<div class="card all-done" style="margin-bottom:14px"><div class="ring-ok">${icon('check')}</div><div class="big">${tr('Tout est fait')}</div><div class="muted">${tr('Belle journée. Repose-toi bien.')}</div></div>` : ''}
      <div class="card tasks">${tasks.map((t, i) => taskRow(t, i, nextIdx)).join('')}</div>`;
  }
  return header({ eyebrow: esc(P.fmtLong(k)), title: isToday && S.state.profile.name ? tr('Salut {0}', esc(S.state.profile.name)) : relTitle(k), right, subtitle: tasks.length > 2 && !hajaOn() ? tr('Fatigué ? Fais au moins les deux premières lignes.') : '' })
    + (isToday ? dayBar(done, tasks.length) + hajaCard(tasks) + duaaCard() : '')
    + (isToday && S.state.settings.modules.prayers ? prayerCard() : '')
    + eventsCard(k)
    + list
    + `<div class="add-row"><button class="btn ghost" data-act="add-task">${icon('plus')} ${tr('Ajouter une tâche')}</button>
       ${hasChanges(k) ? `<button class="btn ghost" data-act="restore-day" style="color:var(--text-2)">${icon('restore')} ${tr('Remettre les tâches prévues')}</button>` : ''}</div>`
    + (isToday ? `<div class="goals">${goalCards()}</div>` : '');
}
// La barre du jour : elle avance quand on coche, et brille quand tout est fait
function dayBar(done, total) {
  if (!total) { S.barPct = null; return ''; }
  const pct = Math.round((done / total) * 100), from = S.barPct == null ? pct : S.barPct;
  S.barPct = pct;
  return `<div class="daybar ${pct === 100 ? 'full' : ''}" aria-hidden="true"><div style="width:${pct}%;--from:${pct ? (from / pct).toFixed(3) : 0}"></div></div>`;
}
function duaaCard() {
  if (!S.state.settings.modules.duaa) return '';
  const now = new Date();
  if (S.duaaMoment !== DU.moment(now)) { S.duaaMoment = DU.moment(now); S.duaaShift = 0; }
  const d = DU.pick(now, S.duaaShift);
  return `<div class="card duaa zel">
    <div class="duaa-head">${icon('duaa')} ${d.label}${d.moment === 'jour' ? ` <span class="duaa-cat">· ${esc(d.theme)}</span>` : ''}${d.n ? `<span class="badge soft">${tr('{0} fois', d.n)}</span>` : ''}</div>
    <div class="duaa-text" lang="ar">${esc(d.text)}</div>
    <div class="duaa-fr">${esc(d.sens)}</div>
    <div class="duaa-foot"><span class="duaa-src">${esc(d.src)}</span>
      <button class="btn ghost small" data-act="duaa-next">${icon('refresh')} ${tr('Une autre')}</button></div>
  </div>`;
}
function hasChanges(k) { const d = (S.state.days || {})[k]; return !!(d && ((d.removed && Object.keys(d.removed).length) || (d.edits && Object.keys(d.edits).length))); }

// Toutes les tâches d'aujourd'hui viennent-elles d'être finies ? « before » : les tâches avant le clic
function dayDone(before) {
  const now = P.getTasks(S.state, S.today);
  return now.length > 0 && now.every((t) => t.done) && !before.every((t) => t.done);
}
// Elle félicite pendant quelques secondes, puis propose la suite
function hajaPraise(on) {
  clearTimeout(hajaPraise._t);
  S.praise = on ? Date.now() + 5000 : 0;
  if (on) hajaPraise._t = setTimeout(() => { if (S.view === 'today' && !S.sheet && !W.on) render({ anim: false }); }, 5100);
}
function toggleTask(k, id) {
  const t = P.getTasks(S.state, k).find((x) => x.id === id);
  if (!t) return;
  if (!t.done && t.needsValue) return openValueSheet(k, t);
  const before = P.getTasks(S.state, S.today);
  P.setDone(S.state, k, id, !t.done);
  S.pop = !t.done ? id : null;
  hajaPraise(!t.done && k === S.today);
  save();
  render({ anim: false });
  if (!t.done) {
    const all = P.getTasks(S.state, k);
    if (dayDone(before)) party('fini');
    else { SOUND.tick(); if (all.every((x) => x.done)) toast(tr('Tout est fait. Bravo !')); }
  }
}

/* ---------- Petite question, au style de ZID (jamais confirm() ni alert(), qui ouvrent une fenêtre grise de Windows) ---------- */
function ask({ title, text = '', yes = tr('Supprimer'), ic = 'trash', danger = true, only = false }) {
  return new Promise((done) => {
    const d = document.createElement('dialog');
    d.className = `ask ${danger ? 'danger' : ''}`;
    d.setAttribute('aria-labelledby', 'ask-title');
    d.innerHTML = `<div class="ask-ic">${icon(ic)}</div><h3 id="ask-title">${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}
      <div class="ask-foot">${only ? '' : `<button class="btn" value="no" autofocus>${tr('Annuler')}</button>`}<button class="btn primary" value="yes">${esc(yes)}</button></div>`;
    let answer = false;
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) answer = b.value === 'yes'; if (b || e.target === d) d.close(); });
    d.addEventListener('keydown', (e) => e.stopPropagation()); // Échap ferme la question, pas la fenêtre derrière
    d.addEventListener('close', () => { d.remove(); done(answer); });
    document.body.appendChild(d);
    d.showModal();
  });
}

/* ---------- Fenêtres : tâches ---------- */
function openSheet({ title, body, foot, wide, actions }) {
  S.sheet = actions || {};
  $('#sheet-root').innerHTML = `<div class="overlay" data-act="sheet-bg"><div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <div class="sheet-head"><h3>${title}</h3><button class="icon-btn plain" data-act="close-sheet" aria-label="${tr('Fermer')}">${icon('x')}</button></div>
    <div class="sheet-body">${body}</div><div class="sheet-foot">${foot}</div></div></div>`;
  const first = $('#sheet-root .sheet-body').querySelector('input:not([type=date]):not([type=hidden]),textarea,select');
  if (first) setTimeout(() => first.focus(), 30);
}
function closeSheet() {
  const o = $('#sheet-root .overlay');
  if (!o) return;
  const done = S.sheet && S.sheet.onClose;
  if (done) { S.sheet.onClose = null; done(); }
  o.classList.add('closing');
  setTimeout(() => { $('#sheet-root').innerHTML = ''; S.sheet = null; }, 160);
}
const fieldVal = (name) => { const el = $(`#sheet-root [name="${name}"]`); return el ? el.value.trim() : ''; };
const catOptions = (cur) => P.ORDER.filter((c) => c !== 'coran' || c === cur || S.state.settings.modules.duaa || S.state.settings.modules.prayers).map((c) => `<option value="${c}" ${c === cur ? 'selected' : ''}>${esc(P.CATEGORIES[c].label)}</option>`).join('');
function showError(msg) {
  let e = $('#sheet-root .error');
  if (!e) { e = document.createElement('div'); e.className = 'error'; $('#sheet-root .sheet-body').appendChild(e); }
  e.textContent = msg;
}

function taskFields(t = {}, activity = false) {
  return `<div class="field"><label>${activity ? tr('Activité') : tr('Tâche')}</label><input class="input" name="title" value="${esc(t.title || '')}" placeholder="${activity ? tr('Séance de sport') : tr('Ranger le bureau')}"></div>
    <div class="field"><label>${tr('Détail')}</label><input class="input" name="detail" value="${esc(t.detail || '')}" placeholder="${tr('Facultatif')}"></div>
    <div class="row" style="gap:14px;align-items:flex-start">
      <div class="field grow"><label>${tr('Catégorie')}</label><select class="input" name="cat">${catOptions(t.cat || 'autre')}</select></div>
      <div class="field" style="width:110px"><label>${tr('Durée (min)')}</label><input class="input" name="minutes" inputmode="decimal" value="${t.minutes != null ? esc(t.minutes) : ''}" placeholder="—"></div>
      <div class="field" style="width:110px"><label>${tr('Répétitions')}</label><input class="input" name="reps" inputmode="decimal" value="${t.reps != null ? esc(t.reps) : ''}" placeholder="—"></div>
      <div class="field" style="width:110px"><label>${tr('Distance (km)')}</label><input class="input" name="km" inputmode="decimal" value="${t.km != null ? esc(t.km) : ''}" placeholder="—"></div>
    </div>`;
}
function readTaskFields() {
  const out = { title: fieldVal('title'), detail: fieldVal('detail'), cat: fieldVal('cat') };
  for (const f of ['minutes', 'reps', 'km']) out[f] = parseNum(fieldVal(f));
  return out;
}

function openEditSheet(id) {
  const k = S.date;
  const t = P.getTasks(S.state, k).find((x) => x.id === id);
  if (!t) return;
  const tomorrow = P.addDays(k, 1);
  openSheet({
    title: tr('Modifier la tâche'),
    body: `${id.startsWith('ac-') ? `<div class="note">${tr('Ces changements ne touchent que ce jour. Pour changer toutes les semaines, va dans')} <button class="linkish" data-act="nav" data-view="routine">${tr('Semaine type')}</button>.</div>` : ''}${t.movedFrom ? `<div class="note">${tr('Cette séance a été décalée du {0}.', esc(P.fmtLong(t.movedFrom)))}</div>` : ''}
      ${taskFields(t)}
      ${t.needsValue ? `<div class="field"><label>${tr('Ton résultat')}</label><input class="input" name="value" inputmode="decimal" value="${t.value != null ? esc(t.value) : ''}" placeholder="${tr('Nombre')}"></div>` : ''}
      <div class="field"><label>${tr('Décaler à un autre jour')}</label>
        <div class="row"><input class="input" type="date" name="moveTo" value="${tomorrow}"><button class="btn" data-act="sheet" data-do="move">${icon('move')} ${tr('Décaler')}</button></div></div>`,
    foot: `<button class="btn danger left" data-act="sheet" data-do="del">${icon('trash')} ${tr('Supprimer')}</button>
      <button class="btn" data-act="close-sheet">${tr('Annuler')}</button><button class="btn primary" data-primary data-act="sheet" data-do="save">${tr('Enregistrer')}</button>`,
    actions: {
      save() {
        const v = readTaskFields();
        if (!v.title) return showError(tr('Écris le nom de la tâche.'));
        P.editTask(S.state, k, id, v);
        if (t.needsValue) {
          const val = parseNum(fieldVal('value'));
          if (val !== undefined) P.setDone(S.state, k, id, true, val);
        }
        save(); closeSheet(); render({ anim: false }); toast(tr('Tâche modifiée'));
      },
      move() {
        const to = fieldVal('moveTo');
        if (!to) return showError(tr('Choisis un jour.'));
        if (to === k) return showError(tr("C'est déjà ce jour-là."));
        const v = readTaskFields();
        if (v.title) P.editTask(S.state, k, id, v);
        P.moveTask(S.state, k, id, to);
        save(); closeSheet(); render({ anim: false }); toast(tr('Décalée au {0}', P.fmtShort(to)));
      },
      del() {
        P.removeTask(S.state, k, id);
        save(); closeSheet(); render({ anim: false }); toast(tr('Tâche supprimée'));
      },
    },
  });
}

function openAddSheet(dateKey) {
  openSheet({
    title: tr('Ajouter une tâche'),
    body: `${taskFields({ cat: 'autre' })}<div class="field"><label>${tr('Jour')}</label><input class="input" type="date" name="date" value="${dateKey}"></div>`,
    foot: `<button class="btn" data-act="close-sheet">${tr('Annuler')}</button><button class="btn primary" data-primary data-act="sheet" data-do="add">${tr('Ajouter')}</button>`,
    actions: {
      add() {
        const v = readTaskFields();
        const day = fieldVal('date') || dateKey;
        if (!v.title) return showError(tr('Écris le nom de la tâche.'));
        P.addTask(S.state, day, v);
        save(); closeSheet(); render({ anim: false }); toast(day === S.date ? tr('Tâche ajoutée') : tr('Ajoutée au {0}', P.fmtShort(day)));
      },
    },
  });
}

function openValueSheet(k, t) {
  openSheet({
    title: t.title,
    body: `<div class="field"><label>${tr("Combien de {0} d'affilée ?", esc(t.unit || tr('répétitions')))}</label><input class="input" name="value" inputmode="decimal" placeholder="45" value="${t.value != null ? esc(t.value) : ''}"></div>`,
    foot: `<button class="btn" data-act="close-sheet">${tr('Annuler')}</button><button class="btn primary" data-primary data-act="sheet" data-do="ok">${tr('Valider')}</button>`,
    actions: {
      ok() {
        const v = parseNum(fieldVal('value'));
        if (v === undefined) return showError(tr('Écris un nombre.'));
        const before = P.getTasks(S.state, S.today);
        P.setDone(S.state, k, t.id, true, v);
        S.pop = t.id; save(); closeSheet(); render({ anim: false });
        if (dayDone(before)) party('fini'); else SOUND.tick();
        toast(tr('Bravo : {0} !', num(v, 0)));
      },
    },
  });
}

/* ========================================================================
   2. SEMAINE
   ======================================================================== */
function viewWeek() {
  const start = S.weekStart, end = P.addDays(start, 6);
  let total = 0, doneAll = 0;
  const cols = [];
  for (let i = 0; i < 7; i++) {
    const k = P.addDays(start, i);
    const tasks = P.getTasks(S.state, k);
    const done = tasks.filter((t) => t.done).length;
    total += tasks.length; doneAll += done;
    const pct = tasks.length ? done / tasks.length : 0;
    const label = tasks.length ? `${done}/${tasks.length}` : '—';
    cols.push(`<div class="day ${k === S.today ? 'today' : ''}">
      <div class="day-head" data-act="open-day" data-date="${k}" title="${tr('Ouvrir ce jour')}">
        <div class="day-date"><div class="day-name">${P.DAYS_SHORT[P.dow(k)].replace('.', '')}</div><div class="day-num">${P.parse(k).getDate()}</div></div>
        ${ring(pct, label)}
      </div>
      <div class="day-tasks">${tasks.length ? tasks.map((t) => `<div class="mini ${t.done ? 'done' : ''} ${t.goal ? 'goal' : ''}" data-act="toggle" data-date="${k}" data-id="${esc(t.id)}"><span class="dot">${icon('check')}</span><span>${esc(t.title)}</span></div>`).join('') : `<div class="day-rest">${tr('Repos')}</div>`}</div>
    </div>`);
  }
  const isThis = start === P.mondayOf(S.today);
  const right = `<button class="icon-btn" data-act="week-shift" data-n="-7" aria-label="${tr('Semaine précédente')}">${icon('left')}</button>
    ${isThis ? '' : `<button class="btn small" data-act="week-now">${tr('Cette semaine')}</button>`}
    <button class="icon-btn" data-act="week-shift" data-n="7" aria-label="${tr('Semaine suivante')}">${icon('right')}</button>`;
  return header({ eyebrow: `${esc(P.fmtDayMonth(start))} – ${esc(P.fmtDayMonth(end))}`, title: tr('Semaine'), tabs: 'planning', right,
    subtitle: total ? tr("{0} tâche{1} faite{2} sur {3}. Clique sur une tâche pour la cocher, sur un jour pour l'ouvrir.", doneAll, I18n.pl(doneAll), I18n.pl(doneAll), total) : tr('Rien de prévu cette semaine. Remplis ta semaine type pour commencer.') })
    + `<div class="bar green" style="margin:-8px 0 22px"><div style="width:${total ? (doneAll / total) * 100 : 0}%"></div></div>`
    + `<div class="week">${cols.join('')}</div>`;
}

/* ========================================================================
   SEMAINE TYPE : les activités qui reviennent chaque semaine
   ======================================================================== */
const WD = () => [1, 2, 3, 4, 5, 6, 0].map((d) => [d, P.cap(P.DAYS_SHORT[d].replace('.', ''))]);
const daysText = (days) => (days.length === 7 ? tr('Tous les jours') : WD().filter(([v]) => days.includes(v)).map(([, l]) => l).join(', '));
function viewRoutine() {
  const list = P.liveActivities(S.state);
  const rows = list.map((a, i) => `<div class="list-row act-row">
      <div class="grow" data-act="edit-activity" data-id="${a.id}" style="cursor:pointer"><div style="font-weight:600">${esc(a.title)}</div>
        <div class="muted small">${daysText(a.days)}${a.detail ? ` · ${esc(a.detail)}` : ''}</div></div>
      <span class="badge gray">${esc(P.CATEGORIES[a.cat].label)}</span>
      <button class="icon-btn plain up" data-act="move-activity" data-id="${a.id}" data-n="-1" aria-label="${tr('Monter')}" ${i ? '' : 'disabled'}>${icon('left')}</button>
      <button class="icon-btn plain up" data-act="move-activity" data-id="${a.id}" data-n="1" aria-label="${tr('Descendre')}" ${i < list.length - 1 ? '' : 'disabled'}>${icon('right')}</button>
      <button class="icon-btn plain" data-act="edit-activity" data-id="${a.id}" aria-label="${tr('Modifier')}">${icon('edit')}</button></div>`).join('');
  return header({ eyebrow: tr('Ce que tu fais chaque semaine'), title: tr('Semaine type'), tabs: 'planning',
    right: `<button class="btn primary" data-act="new-activity">${icon('plus')} ${tr('Nouvelle activité')}</button>`,
    subtitle: list.length ? tr("L'ordre ici est l'ordre des tâches dans ta journée. Mets le plus important en premier.") : '' })
    + (list.length ? `<div class="card">${rows}</div>`
      : `<div class="card empty">${hajaEmpty('week', 'guide')}<h3>${tr("Aucune activité pour l'instant")}</h3><div>${tr('Sport, lecture, études, ménage : ajoute ce qui revient chaque semaine.')}</div><div style="margin-top:14px"><button class="btn primary" data-act="new-activity">${icon('plus')} ${tr('Nouvelle activité')}</button></div></div>`);
}
function openActivitySheet(id) {
  const a = S.state.activities.find((x) => x.id === id);
  const d = a || { cat: 'sport', days: [] };
  openSheet({
    title: a ? tr("Modifier l'activité") : tr('Nouvelle activité'), wide: true,
    body: `${taskFields(d, true)}
      <div class="field"><label>${tr('Quels jours ?')}</label><div class="chips">${WD().map(([v, l]) => `<label class="chip"><input type="checkbox" name="wd" value="${v}" ${d.days.includes(v) ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>
      ${a ? `<div class="muted small">${tr('Le changement compte à partir d’aujourd’hui. Les jours passés ne bougent pas.')}</div>` : ''}`,
    foot: `${a ? `<button class="btn danger left" data-act="sheet" data-do="del">${icon('trash')} ${tr('Supprimer')}</button>` : ''}
      <button class="btn" data-act="close-sheet">${tr('Annuler')}</button><button class="btn primary" data-primary data-act="sheet" data-do="save">${tr('Enregistrer')}</button>`,
    actions: {
      save() {
        const v = readTaskFields();
        v.days = [...document.querySelectorAll('#sheet-root [name="wd"]:checked')].map((x) => Number(x.value));
        if (!v.title) return showError(tr("Écris le nom de l'activité."));
        if (!v.days.length) return showError(tr('Choisis au moins un jour.'));
        if (a) P.editActivity(S.state, id, v); else P.addActivity(S.state, v);
        save(); closeSheet(); render({ anim: false }); toast(tr('Activité enregistrée'));
      },
      del() {
        P.removeActivity(S.state, id);
        save(); closeSheet(); render({ anim: false }); toast(tr('Activité supprimée'));
      },
    },
  });
}

/* ========================================================================
   PROGRESSION
   ======================================================================== */
function viewProgress() {
  const to = S.today, begin = S.state.createdAt;
  const wanted = S.range === 'all' ? begin : P.addDays(to, -(Number(S.range) - 1));
  const from = wanted < begin ? begin : wanted;
  const { cats, totals } = P.computeStats(S.state, from, to);
  const streak = P.streak(S.state, S.today);
  const tile = (label, value, unit, sub) => `<div class="card stat"><div class="stat-label">${label}</div><div class="stat-value">${value}${unit ? `<small>${unit}</small>` : ''}</div><div class="stat-sub">${sub}</div></div>`;
  const tiles = [
    tile(tr('Tâches faites'), num(totals.done, 0), '', tr('sur {0} prévues', num(totals.planned, 0))),
    tile(tr('Réussite'), totals.planned ? Math.round((totals.done / totals.planned) * 100) : 0, '%', tr('des tâches prévues')),
    tile(tr('Série en cours'), streak, streak > 1 || (I18n.en && !streak) ? tr('jours') : tr('jour'), tr('avec au moins une tâche faite')),
  ];
  if (totals.minutes) tiles.push(tile(tr('Temps'), num(totals.minutes / 60), 'h', tr('{0} minutes', num(totals.minutes, 0))));
  if (totals.km) tiles.push(tile(tr('Distance'), num(totals.km), 'km', tr('au total')));
  if (totals.reps) tiles.push(tile(tr('Répétitions'), num(totals.reps, 0), '', tr('au total')));
  const bars = P.ORDER.filter((c) => cats[c].planned).map((c) => {
    const x = cats[c], pct = Math.round((x.done / x.planned) * 100);
    return `<div class="bar-row"><div class="bar-top"><span>${P.CATEGORIES[c].label}</span><span>${x.done} / ${x.planned} · ${pct} %</span></div><div class="bar ${pct >= 80 ? 'green' : ''}"><div style="width:${pct}%"></div></div></div>`;
  }).join('');
  return header({ eyebrow: S.range === 'all' ? tr('Depuis le {0}', esc(P.fmtDayMonth(begin))) : tr('Les {0} derniers jours', S.range), title: tr('Progression'), tabs: 'progress',
    right: seg('range', [['7', tr('7 jours')], ['30', tr('30 jours')], ['all', tr('Tout')]], S.range) })
    + `<div class="grid three">${tiles.join('')}</div>
      <h2>${tr('Par catégorie')}</h2>${bars ? `<div class="card bars">${bars}</div>` : `<div class="card empty">${hajaEmpty('chart', 'the')}<h3>${tr('Pas encore de chiffres')}</h3><div>${tr("Coche tes premières tâches : tes résultats s'afficheront ici.")}</div></div>`}`;
}
function progressOf(dates, filter) {
  let planned = 0, done = 0;
  for (const k of dates) for (const t of P.getTasks(S.state, k)) if (filter(t)) { planned++; if (t.done) done++; }
  return { planned, done };
}

/* ========================================================================
   DÉFIS
   ======================================================================== */
function challengeCard(ch) {
  const dates = [...new Set(ch.items.flatMap((i) => i.dates).concat(ch.goal ? [ch.goal.date] : []))].sort();
  const ids = new Set(ch.items.map((i) => `ch-${i.id}`).concat(`goal-${ch.id}`));
  const p = progressOf(dates, (t) => ids.has(t.id));
  const pct = p.planned ? (p.done / p.planned) * 100 : 0;
  return `<div class="card pad">
    <div class="row spread"><div><div class="goal-label">${esc(P.fmtMonth(ch.month))}</div><h3>${esc(ch.title)}</h3></div>
      <button class="icon-btn plain" data-act="edit-challenge" data-id="${ch.id}" aria-label="${tr('Modifier')}">${icon('edit')}</button></div>
    <div class="muted small" style="margin:6px 0 12px">${esc(ch.description || tr('{0} étape{1}', ch.items.length, I18n.pl(ch.items.length)))}</div>
    ${ch.goal ? `<div class="ch-goal">${icon('target')} ${esc(ch.goal.title)} · ${esc(P.fmtDayMonth(ch.goal.date))}</div>` : ''}
    <div class="bar ${pct >= 100 ? 'green' : ''}"><div style="width:${pct}%"></div></div>
    <div class="muted small" style="margin-top:6px">${tr('{0} sur {1} faits', p.done, p.planned)}</div></div>`;
}
function viewChallenges() {
  const ym = S.today.slice(0, 7), all = S.state.challenges;
  const block = (title, list) => (list.length ? `<h2>${title}</h2><div class="grid two">${list.map(challengeCard).join('')}</div>` : '');
  return header({ eyebrow: tr('Un défi par mois, ou plus'), title: tr('Défis'),
    right: `<button class="btn primary" data-act="new-challenge">${icon('plus')} ${tr('Nouveau défi')}</button>` })
    + (all.length ? block(tr('En cours'), all.filter((c) => c.month === ym)) + block(tr('À venir'), all.filter((c) => c.month > ym)) + block(tr('Terminés'), all.filter((c) => c.month < ym).reverse())
      : `<div class="card empty">${hajaEmpty('target', 'attend')}<h3>${tr('Lance ton premier défi')}</h3><div>${tr("Choisis un mois, ce que tu veux faire et les jours. Chaque étape s'ajoute à tes journées.")}</div><div style="margin-top:14px"><button class="btn primary" data-act="new-challenge">${icon('plus')} ${tr('Nouveau défi')}</button></div></div>`);
}

/* ---------- Fenêtre : défi du mois ---------- */
function monthDates(ym, weekdays) {
  const [y, m] = ym.split('-').map(Number);
  const out = [];
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() !== m - 1) break;
    if (weekdays.includes(dt.getDay())) out.push(P.key(dt));
  }
  return out;
}
function nextFreeMonth() {
  const used = new Set(S.state.challenges.map((c) => c.month));
  let d = P.parse(S.today); d = new Date(d.getFullYear(), d.getMonth() + (d.getDate() > 24 ? 1 : 0), 1); // en fin de mois, on propose le suivant
  for (let i = 0; i < 24; i++) { const ym = `${d.getFullYear()}-${P.pad(d.getMonth() + 1)}`; if (!used.has(ym)) return ym; d.setMonth(d.getMonth() + 1); }
  return `${d.getFullYear()}-${P.pad(d.getMonth() + 1)}`;
}
function openChallengeSheet(id) {
  const existing = S.state.challenges.find((c) => c.id === id);
  const draft = existing ? JSON.parse(JSON.stringify(existing))
    : { id: 'c' + P.uid(), month: nextFreeMonth(), title: '', description: '', goal: null, items: [] };
  let when = 'week';
  const itemsHtml = () => draft.items.length ? draft.items.map((it) => `<div class="list-row" style="padding:10px 4px"><div class="grow"><div style="font-weight:600">${esc(it.title)}</div><div class="muted small">${it.detail ? `${esc(it.detail)} · ` : ''}${tr('{0} jour{1} ({2}{3})', it.dates.length, I18n.pl(it.dates.length), esc(it.dates.slice(0, 4).map(P.fmtTiny).join(', ')), it.dates.length > 4 ? '…' : '')}</div></div><button class="icon-btn plain" data-act="sheet" data-do="rmItem" data-id="${it.id}" aria-label="${tr('Retirer')}">${icon('trash')}</button></div>`).join('') : `<div class="muted small" style="padding:8px 0 4px">${tr("Aucune étape pour l'instant. Ajoute-les ci-dessous.")}</div>`;
  const whenHtml = () => when === 'week'
    ? `<div class="chips">${WD().map(([v, l]) => `<label class="chip"><input type="checkbox" name="wd" value="${v}" > ${l}</label>`).join('')}</div>`
    : `<input class="input" type="date" name="oneDate" value="${draft.month}-01">`;
  const body = () => `
    <div class="row" style="gap:14px;align-items:flex-start">
      <div class="field"><label>${tr('Mois')}</label><input class="input" type="month" name="month" value="${esc(draft.month)}"></div>
      <div class="field grow"><label>${tr('Nom du défi')}</label><input class="input" name="ctitle" value="${esc(draft.title)}" placeholder="${tr('30 jours de lecture')}"></div>
    </div>
    <div class="field"><label>${tr('Description')}</label><input class="input" name="cdesc" value="${esc(draft.description || '')}" placeholder="${tr('Ce que tu vises ce mois-ci')}"></div>
    <div class="row" style="gap:14px;align-items:flex-start">
      <div class="field grow"><label>${tr('Objectif final (facultatif)')}</label><input class="input" name="gtitle" value="${esc(draft.goal ? draft.goal.title : '')}" placeholder="${tr('Courir 10 km sans arrêt')}"></div>
      <div class="field"><label>${tr('Le')}</label><input class="input" type="date" name="gdate" value="${esc(draft.goal ? draft.goal.date : '')}"></div>
    </div>
    <div class="label" style="margin:6px 0 2px">${tr('Étapes du défi')}</div>
    <div id="ch-items">${itemsHtml()}</div>
    <div class="card pad" style="background:var(--card-2);box-shadow:none;margin-top:12px">
      <div class="row" style="gap:12px;align-items:flex-start">
        <div class="field grow"><label>${tr('Étape')}</label><input class="input" name="ititle" placeholder="${tr('Lire 10 pages')}"></div>
        <div class="field" style="width:170px"><label>${tr('Catégorie')}</label><select class="input" name="icat">${catOptions('autre')}</select></div>
      </div>
      <div class="row" style="gap:12px;align-items:flex-start">
        <div class="field grow"><label>${tr('Détail')}</label><input class="input" name="idetail" placeholder="${tr('Facultatif')}"></div>
        <div class="field" style="width:110px"><label>${tr('Répét.')}</label><input class="input" name="ireps" inputmode="decimal" placeholder="—"></div>
        <div class="field" style="width:100px"><label>Km</label><input class="input" name="ikm" inputmode="decimal" placeholder="—"></div>
      </div>
      <div class="field"><label>${tr('Quand ?')}</label>
        <div class="row" style="margin-bottom:8px">${seg('sheet-when', [['week', tr('Chaque semaine')], ['one', tr('Un seul jour')]], when)}</div>
        <div id="ch-when">${whenHtml()}</div></div>
      <button class="btn" data-act="sheet" data-do="addItem">${icon('plus')} ${tr('Ajouter au défi')}</button>
    </div>`;
  const syncDraft = () => { draft.month = fieldVal('month') || draft.month; draft.title = fieldVal('ctitle'); draft.description = fieldVal('cdesc');
    draft.goal = fieldVal('gtitle') ? { title: fieldVal('gtitle'), date: fieldVal('gdate') } : null; };
  openSheet({
    title: existing ? tr('Modifier le défi') : tr('Nouveau défi du mois'), wide: true, body: body(),
    foot: `${existing ? `<button class="btn danger left" data-act="sheet" data-do="delCh">${icon('trash')} ${tr('Supprimer le défi')}</button>` : ''}
      <button class="btn" data-act="close-sheet">${tr('Annuler')}</button><button class="btn primary" data-act="sheet" data-do="saveCh">${tr('Enregistrer')}</button>`,
    actions: {
      when(v) { syncDraft(); when = v; $('#ch-when').innerHTML = whenHtml(); document.querySelectorAll('#sheet-root [data-act="sheet-when"]').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); },
      addItem() {
        syncDraft();
        const title = fieldVal('ititle');
        if (!title) return showError(tr("Écris le nom de l'étape."));
        let dates;
        if (when === 'week') {
          const wds = [...document.querySelectorAll('#sheet-root [name="wd"]:checked')].map((x) => Number(x.value));
          if (!wds.length) return showError(tr('Coche au moins un jour de la semaine.'));
          dates = monthDates(draft.month, wds).filter((k) => k >= S.today || draft.month < S.today.slice(0, 7));
          if (!dates.length) return showError(tr('Ces jours sont déjà passés ce mois-ci. Choisis un autre mois ou un autre jour.'));
        } else {
          const d = fieldVal('oneDate'); if (!d) return showError(tr('Choisis un jour.')); dates = [d];
        }
        draft.items.push({ id: P.uid(), title, detail: fieldVal('idetail'), cat: fieldVal('icat'), reps: parseNum(fieldVal('ireps')), km: parseNum(fieldVal('ikm')), dates });
        $('#ch-items').innerHTML = itemsHtml();
        ['ititle', 'idetail', 'ireps', 'ikm'].forEach((n) => { $(`#sheet-root [name="${n}"]`).value = ''; });
        const e = $('#sheet-root .error'); if (e) e.remove();
      },
      rmItem(el) { draft.items = draft.items.filter((i) => i.id !== el.dataset.id); $('#ch-items').innerHTML = itemsHtml(); },
      saveCh() {
        syncDraft();
        if (!draft.title) return showError(tr('Donne un nom au défi.'));
        if (draft.goal && !draft.goal.date) return showError(tr("Choisis la date de l'objectif final."));
        if (fieldVal('ititle')) return showError(tr('Clique sur « Ajouter au défi » pour garder cette étape.'));
        if (!draft.items.length && !draft.goal) return showError(tr('Ajoute au moins une étape ou un objectif final.'));
        const i = S.state.challenges.findIndex((c) => c.id === draft.id);
        if (i >= 0) S.state.challenges[i] = draft; else S.state.challenges.push(draft);
        S.view = 'challenges';
        S.state.challenges.sort((a, b) => a.month.localeCompare(b.month));
        save(); closeSheet(); render({ anim: false }); toast(tr('Défi enregistré'));
      },
      async delCh() {
        if (!await ask({ title: tr('Supprimer ce défi et ses étapes ?'), text: draft.title })) return;
        S.state.challenges = S.state.challenges.filter((c) => c.id !== draft.id);
        save(); closeSheet(); render({ anim: false }); toast(tr('Défi supprimé'));
      },
    },
  });
}

/* ========================================================================
   4. POIDS
   ======================================================================== */
const sortedWeights = () => [...S.state.weights].sort((a, b) => a.date.localeCompare(b.date));
function delta(list, days) {
  if (list.length < 2) return null;
  const last = list[list.length - 1];
  const limit = days ? P.addDays(last.date, -days) : '0000';
  const first = list.find((w) => w.date >= limit);
  if (!first || first === last) return null;
  return last.kg - first.kg;
}
function deltaHtml(d) {
  if (d == null) return '<span class="muted">—</span>';
  const r = Math.round(d * 10) / 10;
  if (r === 0) return '0 kg';
  return `<span class="delta ${r < 0 ? 'down' : 'up'}">${r > 0 ? '+' : '−'}${num(Math.abs(r))} kg</span>`;
}
function weightChart(list) {
  if (!list.length) return `<div class="empty">${icon('scale')}<h3>${tr('Pas encore de pesée')}</h3><div>${tr('Note ton poids ci-dessus : la courbe apparaîtra ici.')}</div></div>`;
  const W = 760, H = 260, L = 46, R = 18, T = 16, B = 30;
  const kgs = list.map((w) => w.kg);
  let lo = Math.floor(Math.min(...kgs) - 0.5), hi = Math.ceil(Math.max(...kgs) + 0.5);
  if (hi - lo < 2) { lo -= 1; hi += 1; }
  const t0 = P.parse(list[0].date).getTime(), t1 = P.parse(list[list.length - 1].date).getTime();
  const x = (d) => (t1 === t0 ? L + (W - L - R) / 2 : L + ((P.parse(d).getTime() - t0) / (t1 - t0)) * (W - L - R));
  const y = (kg) => T + (1 - (kg - lo) / (hi - lo)) * (H - T - B);
  const pts = list.map((w) => [x(w.date), y(w.kg)]);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${path} L${pts[pts.length - 1][0].toFixed(1)},${H - B} L${pts[0][0].toFixed(1)},${H - B} Z`;
  const ticks = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 3);
  const xl = list.length > 2 ? [list[0], list[Math.floor(list.length / 2)], list[list.length - 1]] : list;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="wg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".25"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map((v) => `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}
    ${list.length > 1 ? `<path d="${area}" fill="url(#wg)"/><path class="line" d="${path}"/>` : ''}
    ${pts.map((p, i) => `<circle class="pt ${i === pts.length - 1 ? 'pt-last' : ''}" cx="${p[0]}" cy="${p[1]}" r="${list.length > 40 ? 2.5 : 4}"><title>${tr('{0} : {1} kg', esc(P.fmtShort(list[i].date)), num(list[i].kg))}</title></circle>`).join('')}
    ${xl.map((w) => `<text class="axis" x="${x(w.date)}" y="${H - 8}" text-anchor="middle">${esc(P.fmtTiny(w.date))}</text>`).join('')}
  </svg>`;
}
function viewWeight() {
  const all = sortedWeights();
  const last = all[all.length - 1];
  const shown = S.wRange === 'all' || !last ? all : all.filter((w) => w.date >= P.addDays(last.date, -Number(S.wRange)));
  const tile = (label, val, sub = '') => `<div class="card stat"><div class="stat-label">${label}</div><div class="stat-value" style="font-size:28px">${val}</div>${sub ? `<div class="stat-sub">${sub}</div>` : ''}</div>`;
  return header({ eyebrow: P.dow(S.today) === Number(S.state.settings.reminders.weighDay) ? tr("C'est le jour de la pesée") : tr('Suivi'), title: tr('Poids'), tabs: 'progress' })
    + `<div class="card pad" style="margin-bottom:14px"><div class="row wrap" style="gap:12px">
        <input class="input" type="date" id="w-date" value="${S.today}" aria-label="${tr('Date')}">
        <input class="input" id="w-kg" inputmode="decimal" placeholder="${last ? num(last.kg) : I18n.dec('75.0')}" style="width:140px;font-size:20px;font-weight:600" aria-label="${tr('Poids en kg')}">
        <span class="muted" style="font-weight:600">kg</span>
        <div class="grow"></div>
        <button class="btn primary" data-act="add-weight">${tr('Enregistrer')}</button></div>
        <div class="error" id="w-err" style="margin:8px 0 0"></div></div>
      <div class="grid four">
        ${tile(tr('Actuel'), last ? `${num(last.kg)}<small>kg</small>` : '—', last ? esc(P.fmtShort(last.date)) : '')}
        ${tile(tr('Depuis le début'), deltaHtml(delta(all, 0)), all.length ? tr('depuis le {0}', esc(P.fmtTiny(all[0].date))) : '')}
        ${tile(tr('Sur 7 jours'), deltaHtml(delta(all, 7)))}
        ${tile(tr('Sur 30 jours'), deltaHtml(delta(all, 30)))}
      </div>
      <div class="row spread" style="margin:36px 0 12px"><h2 style="margin:0">${tr('Courbe')}</h2>${seg('wrange', [['30', tr('30 jours')], ['90', tr('90 jours')], ['all', tr('Tout')]], S.wRange)}</div>
      <div class="card pad">${weightChart(shown)}</div>
      ${all.length ? `<h2>${tr('Historique')}</h2><div class="card">${[...all].reverse().map((w) => `<div class="list-row"><div class="grow">${esc(P.fmtLong(w.date))}</div><div style="font-weight:600;font-size:17px">${num(w.kg)} kg</div><button class="icon-btn plain" data-act="del-weight" data-date="${w.date}" aria-label="${tr('Supprimer')}">${icon('trash')}</button></div>`).join('')}</div>` : ''}`;
}

/* ========================================================================
   6. RÉGLAGES
   ======================================================================== */
function viewSettings() {
  const st = S.state.settings, r = st.reminders;
  const dayOpts = [1, 2, 3, 4, 5, 6, 0].map((d) => `<option value="${d}" ${Number(r.weighDay) === d ? 'selected' : ''}>${P.cap(P.DAYS[d])}</option>`).join('');
  const sw = (change, on) => `<label class="switch"><input type="checkbox" data-change="${change}" ${on ? 'checked' : ''}><span></span></label>`;
  return header({ eyebrow: 'ZID', title: tr('Réglages') })
    + `<h2 style="margin-top:0">${tr('Toi')}</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr('Ton prénom')}</div><div>${tr("Affiché sur l'écran Aujourd'hui et dans tes rappels.")}</div></div><input class="input" style="width:200px" maxlength="40" data-change="name" value="${esc(S.state.profile.name)}" placeholder="${tr('Prénom')}"></div>
        <div class="set-row"><div class="grow"><div>${tr('Langue')}</div><div>${tr("Toute l'appli, Mmi Lhaja et les rappels. Tes tâches et tes notes restent comme tu les as écrites.")}</div></div>${langSeg()}</div>
        <div class="set-row"><div class="grow"><div>${tr('Tutoriel')}</div><div>${tr("Refaire le tour de l'appli, menu par menu.")}</div></div><button class="btn" data-act="tour-start">${tr('Revoir')}</button></div>
      </div>

      <h2>${tr('Ta guide')}</h2>
      <div class="card settings-group">
        <div class="set-row">${hajaImg('visage', 'face').replace('.webp', '.png')}<div class="grow"><div>${esc(st.haja.name)}</div><div>« ${esc(HJ.speak('suite', S.state, { task: tr('lire 10 pages') }).text)} »</div></div>${sw('haja-on', st.haja.on)}</div>
        ${st.haja.on ? `<div class="set-row"><div class="grow"><div>${tr('Son caractère')}</div></div>${seg('haja-tone', [['douce', tr('Douce')], ['taquine', tr('Taquine')], ['stricte', tr('Stricte')]], st.haja.tone)}</div>
        <div class="set-row"><div class="grow"><div>${tr("Elle t'appelle")}</div></div>${seg('haja-call', CALL_LABELS(S.state.profile.name), st.haja.call)}</div>
        <div class="set-row"><div class="grow"><div>${tr('Son nom')}</div></div><input class="input" style="width:200px" maxlength="30" data-change="haja-name" value="${esc(st.haja.name)}"></div>
        <div class="set-row"><div class="grow"><div>${tr('Sa voix')}</div><div>${tr('Elle te parle en darija quand tu finis ta journée, quand tu donnes ou quand tu épargnes.')}</div></div><button class="btn small" data-act="haja-listen">${icon('play')} ${tr('Écouter')}</button>${sw('fx-voice', st.fx.voice)}</div>` : ''}
      </div>

      <h2>${tr('Modules')}</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr('Prières')}</div><div>${tr('Horaires selon ta ville, mosquées proches et adhan.')}</div></div>${sw('module-prayers', st.modules.prayers)}</div>
        <div class="set-row"><div class="grow"><div>${tr('Douaas')}</div><div>${tr('Le matin, dans la journée, le soir et avant de dormir.')}</div></div>${sw('module-duaa', st.modules.duaa)}</div>
        <div class="set-row"><div class="grow"><div>${tr('Suivi du poids')}</div><div>${tr('Un onglet Poids dans Progression, avec ta courbe.')}</div></div>${sw('module-weight', st.modules.weight)}</div>
        <div class="set-row"><div class="grow"><div>${tr('Sadaqa et épargne')}</div><div>${tr('Donner un peu chaque semaine, et mettre de côté pour tes projets.')}</div></div>${sw('module-giving', st.modules.giving)}</div>
        <div class="set-row soon"><div class="grow"><div>${tr('Ramadan')}</div><div>${tr('Le ftour, le shour, tes jours jeûnés et ta lecture du Coran.')}</div></div><span class="badge soft">${tr('Bientôt')}</span></div>
      </div>

      <h2>${tr('Apparence')}</h2>
      <div class="card settings-group"><div class="set-row"><div class="grow"><div>${tr("Mode d'affichage")}</div><div>${tr('Automatique suit le réglage de Windows.')}</div></div>
        ${seg('theme', [['system', `${icon('auto')} ${tr('Auto')}`], ['light', `${icon('sun')} ${tr('Clair')}`], ['dark', `${icon('moon')} ${tr('Sombre')}`]], st.theme)}</div>
        <div class="set-row"><div class="grow"><div>${tr('Animations')}</div><div>${tr('Les étoiles et la fête quand tu finis ta journée.')}</div></div>${sw('fx-anim', st.fx.anim)}</div>
        <div class="set-row"><div class="grow"><div>${tr('Sons')}</div><div>${tr('Quelques notes quand tu coches une tâche.')}</div></div>${sw('fx-sound', st.fx.sound)}</div></div>

      <h2>${tr('Rappels')}</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr('Notifications Windows')}</div><div>${tr("L'appli doit être ouverte ou près de l'horloge.")}</div></div>${sw('rem-enabled', r.enabled)}</div>
        <div class="set-row"><div class="grow"><div>${tr("Ce que tu as à faire aujourd'hui")}</div><div>${tr('Tous les jours.')}</div></div><input class="input" type="time" data-change="rem-time" data-key="daily" value="${esc(r.daily)}"></div>
        <div class="set-row"><div class="grow"><div>${tr("Ce qu'il reste à faire")}</div><div>${tr("Le soir, seulement s'il reste des tâches.")}</div></div><input class="input" type="time" data-change="rem-time" data-key="evening" value="${esc(r.evening)}"></div>
        ${st.modules.weight ? `<div class="set-row"><div class="grow"><div>${tr('Noter ton poids')}</div><div>${tr('Une fois par semaine.')}</div></div>
          <select class="input" style="width:auto" data-change="rem-day">${dayOpts}</select><input class="input" type="time" data-change="rem-time" data-key="weighTime" value="${esc(r.weighTime)}"></div>` : ''}
        <div class="set-row"><div class="grow"><div>${tr('Essayer')}</div><div>${tr('Envoie un rappel maintenant pour voir à quoi il ressemble.')}</div></div><button class="btn" data-act="test-notif">${icon('bell')} ${tr('Tester')}</button></div>
      </div>

      <h2>${tr('Démarrage')}</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr("Lancer ZID quand j'allume le PC")}</div>
          <div>${!S.info.packaged ? tr("Disponible dans l'appli installée.") : S.info.autostartBlocked ? `<span class="warn">${tr('Windows l’a bloqué. Ouvre le Gestionnaire des tâches (Ctrl + Maj + Échap), onglet « Applications de démarrage », et active « ZID ».')}</span>` : tr('ZID se lance tout seul, prêt pour tes rappels.')}</div></div>${sw('autostart', S.info.autostart)}</div>
        <div class="set-row ${S.info.autostart ? '' : 'off'}"><div class="grow"><div>${tr('Au démarrage du PC')}</div><div>${tr("Ouvrir la fenêtre, ou rester discret près de l'horloge.")}</div></div>
          ${seg('start-open', [['open', tr('Ouvrir la fenêtre')], ['tray', tr("Près de l'horloge")]], st.startOpen === false ? 'tray' : 'open')}</div>
      </div>

      <h2>${tr('Ordinateur')}</h2>
      <div class="card settings-group"><div class="set-row"><div class="grow"><div>${tr('Arrêt du PC')}</div><div>${tr("Éteindre, mettre en veille ou redémarrer à l'heure que tu veux.")}</div></div><button class="btn" data-act="nav" data-view="shutdown">${icon('power')} ${tr('Programmer')}</button></div></div>

      <h2>${tr('Mes données')}</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr('Tout reste sur ce PC')}</div><div class="selectable" style="word-break:break-all">${esc(S.info.dataFile || '')}</div></div><button class="btn" data-act="open-folder">${icon('folder')} ${tr('Ouvrir')}</button></div>
        <div class="set-row"><div class="grow"><div>${tr('Sauvegarde')}</div><div>${tr('Une copie automatique est faite chaque jour. Tu peux aussi en exporter une (sur une clé USB par exemple).')}</div></div>
          <button class="btn" data-act="export">${tr('Exporter')}</button><button class="btn" data-act="import">${tr('Importer')}</button></div>
      </div>
      <h2>${tr('Mises à jour')}</h2>
      <div class="card settings-group"><div class="set-row"><div class="grow"><div>${tr('ZID version {0}', esc(S.info.version || ''))}</div><div>${tr('ZID cherche tout seul les nouvelles versions. Rien ne s’installe sans toi.')}</div></div>
        <button class="btn" data-act="news-open">${tr('Nouveautés')}</button><button class="btn" data-act="update-check">${icon('refresh')} ${tr('Chercher')}</button></div></div>`;
}

/* ========================================================================
   CALENDRIER : le mois entier, tes tâches et tes événements
   ======================================================================== */
const eventsOn = (k) => S.state.events.filter((e) => e.date === k).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
const eventRow = (e) => `<div class="ev-row" data-act="edit-event" data-id="${e.id}">
    <span class="ev-time">${e.time ? esc(e.time) : tr('Journée')}</span>
    <div class="grow"><div class="ev-title">${esc(e.title)}</div>${e.note ? `<div class="muted small">${esc(e.note)}</div>` : ''}</div>
    ${icon('right', 'ev-chev')}</div>`;
function eventsCard(k) {
  const evs = eventsOn(k);
  if (!evs.length) return '';
  return `<div class="card events-card"><div class="events-head">${icon('clock')} ${tr('Agenda')}</div>${evs.map(eventRow).join('')}</div>`;
}
function viewCalendar() {
  const ym = S.calMonth;
  const first = `${ym}-01`;
  const cells = [];
  let k = P.mondayOf(first);
  do { for (let i = 0; i < 7; i++) { cells.push(k); k = P.addDays(k, 1); } } while (k.slice(0, 7) === ym);
  const goals = new Set(P.goals(S.state).map((g) => g.date));
  const grid = cells.map((d) => {
    const tasks = P.getTasks(S.state, d);
    const done = tasks.filter((t) => t.done).length;
    const evs = eventsOn(d);
    const pct = tasks.length ? (done / tasks.length) * 100 : 0;
    const state = !tasks.length ? '' : done === tasks.length ? 'full' : d < S.today ? 'partial' : 'todo';
    return `<div class="cal-cell ${d.slice(0, 7) !== ym ? 'out' : ''} ${d === S.today ? 'today' : ''} ${d === S.calSel ? 'sel' : ''}" data-act="cal-sel" data-date="${d}">
      <div class="row spread"><span class="cal-num">${P.parse(d).getDate()}</span>${goals.has(d) ? icon('target', 'cal-goal') : ''}</div>
      ${evs.slice(0, 2).map((e) => `<div class="cal-ev">${e.time ? `<b>${esc(e.time)}</b> ` : ''}${esc(e.title)}</div>`).join('')}
      ${evs.length > 2 ? `<div class="cal-more">+${evs.length - 2}</div>` : ''}
      ${tasks.length ? `<div class="cal-bar ${state}"><div style="width:${pct}%"></div></div>` : ''}
    </div>`;
  }).join('');
  const sel = S.calSel;
  const tasks = P.getTasks(S.state, sel);
  const evs = eventsOn(sel);
  const [y, m] = ym.split('-').map(Number);
  const right = `<button class="icon-btn" data-act="cal-shift" data-n="-1" aria-label="${tr('Mois précédent')}">${icon('left')}</button>
    ${ym === S.today.slice(0, 7) ? '' : `<button class="btn small" data-act="cal-today">${tr("Aujourd'hui")}</button>`}
    <button class="icon-btn" data-act="cal-shift" data-n="1" aria-label="${tr('Mois suivant')}">${icon('right')}</button>
    <button class="btn primary" data-act="add-event" style="margin-left:6px">${icon('plus')} ${tr('Événement')}</button>`;
  return header({ eyebrow: String(y), title: P.cap(P.MONTHS[m - 1]), tabs: 'planning', right })
    + `<div class="card cal">
        <div class="cal-head">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div>${P.DAYS_SHORT[d]}</div>`).join('')}</div>
        <div class="cal-grid">${grid}</div>
      </div>
      <div class="row spread" style="margin:28px 0 12px"><h2 style="margin:0">${esc(P.fmtLong(sel))}</h2>
        <button class="btn ghost" data-act="open-day" data-date="${sel}">${tr('Ouvrir la journée')} ${icon('right')}</button></div>
      <div class="grid two">
        <div class="card"><div class="events-head">${icon('clock')} ${tr('Agenda')}</div>
          ${evs.length ? evs.map(eventRow).join('') : `<div class="muted small" style="padding:4px 20px 16px">${tr('Aucun événement.')}</div>`}
          <div style="padding:4px 12px 12px"><button class="btn ghost small" data-act="add-event" data-date="${sel}">${icon('plus')} ${tr('Ajouter un événement')}</button></div></div>
        <div class="card"><div class="events-head">${icon('check')} ${tr('Tâches')}</div>
          <div class="day-tasks" style="padding:4px 16px 16px">${tasks.length ? tasks.map((t) => `<div class="mini ${t.done ? 'done' : ''} ${t.goal ? 'goal' : ''}" data-act="toggle" data-date="${sel}" data-id="${esc(t.id)}"><span class="dot">${icon('check')}</span><span>${esc(t.title)}</span></div>`).join('') : `<div class="day-rest">${tr('Repos')}</div>`}</div></div>
      </div>`;
}
function openEventSheet(id, dateKey) {
  const e = S.state.events.find((x) => x.id === id);
  const d = e || { date: dateKey || S.calSel || S.today, time: '', title: '', note: '' };
  openSheet({
    title: e ? tr("Modifier l'événement") : tr('Nouvel événement'),
    body: `<div class="field"><label>${tr('Quoi ?')}</label><input class="input" name="title" value="${esc(d.title)}" placeholder="${tr('Rendez-vous')}"></div>
      <div class="row" style="gap:14px">
        <div class="field"><label>${tr('Jour')}</label><input class="input" type="date" name="date" value="${d.date}"></div>
        <div class="field"><label>${tr('Heure (facultatif)')}</label><input class="input" type="time" name="time" value="${esc(d.time || '')}"></div>
      </div>
      <div class="field"><label>${tr('Note')}</label><input class="input" name="note" value="${esc(d.note || '')}" placeholder="${tr('Adresse, à apporter…')}"></div>`,
    foot: `${e ? `<button class="btn danger left" data-act="sheet" data-do="del">${icon('trash')} ${tr('Supprimer')}</button>` : ''}
      <button class="btn" data-act="close-sheet">${tr('Annuler')}</button><button class="btn primary" data-primary data-act="sheet" data-do="save">${tr('Enregistrer')}</button>`,
    actions: {
      save() {
        const v = { title: fieldVal('title'), date: fieldVal('date'), time: fieldVal('time'), note: fieldVal('note') };
        if (!v.title) return showError(tr("Écris le nom de l'événement."));
        if (!v.date) return showError(tr('Choisis un jour.'));
        if (e) Object.assign(e, v); else S.state.events.push({ id: 'e' + P.uid(), ...v });
        S.calSel = v.date; S.calMonth = v.date.slice(0, 7);
        save(); closeSheet(); render({ anim: false }); toast(tr('Événement enregistré'));
      },
      del() { S.state.events = S.state.events.filter((x) => x.id !== id); save(); closeSheet(); render({ anim: false }); toast(tr('Événement supprimé')); },
    },
  });
}

/* ========================================================================
   NOTES : des post-it colorés, que tu peux poser sur le bureau
   ======================================================================== */
const N = window.Notes;
// Surligne le mot cherché
function hl(text, q) {
  const t = esc(text);
  if (!q) return t;
  const re = new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  return t.replace(re, (m) => `<mark>${m}</mark>`);
}
const liveNotes = () => S.state.notes.filter((n) => !n.deletedAt);
function filteredNotes() {
  const q = norm(S.nq);
  let list = S.nf === 'trash' ? S.state.notes.filter((n) => n.deletedAt) : liveNotes();
  if (S.nf === 'desktop') list = list.filter((n) => n.desktop);
  if (S.nf === 'star') list = list.filter((n) => n.star);
  if (S.nf === 'important') list = list.filter((n) => n.important);
  if (S.ncolor) list = list.filter((n) => n.color === S.ncolor);
  if (q) list = list.filter((n) => norm(`${n.title} ${n.body}`).includes(q));
  return list.sort((a, b) => (S.nf === 'trash' ? b.deletedAt - a.deletedAt : a.order - b.order));
}
function noteWhen(t) {
  const min = Math.round((Date.now() - t) / 60000);
  if (min < 1) return tr("Modifiée à l'instant");
  if (min < 60) return tr('Modifiée il y a {0} min', min);
  const d = new Date(t), k = P.key(d);
  if (k === S.today) return tr('Modifiée à {0}:{1}', P.pad(d.getHours()), P.pad(d.getMinutes()));
  if (k === P.addDays(S.today, -1)) return tr('Modifiée hier');
  return tr('Modifiée le {0}', P.fmtTiny(k));
}
function noteLines(n, max = 9) {
  const q = S.nq.trim();
  let ls = N.lines(n.body);
  if (!n.title.trim()) ls = ls.slice(1); // la 1re ligne sert déjà de titre
  while (ls.length && !ls[0].text.trim()) ls.shift();
  const more = ls.length > max;
  const html = ls.slice(0, max).map((l) => {
    if (l.type === 'todo') return `<div class="nl todo ${l.done ? 'done' : ''}"><button class="nbox" data-act="note-todo" data-id="${n.id}" data-i="${l.i}" aria-label="${tr('Cocher')}">${l.done ? icon('check') : ''}</button><span>${hl(l.text, q)}</span></div>`;
    if (l.type === 'bullet') return `<div class="nl bullet"><span>${hl(l.text, q)}</span></div>`;
    return l.text.trim() ? `<div class="nl">${hl(l.text, q)}</div>` : '<div class="nl gap"></div>';
  }).join('');
  return html + (more ? '<div class="nl more">…</div>' : '');
}
function noteCard(n) {
  const trash = !!n.deletedAt;
  const tools = trash
    ? `<button class="pill" data-act="note-restore" data-id="${n.id}">${icon('restore')} ${tr('Remettre')}</button>
       <button class="pill" data-act="note-purge" data-id="${n.id}">${icon('trash')} ${tr('Effacer')}</button>`
    : `<div class="pi-tools-h">
        <button class="pin imp ${n.important ? 'on' : ''}" data-act="note-imp" data-id="${n.id}" title="${n.important ? tr('Ne plus marquer important') : tr('Marquer important')}" aria-label="${tr('Important')}">${icon('flag')}</button>
        <button class="pin star ${n.star ? 'on' : ''}" data-act="note-star" data-id="${n.id}" title="${n.star ? tr('Retirer des favoris') : tr('Ajouter aux favoris')}" aria-label="${tr('Favori')}">${icon('star')}</button>
        <button class="pin ${n.desktop ? 'on' : ''}" data-act="note-desk" data-id="${n.id}" title="${n.desktop ? tr('Retirer du bureau') : tr('Afficher sur le bureau')}" aria-label="${n.desktop ? tr('Retirer du bureau') : tr('Afficher sur le bureau')}">${icon('pin')}</button></div>`;
  const badges = [remindBadge(n), n.important ? `<span class="pi-badge imp">${icon('flag')} ${tr('Important')}</span>` : '', n.star ? `<span class="pi-badge star">${icon('star')} ${tr('Favori')}</span>` : '', n.desktop ? `<span class="pi-badge">${icon('pin')} ${tr('Sur le bureau')}</span>` : ''].join('');
  return `<div class="pi c-${n.color} ${trash ? 'trashed' : ''} ${n.important ? 'is-imp' : ''}" ${trash ? '' : 'data-act="open-note" draggable="true"'} data-id="${n.id}" style="--nbg:${N.COLORS[n.color].bg}">
    <div class="pi-head"><div class="pi-title">${hl(N.title(n), S.nq.trim())}</div>${trash ? '' : tools}</div>
    <div class="pi-body">${noteLines(n)}</div>
    <div class="pi-meta">${!trash && badges ? badges : esc(trash ? tr('Dans la corbeille · effacée dans {0} j', Math.max(1, N.TRASH_DAYS - Math.floor((Date.now() - n.deletedAt) / 864e5))) : noteWhen(n.updatedAt))}</div>
    ${trash ? `<div class="pi-trash">${tools}</div>` : ''}
  </div>`;
}
function noteGrid() {
  const list = filteredNotes();
  if (list.length) return `<div class="pi-grid">${list.map(noteCard).join('')}</div>`;
  if (S.nq || S.ncolor) return `<div class="card empty">${icon('search')}<h3>${tr('Aucune note trouvée')}</h3><div>${tr('Essaie un autre mot ou une autre couleur.')}</div></div>`;
  if (S.nf === 'trash') return `<div class="card empty">${icon('trash')}<h3>${tr('La corbeille est vide')}</h3><div>${tr('Les notes supprimées restent ici {0} jours.', N.TRASH_DAYS)}</div></div>`;
  if (S.nf === 'star') return `<div class="card empty">${icon('star')}<h3>${tr('Aucun favori')}</h3><div>${tr("Clique sur l'étoile d'une note pour la retrouver ici.")}</div></div>`;
  if (S.nf === 'important') return `<div class="card empty">${icon('flag')}<h3>${tr('Aucune note importante')}</h3><div>${tr("Clique sur le drapeau d'une note pour la marquer importante.")}</div></div>`;
  if (S.nf === 'desktop') return `<div class="card empty">${icon('pin')}<h3>${tr('Aucune note sur le bureau')}</h3><div>${tr("Clique sur l'épingle d'une note : elle reste affichée sur ton écran,")}<br>${tr("même quand l'appli est fermée.")}</div></div>`;
  return `<div class="card empty">${icon('sticky')}<h3>${tr('Écris ta première note')}</h3><div>${tr("Courses, idées, ressentis après l'entraînement…")}</div>
    <div style="margin-top:14px"><button class="btn primary" data-act="new-note">${icon('plus')} ${tr('Nouvelle note')}</button></div></div>`;
}
function viewNotes() {
  const live = liveNotes();
  const counts = { all: live.length, desktop: live.filter((n) => n.desktop).length, star: live.filter((n) => n.star).length, important: live.filter((n) => n.important).length, trash: S.state.notes.length - live.length };
  const filters = seg('nfilter', [['all', `${tr('Toutes')} <span class="cnt">${counts.all}</span>`], ['star', `${icon('star')} ${tr('Favoris')} <span class="cnt">${counts.star}</span>`], ['important', `${icon('flag')} ${tr('Importantes')} <span class="cnt">${counts.important}</span>`], ['desktop', `${icon('pin')} ${tr('Sur le bureau')} <span class="cnt">${counts.desktop}</span>`], ['trash', `${tr('Corbeille')} <span class="cnt">${counts.trash}</span>`]], S.nf);
  const dots = N.COLOR_IDS.map((c) => `<button class="cdot ${S.ncolor === c ? 'on' : ''}" data-act="ncolor" data-v="${c}" title="${N.COLORS[c].label}" style="background:${N.COLORS[c].bg}"></button>`).join('');
  return header({ eyebrow: tr('{0} note{1}', counts.all, I18n.pl(counts.all)), title: tr('Notes'),
    right: `<div class="search nsearch">${icon('search')}<input class="input" type="search" data-input="nsearch" placeholder="${tr('Chercher dans {0} note{1}', counts.all, I18n.pl(counts.all))}" value="${esc(S.nq)}"></div>
      <button class="btn primary" data-act="new-note" title="${tr('Raccourci : Ctrl + N')}">${icon('plus')} ${tr('Nouvelle note')} <span class="kbd">Ctrl N</span></button>` })
    + `<div class="pi-bar">${filters}<div class="cdots">${dots}</div>
        ${S.nf === 'trash' && counts.trash ? `<button class="btn small" data-act="note-empty" style="margin-left:auto">${tr('Vider la corbeille')}</button>` : ''}</div>
      <div id="note-grid">${noteGrid()}</div>`;
}
// Rappel sur une note : une notification Windows à la date et l'heure choisies
const fmtRemind = (v) => { const [d, t] = v.split('T'); return `${d === S.today ? tr("Aujourd'hui") : d === P.addDays(S.today, 1) ? tr('Demain') : P.fmtShort(d)} ${tr('à')} ${I18n.en ? t : t.replace(':', 'h')}`; };
const remindFuture = (n) => n.remindAt && new Date(n.remindAt) > new Date();
function remindBadge(n) { return remindFuture(n) ? `<span class="pi-badge">${icon('bell')} ${esc(fmtRemind(n.remindAt))}</span>` : ''; }
function remindPill(n) {
  const on = remindFuture(n);
  return `<button class="pill ${on ? 'on' : ''}" data-act="note-remind" title="${tr('Recevoir un rappel pour cette note')}">${icon('bell')} ${on ? esc(fmtRemind(n.remindAt)) : tr('Rappel')}</button>
    ${on ? `<button class="pi-ib" data-act="note-unremind" title="${tr('Enlever le rappel')}" aria-label="${tr('Enlever le rappel')}">${icon('bell-off')}</button>` : ''}
    <input id="n-remind" class="hidden-picker" type="datetime-local" data-change="note-remind" value="${esc(n.remindAt || '')}" tabindex="-1" aria-hidden="true">`;
}
function refreshRemind() { const n = currentNote(); const w = $('#n-remind-wrap'); if (n && w) w.innerHTML = remindPill(n); }

// Favori / Important : un clic pour mettre, un clic pour enlever
function noteFlag(el, key, on, off) {
  const n = S.state.notes.find((x) => x.id === el.dataset.id); if (!n) return;
  n[key] = !n[key]; save(); toast(n[key] ? on : off);
  if (S.sheet && S.sheet.note) el.classList.toggle('on', n[key]); else render({ anim: false });
}

/* ---------- Glisser-déposer des notes : la note prend la place de l'autre ---------- */
let dragEl = null;
// Anime le déplacement : chaque note glisse de son ancienne place à la nouvelle
function flip(grid, change) {
  const els = [...grid.children];
  const before = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
  change();
  for (const el of els) {
    const a = before.get(el), b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (!dx && !dy) continue;
    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    el._moving = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.style.transition = 'transform 0.3s cubic-bezier(.2, .9, .3, 1)';
      el.style.transform = '';
    }));
    clearTimeout(el._t);
    el._t = setTimeout(() => { el._moving = false; el.style.transition = ''; }, 340);
  }
}
document.addEventListener('dragstart', (e) => {
  const c = e.target.closest && e.target.closest('.pi[draggable="true"]');
  if (!c) return;
  dragEl = c;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', c.dataset.id);
  c.parentElement.classList.add('sorting');
  setTimeout(() => c.classList.add('dragging'), 0);
});
document.addEventListener('dragover', (e) => {
  if (!dragEl) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const over = e.target.closest && e.target.closest('.pi');
  const grid = dragEl.parentElement;
  if (!over || over === dragEl || over.parentElement !== grid || over._moving) return;
  const kids = [...grid.children];
  const after = kids.indexOf(over) > kids.indexOf(dragEl);
  flip(grid, () => grid.insertBefore(dragEl, after ? over.nextSibling : over));
});
document.addEventListener('drop', (e) => { if (dragEl) e.preventDefault(); });
document.addEventListener('dragend', () => {
  if (!dragEl) return;
  const grid = dragEl.parentElement;
  dragEl.classList.remove('dragging');
  grid.classList.remove('sorting');
  dragEl = null;
  // Enregistre le nouvel ordre (les notes cachées par un filtre gardent leur place)
  const ids = [...grid.querySelectorAll('.pi')].map((el) => el.dataset.id);
  const notes = ids.map((id) => S.state.notes.find((n) => n.id === id)).filter(Boolean);
  const slots = notes.map((n) => n.order).sort((a, b) => a - b);
  let changed = false;
  notes.forEach((n, i) => { if (n.order !== slots[i]) { n.order = slots[i]; changed = true; } });
  if (changed) save();
});

function refreshNotes() { if (S.view === 'notes' && !S.sheet) render({ anim: false }); }
function currentNote() { return S.state.notes.find((x) => x.id === S.noteId); }
function touchNote(n) { n.updatedAt = Date.now(); save(); }

// Grande note ouverte au centre pour écrire
function openNoteEditor(id) {
  const n = S.state.notes.find((x) => x.id === id);
  if (!n) return;
  S.noteId = id;
  S.sheet = { note: true, onClose() {
    const c = currentNote();
    if (c && !c.title.trim() && !c.body.trim() && !c.desktop) S.state.notes = S.state.notes.filter((x) => x !== c);
    S.noteId = null; save(); render({ anim: false });
  } };
  $('#sheet-root').innerHTML = `<div class="overlay" data-act="sheet-bg"><div class="pi-sheet" role="dialog" aria-modal="true" style="--nbg:${N.COLORS[n.color].bg}">
      <div class="pi-sheet-bar">
        <div class="cdots">${N.COLOR_IDS.map((c) => `<button class="cdot ${n.color === c ? 'on' : ''}" data-act="note-color" data-v="${c}" title="${N.COLORS[c].label}" style="background:${N.COLORS[c].bg}"></button>`).join('')}</div>
        <div class="grow"></div>
        <button class="pi-ib imp ${n.important ? 'on' : ''}" data-act="note-imp" data-id="${n.id}" title="${tr('Important')}" aria-label="${tr('Important')}">${icon('flag')}</button>
        <button class="pi-ib star ${n.star ? 'on' : ''}" data-act="note-star" data-id="${n.id}" title="${tr('Favori')}" aria-label="${tr('Favori')}">${icon('star')}</button>
        <button class="pill ${n.desktop ? 'on' : ''}" data-act="note-desk" data-id="${n.id}">${icon('pin')} ${n.desktop ? tr('Sur le bureau') : tr('Afficher sur le bureau')}</button>
        <button class="pi-ib" data-act="note-del" title="${tr('Mettre à la corbeille')}" aria-label="${tr('Supprimer')}">${icon('trash')}</button>
        <button class="pi-ib" data-act="close-sheet" title="${tr('Fermer')}" aria-label="${tr('Fermer')}">${icon('x')}</button>
      </div>
      <input class="pi-in-title" data-input="note-title" value="${esc(n.title)}" placeholder="${tr('Titre')}">
      <div class="pi-view" data-act="note-edit">${noteViewHtml(n)}</div>
      <textarea class="pi-in-body" data-input="note-body" placeholder="${tr('Écris ici…')}" hidden>${esc(n.body)}</textarea>
      <div class="pi-tools">
        <button class="pill" data-act="note-fmt" data-v="bullet">${icon('list')} ${tr('Liste')}</button>
        <button class="pill" data-act="note-fmt" data-v="todo">${icon('checks')} ${tr('Cases à cocher')}</button>
        <span id="n-remind-wrap">${remindPill(n)}</span>
        <span class="pi-saved">${icon('check')} ${tr('Enregistré')}</span>
      </div>
    </div></div>`;
  if (!n.title && !n.body) $('.pi-in-title').focus();
}
// Affichage de la note ouverte : vraies cases à cocher et puces
function noteViewHtml(n) {
  if (!n.body.trim()) return `<div class="nl ph">${tr('Clique ici pour écrire…')}</div>`;
  return N.lines(n.body).map((l) => {
    if (l.type === 'todo') return `<div class="nl todo ${l.done ? 'done' : ''}"><button class="nbox" data-act="note-tick" data-i="${l.i}" aria-label="${tr('Cocher')}">${l.done ? icon('check') : ''}</button><span>${esc(l.text) || '&nbsp;'}</span></div>`;
    if (l.type === 'bullet') return `<div class="nl bullet"><span>${esc(l.text) || '&nbsp;'}</span></div>`;
    return `<div class="nl">${esc(l.text) || '&nbsp;'}</div>`;
  }).join('');
}
// Passe en mode écriture (r = texte et position du curseur à mettre)
function noteEdit(r) {
  const ta = $('.pi-in-body'); if (!ta) return;
  $('.pi-view').hidden = true; ta.hidden = false;
  if (r) { ta.value = r.text; INP['note-body'](ta); }
  ta.focus();
  const c = r ? r.cursor : ta.value.length;
  ta.setSelectionRange(c, c);
}
function noteShowView() {
  const ta = $('.pi-in-body'), n = currentNote();
  if (!ta || !n || ta.hidden) return;
  ta.hidden = true; $('.pi-view').hidden = false; $('.pi-view').innerHTML = noteViewHtml(n);
}

/* ========================================================================
   ARRÊT DU PC : éteindre, mettre en veille ou redémarrer à l'heure choisie
   ======================================================================== */
const hm = (d) => `${P.pad(d.getHours())}:${P.pad(d.getMinutes())}`;
function shutdownSettings() { return (S.state.settings.shutdown = SD.fix(S.state.settings.shutdown)); }
function viewShutdown() {
  const sd = shutdownSettings();
  const t = SD.next(sd);
  const tomorrow = t && P.diffDays(S.today, SD.key(t)) === 1;
  const hero = t
    ? `<div class="card off-hero on"><div class="off-dot">${icon('power')}</div>
        <div class="grow"><div class="off-sub">${tr('Le PC {0} {1}à', SD.LABEL[sd.action], tomorrow ? tr('demain ') : '')}</div><div class="off-time">${hm(t)}</div>
          <div class="off-sub" id="off-left">${SD.left(t)}${sd.daily ? tr(' · tous les soirs') : ''}</div></div>
        <div class="off-actions"><button class="btn danger" data-act="off-cancel">${sd.daily ? (tomorrow ? tr('Annuler demain') : tr('Annuler ce soir')) : tr('Annuler l’arrêt')}</button>
          ${sd.daily ? `<button class="btn ghost small" data-act="off-stop">${tr('Arrêter tous les soirs')}</button>` : ''}</div></div>`
    : `<div class="card off-hero"><div class="off-dot">${icon('power')}</div>
        <div class="grow"><div class="off-none">${tr('Aucun arrêt prévu')}</div><div class="off-sub">${tr('Choisis ci-dessous quand éteindre ton PC.')}</div></div></div>`;
  const sw = (change, on) => `<label class="switch"><input type="checkbox" data-change="${change}" ${on ? 'checked' : ''}><span></span></label>`;
  return header({ eyebrow: `<button class="linkish" data-act="nav" data-view="settings">${tr('Réglages')}</button>`, title: tr('Arrêt du PC'), subtitle: tr('Programme l’extinction de ton ordinateur.') })
    + hero
    + `<h2 style="margin-top:0">${tr('Quand')}</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr('Dans')}</div><div>${tr('À partir de maintenant.')}</div></div>
          <div class="chips">${[[30, '30 min'], [60, '1 h'], [120, '2 h']].map(([m, l]) => `<button class="chip" data-act="off-in" data-min="${m}">${l}</button>`).join('')}</div></div>
        <div class="set-row"><div class="grow"><div>${tr('À une heure précise')}</div><div>${sd.daily ? tr('Chaque soir à cette heure.') : tr('Aujourd’hui, ou demain si l’heure est passée.')}</div></div>
          <input class="input" type="time" data-change="off-time" value="${esc(sd.time)}"></div>
        <div class="set-row"><div class="grow"><div>${tr('Tous les soirs')}</div><div>${tr('Recommence chaque jour à la même heure.')}</div></div>${sw('off-daily', sd.daily)}</div>
      </div>
      <h2>${tr('Que faire')}</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr('Action')}</div><div>${sd.action === 'sleep' ? tr('La veille garde tes fenêtres ouvertes.') : tr('Les programmes ouverts seront fermés : pense à enregistrer.')}</div></div>
          ${seg('off-action', [['off', tr('Éteindre')], ['sleep', tr('Mettre en veille')], ['restart', tr('Redémarrer')]], sd.action)}</div>
        <div class="set-row"><div class="grow"><div>${tr('Prévenir avant')}</div><div>${tr('Une notification, et l’appli s’ouvre ici pour annuler si besoin.')}</div></div>
          ${seg('off-warn', [['1', '1 min'], ['5', '5 min'], ['10', '10 min']], String(sd.warn))}</div>
      </div>
      <div class="off-go"><button class="btn primary" data-act="off-set">${icon('power')} ${sd.daily ? tr('Tous les soirs à {0}', esc(sd.time)) : tr('Programmer à {0}', esc(sd.time))}</button></div>`;
}
function shutdownSaved() {
  const sd = shutdownSettings(), t = SD.next(sd);
  save(); render({ anim: false });
  if (t) toast(tr('Le PC {0} à {1}', SD.LABEL[sd.action], hm(t)));
}
// Met à jour le « dans 2 h 26 min » sans tout redessiner
setInterval(() => {
  const el = document.getElementById('off-left'); if (!el || !S.state) return;
  const sd = shutdownSettings(), t = SD.next(sd);
  if (!t) return render({ anim: false });
  el.textContent = SD.left(t) + (sd.daily ? tr(' · tous les soirs') : '');
}, 15 * 1000);

/* ========================================================================
   PRIÈRES : horaires selon ta position, mosquées proches, adhan
   ======================================================================== */
const prSettings = () => (S.state.settings.prayer = PR.fix(S.state.settings.prayer));
const prPlace = (p) => (p.mosque ? p.mosque.name : p.place || tr('Ma position'));
function prayerCard() {
  const p = prSettings();
  if (!p.card) return '';
  if (p.lat == null) {
    return `<div class="card pr-card pr-empty"><div class="pr-next">${icon('sunrise')} ${tr('Prières')}</div>
      <div class="grow muted">${tr("Indique où tu es pour voir les horaires et entendre l'adhan.")}</div>
      <button class="btn small" data-act="nav" data-view="prayers">${icon('mappin')} ${tr('Régler')}</button></div>`;
  }
  const now = new Date();
  const list = PR.times(p, now), nx = PR.next(p, now);
  return `<div class="card pr-card pr-line zel" title="${esc(prPlace(p))}">
    <div class="pr-next">${icon('sunrise')} <b data-pr-next>${prNextText(nx, now)}</b></div>
    ${AD.playing ? `<button class="btn small" data-act="adhan-stop">${icon('mute')} ${tr("Couper l'adhan")}</button>` : ''}
    <div class="prl">${list.map((x) => {
      const isNext = !nx.tomorrow ? x.id === nx.id : x.id === 'fajr';
      const past = !isNext && (nx.tomorrow || x.time < now);
      return `<span class="${isNext ? 'next' : past ? 'past' : ''}">${x.fr}<b>${PR.hm(x.time)}</b></span>`;
    }).join('')}</div>
  </div>`;
}
const prNextText = (nx, now) => (nx.tomorrow ? tr('{0} demain à {1}', nx.fr, PR.hm(nx.time)) : `${nx.fr} ${PR.left(nx.time, now)}`);

function viewPrayers() {
  const p = prSettings();
  const voiceOpts = (cur, withSame) => (withSame ? `<option value="${PR.FAJR_SAME}" ${cur === PR.FAJR_SAME ? 'selected' : ''}>${tr('Même voix que les autres')}</option>` : '')
    + PR.VOICES.map((v) => `<option value="${esc(v.file)}" ${v.file === cur ? 'selected' : ''}>${esc(v.name)}</option>`).join('');
  const methodOpts = PR.METHODS.map((m) => `<option value="${m.id}" ${m.id === p.method ? 'selected' : ''}>${esc(m.label)}</option>`).join('');
  const subtitle = p.lat == null ? tr('Indique où tu es : les horaires se calculent ensuite sans Internet.')
    : `${esc(prPlace(p))} · ${esc((PR.METHODS.find((m) => m.id === p.method) || {}).label || '')}`;
  let table = '';
  if (p.lat != null) {
    const now = new Date(), list = PR.times(p, now), nx = PR.next(p, now), adj = PR.adjust(p);
    table = `<div class="card settings-group pt-card"><table class="pt">${list.map((x) => {
      const isNext = !nx.tomorrow ? x.id === nx.id : x.id === 'fajr';
      const a = Number(adj[x.id]) || 0;
      return `<tr class="${isNext ? 'nx' : ''}"><td class="tm">${PR.hm(x.time)}</td>
        <td class="nm"><b>${x.fr}</b><span class="ar">${x.ar}</span>${isNext && nx.tomorrow ? `<span class="tmw">${tr('demain')}</span>` : ''}</td>
        <td class="rt"><span class="adj"><button data-act="pr-adj" data-id="${x.id}" data-n="-1" aria-label="${tr('Une minute plus tôt')}">−</button><span>${a > 0 ? '+' : ''}${a} min</span><button data-act="pr-adj" data-id="${x.id}" data-n="1" aria-label="${tr('Une minute plus tard')}">+</button></span>
          ${seg('pr-mode', [['adhan', 'Adhan'], ['notif', tr('Notification')], ['off', tr('Rien')]].map(([v, l]) => [`${x.id}:${v}`, l]), `${x.id}:${p.mode[x.id]}`)}</td></tr>`;
    }).join('')}</table></div>`;
  }
  const locDesc = S.prBusy === 'locate' ? tr('Recherche de ta position…')
    : S.prErr ? `<span class="warn">${esc(S.prErr)}</span>`
    : p.lat != null ? tr('{0}{1}. Les horaires se calculent sans Internet.', esc(p.place || tr('Position enregistrée')), p.accuracy ? ` · ${tr('précise à {0}', PR.distance(p.accuracy))}` : '')
    : tr('Avec la localisation de Windows (Wi-Fi), ou en tapant ta ville.');
  let mosq;
  if (p.lat == null) mosq = '';
  else if (S.prBusy === 'mosques') mosq = `<div class="card pad muted">${tr('Recherche des mosquées autour de toi…')}</div>`;
  else if (!p.mosques.length) mosq = `<div class="card pad row" style="justify-content:space-between"><span class="muted">${S.prMosqErr ? esc(S.prMosqErr) : tr('Trouve les mosquées autour de toi et choisis la tienne.')}</span><button class="btn" data-act="pr-mosques">${tr('Chercher les mosquées')}</button></div>`;
  else {
    mosq = `<div class="card settings-group">${p.mosques.map((m) => {
      const mine = p.mosque && String(p.mosque.id) === String(m.id);
      return `<div class="set-row"><div class="grow"><div>${esc(m.name)}</div><div>${PR.distance(m.d)}${m.addr ? ' · ' + esc(m.addr) : ''}</div></div>
        ${mine ? `<span class="badge accent">${icon('check')} ${tr('Ma mosquée')}</span><button class="btn small ghost" data-act="pr-unmosque">${tr('Retirer')}</button>` : `<button class="btn small" data-act="pr-mosque" data-id="${esc(m.id)}">${tr('Choisir')}</button>`}</div>`;
    }).join('')}</div>
    <p class="muted small pr-note">${tr("Source : OpenStreetMap. Après avoir choisi ta mosquée, compare avec ses horaires et règle les petits écarts avec − et + : l'appli les garde pour elle.")} <button class="linkish" data-act="pr-mosques">${tr('Chercher à nouveau')}</button></p>`;
  }
  const sw = (change, on) => `<label class="switch"><input type="checkbox" data-change="${change}" ${on ? 'checked' : ''}><span></span></label>`;
  return header({ eyebrow: esc(P.fmtLong(S.today)), title: tr('Prières'), subtitle })
    + table
    + `<h2 ${p.lat == null ? 'style="margin-top:0"' : ''}>${tr('Lieu et calcul')}</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr('Ma position')}</div><div>${locDesc}</div></div>
          <button class="btn ${p.lat == null ? 'primary' : ''}" data-act="pr-locate" ${S.prBusy ? 'disabled' : ''}>${icon('locate')} ${tr('Me localiser')}</button><button class="btn" data-act="pr-city">${tr('Taper une ville')}</button></div>
        <div class="set-row"><div class="grow"><div>${tr('Méthode de calcul')}</div><div>${tr('Choisis celle de ta mosquée, puis ajuste à la minute avec − et +.')}</div></div>
          <select class="input" style="width:auto" data-change="pr-method">${methodOpts}</select></div>
        ${p.method === 'custom' ? `<div class="set-row"><div class="grow"><div>${tr('Angles')}</div><div>${tr("Plus l'angle est grand, plus le Fajr est tôt et l'Isha tard.")}</div></div>
          <span class="adj">Fajr <button data-act="pr-angle" data-k="fajrAngle" data-n="-0.5" aria-label="${tr('Fajr : angle plus petit')}">−</button><span>${I18n.dec(p.fajrAngle)}°</span><button data-act="pr-angle" data-k="fajrAngle" data-n="0.5" aria-label="${tr('Fajr : angle plus grand')}">+</button></span>
          <span class="adj">Isha <button data-act="pr-angle" data-k="ishaAngle" data-n="-0.5" aria-label="${tr('Isha : angle plus petit')}">−</button><span>${I18n.dec(p.ishaAngle)}°</span><button data-act="pr-angle" data-k="ishaAngle" data-n="0.5" aria-label="${tr('Isha : angle plus grand')}">+</button></span></div>` : ''}
        <div class="set-row"><div class="grow"><div>Asr</div><div>${tr("Standard (shafi'i, maliki, hanbali) ou hanafi (plus tard).")}</div></div>
          ${seg('pr-madhab', [['shafi', tr('Standard')], ['hanafi', tr('Hanafi')]], p.madhab)}</div>
      </div>
      ${p.lat != null ? `<h2>${tr('Mosquées près de toi')}</h2>${mosq}` : ''}
      <h2>Adhan</h2>
      <div class="card settings-group">
        <div class="set-row"><div class="grow"><div>${tr("Voix de l'adhan")}</div><div>${tr('Téléchargée la première fois que tu la choisis, puis gardée sur le PC.')}</div></div>
          <select class="input" style="width:auto" data-change="pr-voice">${voiceOpts(p.voice)}</select>
          <button class="icon-btn" data-act="pr-listen" data-which="voice" aria-label="${tr('Écouter')}">${icon(AD.playing && AD.test === 'voice' ? 'stop' : 'play')}</button></div>
        <div class="set-row"><div class="grow"><div>${tr('Adhan du Fajr')}</div><div>${tr("Une voix spéciale pour l'aube.")}</div></div>
          <select class="input" style="width:auto" data-change="pr-fajrvoice">${voiceOpts(p.fajrVoice, true)}</select>
          <button class="icon-btn" data-act="pr-listen" data-which="fajr" aria-label="${tr('Écouter')}">${icon(AD.playing && AD.test === 'fajr' ? 'stop' : 'play')}</button></div>
        <div class="set-row"><div class="grow"><div>${tr('Volume')}</div><div>${tr("Cliquer sur la notification coupe l'adhan.")}</div></div>
          ${icon('volume')}<input type="range" min="0" max="100" step="5" value="${p.volume}" data-change="pr-volume" style="width:180px"></div>
        <div class="set-row"><div class="grow"><div>${tr('Rappel avant la prière')}</div><div>${tr("Une notification discrète avant l'heure.")}</div></div>
          ${seg('pr-before', [['0', tr('Non')], ['10', '10 min'], ['15', '15 min']], String(p.before))}</div>
        <div class="set-row"><div class="grow"><div>${tr("Carte sur Aujourd'hui")}</div><div>${tr("Les horaires du jour en haut de l'écran Aujourd'hui.")}</div></div>${sw('pr-card', p.card)}</div>
      </div>
      <p class="muted small pr-note">${tr('Horaires calculés avec adhan-js. Voix de l’adhan : {0} sur GitHub.', '<a href="https://github.com/abodehq/Athan-MP3" target="_blank">abodehq/Athan-MP3</a>')}</p>`;
}

/* ---------- Adhan : lecture ---------- */
const AD = { audio: null, url: null, playing: false, test: null, name: '' };
async function playAdhan(file, volume, name, test = null) {
  stopAdhan(true);
  AD.test = test; AD.name = name;
  const buf = await window.api.adhanData(file);
  if (!buf) { toast(tr("Impossible de télécharger l'adhan. Vérifie Internet.")); AD.test = null; return; }
  AD.url = URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' }));
  AD.audio = new Audio(AD.url);
  AD.audio.volume = Math.max(0, Math.min(1, volume / 100));
  AD.audio.onended = () => stopAdhan();
  try { await AD.audio.play(); } catch (e) { console.error('Adhan : lecture impossible', e); stopAdhan(); toast(tr("L'adhan n'a pas pu démarrer.")); return; }
  AD.playing = true;
  window.api.adhanPlaying(true);
  adhanBar();
  if (['today', 'prayers'].includes(S.view) && !S.sheet) render({ anim: false });
}
function stopAdhan(silent) {
  if (AD.audio) { AD.audio.pause(); AD.audio.onended = null; AD.audio = null; }
  if (AD.url) { URL.revokeObjectURL(AD.url); AD.url = null; }
  const was = AD.playing;
  AD.playing = false; AD.test = null;
  if (was) window.api.adhanPlaying(false);
  adhanBar();
  if (!silent && was && ['today', 'prayers'].includes(S.view) && !S.sheet) render({ anim: false });
}
function adhanBar() {
  let bar = document.getElementById('adhan-bar');
  if (!AD.playing || AD.test) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'adhan-bar'; bar.className = 'adhan-bar'; document.body.appendChild(bar); }
  bar.innerHTML = `${icon('volume')} <span>${tr('Adhan · {0}', esc(AD.name))}</span><button class="btn small" data-act="adhan-stop">${icon('mute')} ${tr('Couper')}</button>`;
}
// Met à jour « dans 42 min » ; redessine quand une prière vient de passer
setInterval(() => {
  if (!S.state || S.sheet) return;
  const p = prSettings(); if (p.lat == null) return;
  const now = new Date(), nx = PR.next(p, now);
  const key = nx && nx.id + nx.time.getTime();
  if (S.prKey && S.prKey !== key && ['today', 'prayers'].includes(S.view)) { S.prKey = key; return render({ anim: false }); }
  S.prKey = key;
  document.querySelectorAll('[data-pr-next]').forEach((el) => { el.textContent = prNextText(nx, now); });
}, 20 * 1000);

async function prFindMosques() {
  const p = prSettings(); if (p.lat == null) return;
  S.prBusy = 'mosques'; S.prMosqErr = ''; if (S.view === 'prayers') render({ anim: false });
  const r = await window.api.findMosques(p.lat, p.lon);
  S.prBusy = null;
  if (!Array.isArray(r)) S.prMosqErr = tr("Pas de réponse d'OpenStreetMap. Vérifie Internet et réessaie.");
  else if (!r.length) S.prMosqErr = tr('Aucune mosquée trouvée à moins de 10 km.');
  else prSettings().mosques = r;
  save();
  if (S.view === 'prayers') render({ anim: false });
}
function prSetPlace({ lat, lon, accuracy, place, cc }) {
  Object.assign(prSettings(), { lat, lon, accuracy: accuracy || null, place: place || '', mosque: null, mosques: [], ...(cc ? { method: PR.methodFor(cc) } : {}) });
  S.prErr = ''; save(); render({ anim: false });
  prFindMosques();
}
function openCitySheet() {
  openSheet({
    title: tr('Ta ville'),
    body: `<input class="input" id="pr-q" placeholder="Casablanca, Paris…" autocomplete="off"><div id="pr-results" class="pr-results"></div>`,
    foot: `<button class="btn" data-act="close-sheet">${tr('Annuler')}</button><button class="btn primary" data-primary data-act="sheet" data-do="search">${tr('Chercher')}</button>`,
    actions: {
      async search() {
        const q = $('#pr-q').value.trim(); if (!q) return;
        const box = $('#pr-results'); box.innerHTML = `<div class="muted small">${tr('Recherche…')}</div>`;
        const r = await window.api.geocode(q);
        if (!Array.isArray(r)) { box.innerHTML = `<div class="warn small">${tr('Pas de réponse. Vérifie Internet.')}</div>`; return; }
        if (!r.length) { box.innerHTML = `<div class="muted small">${tr('Aucune ville trouvée.')}</div>`; return; }
        S.sheet.results = r;
        box.innerHTML = r.map((c, i) => `<button class="pr-result" data-act="sheet" data-do="pick" data-i="${i}"><b>${esc(c.name)}</b><span>${esc(c.detail)}</span></button>`).join('');
      },
      pick(el) { const c = S.sheet.results[Number(el.dataset.i)]; closeSheet(); prSetPlace({ lat: c.lat, lon: c.lon, place: c.name, cc: c.cc }); toast(tr('Horaires pour {0}', c.name)); },
    },
  });
}

const VIEWS = { giving: viewGiving, prayers: viewPrayers, shutdown: viewShutdown, calendar: viewCalendar, notes: viewNotes, today: viewToday, week: viewWeek, progress: viewProgress, weight: viewWeight, routine: viewRoutine, challenges: viewChallenges, settings: viewSettings };

/* ========================================================================
   Actions (clics, saisies)
   ======================================================================== */
const ACT = {
  nav(el) { if (S.sheet) closeSheet(); S.view = el.dataset.view; if (S.view === 'today') S.date = S.today; if (S.view === 'week') S.weekStart = P.mondayOf(S.today); render(); },
  toggle(el) { toggleTask(el.dataset.date, el.dataset.id); },
  'edit-task'(el) { openEditSheet(el.dataset.id); },
  'add-task'() { openAddSheet(S.date); },
  'restore-day'() { P.restoreDay(S.state, S.date); save(); render({ anim: false }); toast(tr('Tâches prévues remises')); },
  'day-shift'(el) { S.date = P.addDays(S.date, Number(el.dataset.n)); render(); },
  'go-today'() { S.date = S.today; render(); },
  'open-day'(el) { S.date = el.dataset.date; S.view = 'today'; render(); },
  'week-shift'(el) { S.weekStart = P.addDays(S.weekStart, Number(el.dataset.n)); render(); },
  'week-now'() { S.weekStart = P.mondayOf(S.today); render(); },
  range(el) { S.range = el.dataset.v; render({ anim: false }); },
  wrange(el) { S.wRange = el.dataset.v; render({ anim: false }); },
  'cal-shift'(el) {
    const [y, m] = S.calMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + Number(el.dataset.n), 1);
    S.calMonth = `${d.getFullYear()}-${P.pad(d.getMonth() + 1)}`;
    S.calSel = S.calMonth === S.today.slice(0, 7) ? S.today : `${S.calMonth}-01`;
    render({ anim: false });
  },
  'cal-today'() { S.calMonth = S.today.slice(0, 7); S.calSel = S.today; render({ anim: false }); },
  'cal-sel'(el) {
    S.calSel = el.dataset.date;
    if (S.calSel.slice(0, 7) !== S.calMonth) S.calMonth = S.calSel.slice(0, 7);
    render({ anim: false });
  },
  'add-event'(el) { openEventSheet(null, el.dataset.date || (S.view === 'calendar' ? S.calSel : S.date)); },
  'edit-event'(el) { openEventSheet(el.dataset.id); },
  'new-note'() {
    const n = N.fix({ id: 'n' + P.uid(), color: S.ncolor || 'yellow', order: N.nextTop(S.state.notes), star: S.nf === 'star', important: S.nf === 'important' });
    S.state.notes.push(n); if (S.nf === 'trash' || S.nf === 'desktop') S.nf = 'all'; S.nq = '';
    render({ anim: false }); openNoteEditor(n.id);
  },
  'open-note'(el) { openNoteEditor(el.dataset.id); },
  nfilter(el) { S.nf = el.dataset.v; render({ anim: false }); },
  ncolor(el) { S.ncolor = S.ncolor === el.dataset.v ? null : el.dataset.v; render({ anim: false }); },
  'note-todo'(el) {
    const n = S.state.notes.find((x) => x.id === el.dataset.id); if (!n) return;
    n.body = N.toggleLine(n.body, Number(el.dataset.i)); touchNote(n); render({ anim: false });
  },
  'note-desk'(el) {
    const n = S.state.notes.find((x) => x.id === el.dataset.id); if (!n) return;
    n.desktop = !n.desktop; touchNote(n);
    toast(n.desktop ? tr('Note affichée sur le bureau') : tr('Note retirée du bureau'));
    if (S.sheet && S.sheet.note) { el.classList.toggle('on', n.desktop); el.innerHTML = `${icon('pin')} ${n.desktop ? tr('Sur le bureau') : tr('Afficher sur le bureau')}`; }
    else render({ anim: false });
  },
  'note-remind'() {
    const inp = $('#n-remind'); if (!inp) return;
    if (!inp.value) { // proposé par défaut : dans une heure, à l'heure pile
      const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0);
      inp.value = `${P.key(d)}T${P.pad(d.getHours())}:00`;
    }
    try { inp.showPicker(); } catch { inp.focus(); }
  },
  'note-unremind'() { const n = currentNote(); if (!n) return; n.remindAt = null; save(); refreshRemind(); toast(tr('Rappel enlevé')); },
  'note-star'(el) { noteFlag(el, 'star', tr('Ajoutée aux favoris'), tr('Retirée des favoris')); },
  'note-imp'(el) { noteFlag(el, 'important', tr('Marquée importante'), tr("N'est plus importante")); },
  'note-color'(el) {
    const n = currentNote(); if (!n) return;
    n.color = el.dataset.v; touchNote(n);
    $('.pi-sheet').style.setProperty('--nbg', N.COLORS[n.color].bg);
    document.querySelectorAll('.pi-sheet .cdot').forEach((d) => d.classList.toggle('on', d.dataset.v === n.color));
  },
  'note-del'() {
    const n = currentNote(); if (!n) return;
    if (!n.title.trim() && !n.body.trim()) S.state.notes = S.state.notes.filter((x) => x !== n);
    else { n.deletedAt = Date.now(); n.desktop = false; toast(tr('Note mise à la corbeille')); }
    save(); closeSheet();
  },
  'note-edit'(el, e) { if (!e.target.closest('.nbox')) noteEdit(); },
  'note-tick'(el) {
    const n = currentNote(); if (!n) return;
    n.body = N.toggleLine(n.body, Number(el.dataset.i)); touchNote(n);
    $('.pi-in-body').value = n.body; $('.pi-view').innerHTML = noteViewHtml(n);
  },
  'note-fmt'(el) {
    const ta = $('.pi-in-body'); if (!ta) return;
    noteEdit(ta.hidden ? N.appendItem(ta.value, el.dataset.v) : N.format(ta.value, ta.selectionStart, ta.selectionEnd, el.dataset.v));
  },
  'note-restore'(el) { const n = S.state.notes.find((x) => x.id === el.dataset.id); if (!n) return; n.deletedAt = null; touchNote(n); render({ anim: false }); toast(tr('Note remise')); },
  async 'note-purge'(el) {
    if (!await ask({ title: tr('Effacer cette note pour toujours ?'), yes: tr('Effacer') })) return;
    S.state.notes = S.state.notes.filter((x) => x.id !== el.dataset.id); save(); render({ anim: false });
  },
  async 'note-empty'() {
    if (!await ask({ title: tr('Effacer pour toujours toutes les notes de la corbeille ?'), yes: tr('Effacer') })) return;
    S.state.notes = S.state.notes.filter((x) => !x.deletedAt); save(); render({ anim: false }); toast(tr('Corbeille vidée'));
  },
  'new-activity'() { openActivitySheet(null); },
  'edit-activity'(el) { openActivitySheet(el.dataset.id); },
  'move-activity'(el) { P.moveActivity(S.state, el.dataset.id, Number(el.dataset.n)); save(); render({ anim: false }); },
  'new-challenge'() { openChallengeSheet(null); },
  'edit-challenge'(el) { openChallengeSheet(el.dataset.id); },
  'add-weight'() {
    const date = $('#w-date').value, kg = parseNum($('#w-kg').value);
    if (!date) { $('#w-err').textContent = tr('Choisis une date.'); return; }
    if (kg === undefined || kg < 30 || kg > 300) { $('#w-err').textContent = tr('Écris ton poids en kg, par exemple 78,4.'); return; }
    S.state.weights = S.state.weights.filter((w) => w.date !== date);
    S.state.weights.push({ date, kg: Math.round(kg * 10) / 10 });
    save(); render({ anim: false }); toast(tr('Poids enregistré'));
  },
  async 'del-weight'(el) { if (!await ask({ title: tr('Supprimer cette pesée ?'), text: P.fmtShort(el.dataset.date) })) return; S.state.weights = S.state.weights.filter((w) => w.date !== el.dataset.date); save(); render({ anim: false }); },
  'adhan-stop'() { stopAdhan(); },
  async 'pr-locate'() {
    S.prBusy = 'locate'; S.prErr = ''; render({ anim: false });
    const r = await window.api.locate();
    S.prBusy = null;
    if (r.error) {
      S.prErr = r.error === 'timeout' ? tr('Windows n’a pas trouvé ta position à temps. Réessaie, ou tape ta ville.')
        : tr('La localisation de Windows est coupée. Active-la dans Paramètres → Confidentialité et sécurité → Localisation, ou tape ta ville.');
      return render({ anim: false });
    }
    prSetPlace(r);
    toast(tr('Position trouvée : {0}', r.place || 'ok'));
  },
  'pr-city'() { openCitySheet(); },
  'pr-mosques'() { prFindMosques(); },
  'pr-mosque'(el) {
    const p = prSettings(); const m = p.mosques.find((x) => String(x.id) === el.dataset.id); if (!m) return;
    p.mosque = m; save(); render({ anim: false }); toast(tr('{0} : ta mosquée', m.name));
  },
  'pr-unmosque'() { prSettings().mosque = null; save(); render({ anim: false }); },
  'pr-adj'(el) {
    const p = prSettings(), k = PR.adjKey(p);
    const a = (p.adjusts[k] = { ...(p.adjusts[k] || {}) });
    a[el.dataset.id] = Math.max(-30, Math.min(30, (Number(a[el.dataset.id]) || 0) + Number(el.dataset.n)));
    save(); render({ anim: false });
  },
  'pr-mode'(el) { const [id, v] = el.dataset.v.split(':'); prSettings().mode[id] = v; save(); render({ anim: false }); },
  'pr-angle'(el) { const p = prSettings(); p[el.dataset.k] = Math.max(8, Math.min(22, p[el.dataset.k] + Number(el.dataset.n))); save(); render({ anim: false }); },
  'pr-madhab'(el) { prSettings().madhab = el.dataset.v; save(); render({ anim: false }); },
  'pr-before'(el) { prSettings().before = Number(el.dataset.v); save(); render({ anim: false }); },
  'pr-listen'(el) {
    const p = prSettings(), which = el.dataset.which;
    if (AD.playing && AD.test === which) return stopAdhan();
    const file = which === 'fajr' ? PR.voiceFor(p, 'fajr') : p.voice;
    toast(tr('Chargement de la voix…'));
    playAdhan(file, p.volume, PR.voiceName(file), which);
  },
  'haja-later'(el) {
    S.later.add(el.dataset.id);
    const left = P.getTasks(S.state, S.today).filter((t) => !t.done);
    if (left.every((t) => S.later.has(t.id))) S.later.clear();
    hajaPraise(false); render({ anim: false });
  },
  'haja-listen'() { talk(HJ.voiced('fini', S.state, Math.floor(Math.random() * 1000)), 0); },
  'haja-tone'(el) { S.state.settings.haja.tone = el.dataset.v; save(); render({ anim: false }); },
  'haja-call'(el) { S.state.settings.haja.call = el.dataset.v; save(); render({ anim: false }); },
  'duaa-next'() { S.duaaShift += 1; render({ anim: false }); },
  'off-in'(el) {
    const sd = shutdownSettings();
    Object.assign(sd, { at: SD.local(new Date(Date.now() + Number(el.dataset.min) * 60000)), daily: false, skip: null, id: P.uid() });
    shutdownSaved();
  },
  'off-set'() {
    const sd = shutdownSettings();
    if (sd.daily) Object.assign(sd, { at: null, skip: null });
    else Object.assign(sd, { at: SD.nextAt(sd.time), skip: null, id: P.uid() });
    shutdownSaved();
  },
  async 'off-cancel'() {
    const sd = shutdownSettings(), t = SD.next(sd);
    const when = t && P.diffDays(S.today, SD.key(t)) === 1 ? tr('demain') : tr('ce soir');
    S.state.settings.shutdown = await window.api.cancelShutdown();
    render({ anim: false });
    toast(sd.daily ? tr('Annulé pour {0}. Reprend le soir suivant.', when) : tr('Arrêt annulé'));
  },
  'off-stop'() { Object.assign(shutdownSettings(), { daily: false, at: null, skip: null }); save(); render({ anim: false }); toast(tr('Plus d’arrêt tous les soirs')); },
  'off-action'(el) { shutdownSettings().action = el.dataset.v; save(); render({ anim: false }); },
  'off-warn'(el) { shutdownSettings().warn = Number(el.dataset.v); save(); render({ anim: false }); },
  'start-open'(el) { S.state.settings.startOpen = el.dataset.v === 'open'; save(); render({ anim: false }); toast(el.dataset.v === 'open' ? tr('La fenêtre s’ouvrira au démarrage') : tr('Elle restera près de l’horloge au démarrage')); },
  lang(el) { setLang(el.dataset.v); render({ anim: false }); },
  theme(el) { S.state.settings.theme = el.dataset.v; window.api.setTheme(el.dataset.v); save(); render({ anim: false }); },
  'test-notif'() { window.api.testNotification(); toast(tr('Rappel envoyé')); },
  'open-folder'() { window.api.openDataFolder(); },
  async export() { if (await window.api.exportData()) toast(tr('Sauvegarde exportée')); },
  async import() {
    if (!await ask({ title: tr('Importer une sauvegarde ?'), text: tr('Elle remplacera tes données actuelles.'), yes: tr('Continuer'), ic: 'folder' })) return;
    const r = await window.api.importData();
    if (r && r.error) await ask({ title: r.error, yes: tr('Fermer'), ic: 'folder', danger: false, only: true });
  },
  'close-sheet'() { closeSheet(); },
  'sheet-bg'(el, e) { if (e.target === el) closeSheet(); },
  sheet(el) { const fn = S.sheet && S.sheet[el.dataset.do]; if (fn) fn(el); },
  'sheet-when'(el) { S.sheet && S.sheet.when && S.sheet.when(el.dataset.v); },
};

// Ce qui change quand on active ou coupe un module
function onModule(name, on) {
  if (name === 'prayers' && !on) stopAdhan(true);
  if (name === 'giving') GV.setDays(S.state, on ? [5] : [], S.today); // le vendredi pour commencer
}
function setModule(name, on) {
  S.state.settings.modules[name] = on;
  onModule(name, on);
  save(); render({ anim: false }); toast(on ? tr('Module activé') : tr('Module désactivé'));
}
Object.assign(ACT, WELCOME_ACT, GIVING_ACT);

const CHG = {
  'off-time'(el) {
    if (!el.value) return;
    const sd = shutdownSettings(); sd.time = el.value;
    if (sd.daily) { sd.skip = null; shutdownSaved(); } else { save(); render({ anim: false }); }
  },
  'off-daily'(el) {
    const sd = shutdownSettings();
    Object.assign(sd, { daily: el.checked, at: null, skip: null });
    if (el.checked) shutdownSaved(); else { save(); render({ anim: false }); toast(tr('Plus d’arrêt tous les soirs')); }
  },
  'pr-method'(el) { prSettings().method = el.value; save(); render({ anim: false }); },
  'pr-voice'(el) { prSettings().voice = el.value; save(); window.api.adhanEnsure(el.value).then((ok) => toast(ok ? tr('Voix prête') : tr('Voix pas encore téléchargée (Internet ?)'))); },
  'pr-fajrvoice'(el) { prSettings().fajrVoice = el.value; save(); if (el.value !== PR.FAJR_SAME) window.api.adhanEnsure(el.value).then((ok) => toast(ok ? tr('Voix du Fajr prête') : tr('Voix pas encore téléchargée (Internet ?)'))); },
  'pr-volume'(el) { prSettings().volume = Number(el.value); save(); if (AD.audio) AD.audio.volume = Number(el.value) / 100; },
  'pr-card'(el) { prSettings().card = el.checked; save(); },
  'haja-on'(el) { S.state.settings.haja.on = el.checked; save(); render({ anim: false }); },
  'haja-name'(el) { const h = S.state.settings.haja; h.name = el.value.trim().slice(0, 30) || HJ.defaults().name; save(); render({ anim: false }); toast(tr('Nom enregistré')); },
  name(el) { S.state.profile.name = el.value.trim().slice(0, 40); save(); toast(tr('Prénom enregistré')); },
  'module-prayers'(el) { setModule('prayers', el.checked); },
  'module-duaa'(el) { setModule('duaa', el.checked); },
  'module-weight'(el) { setModule('weight', el.checked); },
  'module-giving'(el) { setModule('giving', el.checked); },
  'fx-anim'(el) { S.state.settings.fx.anim = el.checked; save(); if (el.checked) party('fini'); },
  'fx-voice'(el) { S.state.settings.fx.voice = el.checked; save(); if (!el.checked && FX.voice) FX.voice.pause(); },
  'fx-sound'(el) { S.state.settings.fx.sound = el.checked; save(); SOUND.tick(); },
  'rem-enabled'(el) { S.state.settings.reminders.enabled = el.checked; save(); },
  'rem-time'(el) { if (el.value) { S.state.settings.reminders[el.dataset.key] = el.value; save(); toast(tr('Heure enregistrée')); } },
  'rem-day'(el) { S.state.settings.reminders.weighDay = Number(el.value); save(); },
  async autostart(el) {
    if (!S.info.packaged) { el.checked = false; toast(tr("Disponible dans l'appli installée")); return; }
    const on = await window.api.setAutostart(el.checked);
    S.info.autostart = on; S.state.settings.autostart = on; save();
    toast(on ? tr('Démarrage avec Windows activé') : tr('Démarrage avec Windows désactivé'));
  },
  'note-remind'(el) {
    const n = currentNote(); if (!n) return;
    if (!el.value) { n.remindAt = null; save(); refreshRemind(); return; }
    if (new Date(el.value) <= new Date()) { toast(tr('Choisis une heure qui n’est pas encore passée')); el.value = ''; refreshRemind(); return; }
    n.remindAt = el.value; save(); refreshRemind(); toast(tr('Rappel : {0}', fmtRemind(n.remindAt)));
  },
};

Object.assign(CHG, WELCOME_CHG);

const INP = {
  nsearch(el) { S.nq = el.value; $('#note-grid').innerHTML = noteGrid(); },
  'note-title'(el) { const n = currentNote(); if (n) { n.title = el.value; touchNote(n); } },
  'note-body'(el) { const n = currentNote(); if (n) { n.body = el.value; touchNote(n); } },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !ACT[el.dataset.act]) return;
  if (el.tagName === 'LABEL') return;
  ACT[el.dataset.act](el, e);
});
document.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el && CHG[el.dataset.change]) CHG[el.dataset.change](el); });
document.addEventListener('input', (e) => { const el = e.target.closest('[data-input]'); if (el && INP[el.dataset.input]) INP[el.dataset.input](el); });
// Les boutons Liste / Cases ne doivent pas faire perdre le curseur
document.addEventListener('mousedown', (e) => { if (e.target.closest('.pi-tools button')) e.preventDefault(); });
document.addEventListener('focusout', (e) => { if (e.target.classList && e.target.classList.contains('pi-in-body')) setTimeout(noteShowView, 0); });
document.addEventListener('keydown', (e) => {
  // Ctrl+N : nouvelle note · Ctrl+F : chercher
  if (W.on) return welcomeKey(e);
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !S.sheet) {
    const k = e.key.toLowerCase();
    if (k === 'n') { e.preventDefault(); if (S.view !== 'notes') { S.view = 'notes'; render(); } ACT['new-note'](); return; }
    if (k === 'f') { const f = $('[data-input="nsearch"]'); if (f) { e.preventDefault(); f.focus(); f.select(); } return; }
  }
  if (e.key === 'Escape' && S.sheet) return closeSheet();
  if (e.key === 'Enter' && S.sheet && S.sheet.note && e.target.classList.contains('pi-in-title')) { e.preventDefault(); noteEdit(); return; }
  if (e.key === 'Enter' && !e.shiftKey && e.target.classList.contains('pi-in-body')) {
    const r = N.continueList(e.target.value, e.target.selectionStart, e.target.selectionEnd);
    if (r) { e.preventDefault(); noteEdit(r); }
    return;
  }
  if (e.key === 'Enter' && S.sheet && e.target.tagName === 'INPUT') { const p = $('#sheet-root [data-primary]'); if (p) { e.preventDefault(); p.click(); } }
  if (e.key === 'Enter' && !S.sheet && e.target.id === 'w-kg') ACT['add-weight']();
});

/* ---------- Changement de jour (l'appli reste ouverte des jours entiers) ---------- */
function checkDay() {
  const t = P.todayKey();
  // La douaa change avec le moment de la journée, même si la fenêtre reste ouverte
  const near = S.state.settings.haja.on && hajaPrayer(new Date());
  const slot = `${t} ${new Date().getHours()} ${near ? near.minutes : ''}`;
  if (S.slot !== slot) { const first = !S.slot; S.slot = slot; if (!first && S.view === 'today' && !S.sheet && t === S.today) render({ anim: false }); }
  if (t === S.today) return;
  const wasToday = S.date === S.today;
  S.today = t;
  if (wasToday) S.date = t;
  S.duaaShift = 0; S.later.clear();
  S.weekStart = P.mondayOf(t);
  if (!S.sheet) render({ anim: false });
}

/* ---------- Démarrage ---------- */
(async function init() {
  S.state = await window.api.getState();
  applyLang();
  S.info = await window.api.getInfo();
  render();
  if (!S.state.onboarded) welcomeStart();
  updateInit();
  setInterval(checkDay, 30 * 1000);
  window.api.onWake(checkDay);
  window.api.onNavigate((view) => { if (!VIEWS[view] || !S.state.onboarded) return; closeSheet(); S.view = view; if (view === 'today') S.date = S.today; render(); });
  window.api.onAdhanPlay((a) => playAdhan(a.file, a.volume, a.name));
  window.api.onAdhanStop(() => stopAdhan());
  window.api.onShutdown((sd) => { S.state.settings.shutdown = sd; if (S.view === 'shutdown' && !S.sheet) render({ anim: false }); });
  window.api.onStateReplaced((s) => { S.state = s; applyLang(); W.on = false; $('#welcome-root').innerHTML = ''; render(); toast(tr('Sauvegarde importée')); });
  // Une note a changé depuis un post-it du bureau
  window.api.onNoteChanged((n) => {
    const i = S.state.notes.findIndex((x) => x.id === n.id);
    if (i < 0) S.state.notes.push(n); else S.state.notes[i] = n;
    refreshNotes();
  });
})();
