/* ZID — l'écran « Sadaqa et épargne ». */
'use strict';
const GV = window.Giving;
const money = (n) => `${num(n, 2)} ${S.state.giving.currency}`;

// Le bocal : il se remplit avec l'épargne, et des pièces tombent dedans quand on en ajoute
function jar(goal) {
  const p = GV.pct(goal), y = (108 - 82 * p).toFixed(1), id = `j-${goal.id}`;
  const coin = (x, i) => `<circle class="coin" style="--i:${i}" cx="${x}" cy="${Math.max(30, y - 2)}" r="6"/>`;
  return `<svg class="jar ${S.coins === goal.id ? 'drop' : ''}" viewBox="0 0 100 122" aria-hidden="true">
    <defs><clipPath id="${id}"><path d="M30 20h40c0 8 16 10 16 26v52q0 14-14 14H28q-14 0-14-14V46c0-16 16-18 16-26z"/></clipPath></defs>
    <path class="jar-glass" d="M30 20h40c0 8 16 10 16 26v52q0 14-14 14H28q-14 0-14-14V46c0-16 16-18 16-26z"/>
    <g clip-path="url(#${id})">${p ? `<g class="jar-fill" style="--from:${S.coins !== goal.id ? 0 : ((p - S.jarFrom) * 82).toFixed(1)}px"><rect x="10" y="${y}" width="80" height="100"/>${[20, 36, 52, 68, 82].map((x, i) => `<circle cx="${x}" cy="${(Number(y) + (i % 2 ? 1 : 3)).toFixed(1)}" r="8"/>`).join('')}</g>` : ''}</g>
    ${S.coins === goal.id ? [44, 58, 50].map(coin).join('') : ''}
    <rect class="jar-lid" x="26" y="10" width="48" height="11" rx="4"/><path class="jar-shine" d="M24 50v40"/></svg>`;
}
function goalSaving(g) {
  const s = GV.saved(g), full = GV.pct(g) >= 1;
  return `<div class="card save ${full ? 'full' : ''}">${jar(g)}<div class="grow">
    <div class="row spread"><b class="save-title">${esc(g.title)}</b><button class="icon-btn plain" data-act="save-edit" data-id="${g.id}" aria-label="${tr('Modifier')}">${icon('edit')}</button></div>
    <div class="save-sum">${money(s)} <span class="muted">/ ${money(g.target)}</span></div>
    <div class="muted small">${full ? tr('Objectif atteint. Bravo !') : tr('Encore {0}', money(g.target - s))}</div>
    <div class="row save-add"><input class="input" inputmode="decimal" id="sv-${g.id}" data-goal="${g.id}" placeholder="20" aria-label="${tr('Montant')}"><button class="btn primary" data-act="save-add" data-id="${g.id}">${icon('plus')} ${tr('Mettre de côté')}</button></div></div></div>`;
}
function viewGiving() {
  const g = S.state.giving, on = GV.days(S.state), gifts = [...g.gifts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const html = header({ eyebrow: tr('Pour toi et pour les autres'), title: tr('Sadaqa et épargne'), right: seg('gv-cur', GV.CURRENCIES.map((c) => [c, c]), g.currency) })
    + `<div class="card zel gift ${S.gave ? 'gave' : ''}"><div class="gift-art" aria-hidden="true"><i class="star8"></i>${icon('heart')}${S.gave ? '<b></b><b></b><b></b><b></b><b></b>' : ''}</div>
      <div class="grow"><h2>${tr('Sadaqa')}</h2><p>${tr('Même petite, même un sourire. Choisis les jours où tu veux y penser : elle s’ajoute à ta journée.')}</p>
        <div class="w-days gv-days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button class="${on.includes(d) ? 'on' : ''}" aria-pressed="${on.includes(d)}" data-act="gv-day" data-d="${d}">${P.cap(P.DAYS_SHORT[d]).replace('.', '')}</button>`).join('')}</div>
        <div class="row gift-form"><input class="input grow" id="gv-note" maxlength="80" placeholder="${tr('Un repas, un coup de main…')}"><input class="input" id="gv-amount" inputmode="decimal" placeholder="${tr('Montant (facultatif)')}">
          <button class="btn primary" data-act="gv-give">${icon('heart')} ${tr('J’ai donné')}</button></div></div></div>
      ${gifts.length ? `<div class="card" style="margin-top:14px">${gifts.slice(0, S.allGifts ? 999 : 4).map((x) => `<div class="list-row"><div class="grow">${esc(x.note || tr('Sadaqa'))} <span class="muted small">· ${esc(P.fmtShort(x.date))}</span></div>${x.amount ? `<b>${money(x.amount)}</b>` : ''}<button class="icon-btn plain" data-act="gv-del" data-id="${x.id}" aria-label="${tr('Supprimer')}">${icon('x')}</button></div>`).join('')}
        ${gifts.length > 4 && !S.allGifts ? `<button class="btn ghost" data-act="gv-all">${tr('Tout voir')}</button>` : ''}</div>` : ''}
      <div class="row spread" style="margin:36px 0 12px"><h2 style="margin:0">${tr('Épargne')}</h2>${g.goals.length ? `<button class="btn" data-act="save-new">${icon('plus')} ${tr('Nouvel objectif')}</button>` : ''}</div>
      ${g.goals.length ? `<div class="saves">${g.goals.map(goalSaving).join('')}</div>`
        : `<div class="card empty">${hajaEmpty('heart', 'the')}<h3>${tr('Un premier bocal ?')}</h3><div>${tr('Un voyage, un cadeau, un coup dur : choisis un but et mets un peu de côté quand tu peux.')}</div><div style="margin-top:14px"><button class="btn primary" data-act="save-new">${icon('plus')} ${tr('Nouvel objectif')}</button></div></div>`}`;
  S.coins = null; S.gave = false; S.jarFrom = null;
  return html;
}
function saveSheet(g) {
  const moves = g ? [...g.moves].reverse() : [];
  openSheet({
    title: g ? tr('Modifier l’objectif') : tr('Nouvel objectif'),
    body: `<div class="field"><label for="sg-title">${tr('Pour quoi ?')}</label><input class="input" id="sg-title" maxlength="60" placeholder="${tr('Voyage')}" value="${g ? esc(g.title) : ''}"></div>
      <div class="field"><label for="sg-target">${tr('Combien ?')} (${S.state.giving.currency})</label><input class="input" id="sg-target" inputmode="decimal" placeholder="600" value="${g ? I18n.dec(g.target) : ''}"></div>
      ${g && GV.saved(g) > 0 ? `<div class="field"><label for="sg-out">${tr('Reprendre de l’argent (facultatif)')}</label><input class="input" id="sg-out" inputmode="decimal" placeholder="0"></div>` : ''}
      ${moves.length ? `<div class="moves">${moves.map((m) => `<div class="row spread"><span class="muted">${esc(P.fmtShort(m.date))}</span><b>${m.amount > 0 ? '+' : ''}${money(m.amount)}</b></div>`).join('')}</div>` : ''}
      <div class="error" id="sg-err"></div>`,
    foot: `${g ? `<button class="btn danger left" data-act="sheet" data-do="del">${tr('Supprimer')}</button>` : ''}<button class="btn" data-act="close-sheet">${tr('Annuler')}</button><button class="btn primary" data-primary data-act="sheet" data-do="ok">${tr('Enregistrer')}</button>`,
    actions: {
      ok() {
        const title = $('#sg-title').value.trim(), target = parseNum($('#sg-target').value), out = $('#sg-out') ? parseNum($('#sg-out').value) : 0;
        if (!title) { $('#sg-err').textContent = tr('Écris pour quoi tu mets de côté.'); return; }
        if (!(target > 0)) { $('#sg-err').textContent = tr('Écris un montant, par exemple 600.'); return; }
        if (g) { Object.assign(g, { title, target }); if (out > 0) GV.move(g, -out, S.today); } else GV.addGoal(S.state, { title, target });
        save(); closeSheet(); render({ anim: false }); toast(tr('Objectif enregistré'));
      },
      async del() {
        if (!await ask({ title: tr('Supprimer cet objectif et son historique ?'), text: g.title })) return;
        S.state.giving.goals = S.state.giving.goals.filter((x) => x !== g);
        save(); closeSheet(); render({ anim: false }); toast(tr('Objectif supprimé'));
      },
    },
  });
}

const GIVING_ACT = {
  'gv-cur'(el) { S.state.giving.currency = el.dataset.v; save(); render({ anim: false }); },
  'gv-day'(el) {
    const d = Number(el.dataset.d), on = GV.days(S.state);
    GV.setDays(S.state, on.includes(d) ? on.filter((x) => x !== d) : [...on, d], S.today);
    save(); render({ anim: false });
  },
  'gv-give'() {
    const raw = $('#gv-amount').value.trim(), amount = raw ? parseNum(raw) : 0;
    if (raw && !(amount > 0)) { toast(tr('Écris un nombre.')); $('#gv-amount').focus(); return; }
    const before = P.getTasks(S.state, S.today);
    GV.give(S.state, { date: S.today, amount, note: $('#gv-note').value.trim() });
    S.gave = true; save(); render({ anim: false });
    dayDone(before) ? party('fini') : (SOUND.gift(), hajaPop('sadaqa'));
  },
  async 'gv-del'(el) {
    const g = S.state.giving, x0 = g.gifts.find((x) => x.id === el.dataset.id);
    if (!x0 || !await ask({ title: tr('Supprimer cette ligne ?'), text: [x0.note || tr('Sadaqa'), P.fmtShort(x0.date), x0.amount ? money(x0.amount) : ''].filter(Boolean).join(' · ') })) return;
    g.gifts = g.gifts.filter((x) => x !== x0); save(); render({ anim: false });
  },
  'gv-all'() { S.allGifts = true; render({ anim: false }); },
  'save-new'() { saveSheet(null); },
  'save-edit'(el) { saveSheet(S.state.giving.goals.find((x) => x.id === el.dataset.id)); },
  'save-add'(el) {
    const g = S.state.giving.goals.find((x) => x.id === el.dataset.id), inp = document.getElementById(`sv-${el.dataset.id}`), amount = parseNum(inp.value);
    if (!(amount > 0)) { toast(tr('Écris un nombre.')); inp.focus(); return; }
    S.jarFrom = GV.pct(g); S.coins = g.id;
    const full = GV.move(g, amount, S.today);
    save(); render({ anim: false });
    if (full) party('epargneFin'); else { SOUND.coin(); hajaPop('epargne'); }
  },
};
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || S.view !== 'giving' || S.sheet) return;
  if (e.target.dataset.goal) $(`[data-act="save-add"][data-id="${e.target.dataset.goal}"]`).click();
  else if (['gv-note', 'gv-amount'].includes(e.target.id)) $('[data-act="gv-give"]').click();
});
