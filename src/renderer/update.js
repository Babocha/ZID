/* ZID — le bouton de mise à jour et les nouveautés. */
'use strict';
const NEWS = window.Nouveautes;
const U = { state: { status: 'none' } };
const newsList = (x) => { const l = (x && (x[I18n.lang] || []).length ? x[I18n.lang] : x && x.fr) || []; return l.length ? `<ul class="news">${l.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : `<p class="muted">${tr('Des améliorations et des corrections.')}</p>`; };

function updatePaint() {
  const u = U.state, b = $('#update-btn');
  b.hidden = !u.version;
  if (u.version) b.innerHTML = `${icon('star')}<span><b>${u.status === 'downloading' ? tr('Téléchargement {0} %', u.percent) : u.status === 'installing' ? tr('Installation…') : tr('Mise à jour')}</b><small>ZID ${esc(u.version)}</small></span>`;
  const box = $('#update-foot');
  if (box) box.innerHTML = updateFoot();
}
function updateFoot() {
  const u = U.state;
  if (u.status === 'downloading' || u.status === 'installing') return `<div class="grow"><div class="bar"><div style="width:${u.percent}%"></div></div><div class="muted small" style="margin-top:8px">${u.status === 'installing' ? tr('ZID se ferme, s’installe et se rouvre tout seul.') : tr('Téléchargement {0} %', u.percent)}</div></div>`;
  return `${u.status === 'error' ? `<span class="error left">${tr('Ça n’a pas marché. Vérifie ta connexion et réessaie.')}</span>` : ''}
    <button class="btn" data-act="close-sheet">${tr('Plus tard')}</button><button class="btn primary" data-act="update-go">${tr('Mettre à jour')}</button>`;
}
function openUpdateSheet() {
  openSheet({
    title: tr('ZID {0} est prêt', esc(U.state.version)),
    body: `<div class="label">${tr('Nouveautés')}</div>${newsList(U.state.notes)}<p class="muted small">${tr('Tes données ne changent pas. ZID se ferme puis se rouvre tout seul.')}</p>`,
    foot: `<div class="row grow" id="update-foot" style="justify-content:flex-end">${updateFoot()}</div>`,
  });
}
Object.assign(ACT, {
  'update-open'() { openUpdateSheet(); },
  async 'update-go'() { clearTimeout(saveTimer); await window.api.saveState(S.state); window.api.installUpdate(); },
  async 'update-check'(el) {
    el.disabled = true;
    const r = await window.api.checkUpdate();
    el.disabled = false;
    if (r === 'ready') openUpdateSheet();
    else toast(r === 'latest' ? tr('Tu as déjà la dernière version.') : r === 'off' ? tr("Disponible dans l'appli installée.") : tr('Pas de réponse. Vérifie ta connexion.'));
  },
  'news-open'() {
    openSheet({ title: tr('Nouveautés de ZID {0}', esc(S.info.version)), body: newsList(NEWS.of(S.info.version)), foot: `<button class="btn primary" data-act="close-sheet">${tr('Fermer')}</button>` });
  },
});
function updateInit() {
  window.api.onUpdate((u) => { U.state = u; updatePaint(); });
  window.api.getUpdate().then((u) => { U.state = u; updatePaint(); });
}
