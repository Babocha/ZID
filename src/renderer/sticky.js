/* Un post-it posé sur le bureau. Il s'enregistre pendant que tu écris. */
'use strict';
const N = window.Notes;
const $ = (id) => document.getElementById(id);
let note = null;
I18n.paint(document);
let typingAt = 0;
let timer = null;

function paint() {
  document.body.style.setProperty('--bg', N.COLORS[note.color].bg);
  $('top').classList.toggle('on', note.onTop);
  $('top').title = note.onTop ? tr('Toujours au-dessus : activé') : tr('Toujours au-dessus : désactivé');
  document.title = N.title(note);
  $('colors').innerHTML = N.COLOR_IDS.map((c) => `<button class="dot ${c === note.color ? 'on' : ''}" data-c="${c}" title="${N.COLORS[c].label}" style="background:${N.COLORS[c].bg}"></button>`).join('');
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Affichage « propre » : vraies cases à cocher et puces
function renderView() {
  const html = N.lines(note.body).map((l) => {
    if (l.type === 'todo') return `<div class="nl todo ${l.done ? 'done' : ''}"><button class="nbox" data-i="${l.i}" aria-label="${tr('Cocher')}">${l.done ? window.icon('check') : ''}</button><span>${esc(l.text)}</span></div>`;
    if (l.type === 'bullet') return `<div class="nl bullet">${esc(l.text)}</div>`;
    return `<div class="nl">${esc(l.text)}</div>`;
  }).join('');
  $('view').innerHTML = note.body.trim() ? html : `<div class="ph">${tr('Clique pour écrire…')}</div>`;
}
const editing = () => !$('body').hidden;
function edit(r) {
  $('view').hidden = true; $('body').hidden = false;
  const b = $('body');
  if (r) { b.value = r.text; onType(); }
  b.focus();
  const c = r ? r.cursor : b.value.length;
  b.setSelectionRange(c, c);
}
function fill() {
  if ($('title').value !== note.title) $('title').value = note.title;
  if ($('body').value !== note.body) $('body').value = note.body;
  if (!editing()) renderView();
}

function flush() {
  if (!timer) return;
  clearTimeout(timer); timer = null;
  window.sticky.update({ title: $('title').value, body: $('body').value });
}
function onType() {
  typingAt = Date.now();
  note.title = $('title').value; note.body = $('body').value;
  clearTimeout(timer);
  timer = setTimeout(flush, 300);
}
$('title').addEventListener('input', onType);
$('body').addEventListener('input', onType);
$('title').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); edit(); } });
function showView() { flush(); if (!editing()) return; $('body').hidden = true; $('view').hidden = false; renderView(); }
window.addEventListener('blur', showView); // clic ailleurs sur l'écran
$('body').addEventListener('blur', showView);
$('view').addEventListener('click', (e) => { if (!e.target.closest('.nbox')) edit(); });
window.addEventListener('beforeunload', flush);

// Entrée sur une ligne « - » ou « [ ] » : la ligne suivante continue la liste
$('body').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey) return;
  const r = N.continueList(e.target.value, e.target.selectionStart, e.target.selectionEnd);
  if (r) { e.preventDefault(); edit(r); }
});
// Les boutons Liste / Cases ne doivent pas faire perdre le curseur
document.addEventListener('mousedown', (e) => { if (e.target.closest('[data-fmt]')) e.preventDefault(); });

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.i) {
    note.body = N.toggleLine(note.body, Number(b.dataset.i)); $('body').value = note.body; renderView();
    window.sticky.update({ body: note.body }); return;
  }
  if (b.dataset.fmt) {
    const ta = $('body');
    edit(editing() ? N.format(ta.value, ta.selectionStart, ta.selectionEnd, b.dataset.fmt) : N.appendItem(ta.value, b.dataset.fmt));
    return;
  }
  if (b.dataset.c) { note.color = b.dataset.c; paint(); window.sticky.update({ color: note.color }); return; }
  if (b.id === 'color') { $('colors').hidden = !$('colors').hidden; b.classList.toggle('on', !$('colors').hidden); }
  if (b.id === 'top') { note.onTop = !note.onTop; paint(); window.sticky.update({ onTop: note.onTop }); }
  if (b.id === 'open') { flush(); window.sticky.openMain(); }
  if (b.id === 'new') { flush(); window.sticky.newNote(); }
  if (b.id === 'close') { flush(); window.sticky.close(); }
});

// La note a été modifiée dans l'appli
window.sticky.onNote((n) => {
  const typing = Date.now() - typingAt < 1500;
  note = { ...n, title: typing ? note.title : n.title, body: typing ? note.body : n.body };
  paint();
  if (!typing) fill();
});

(async function init() {
  note = await window.sticky.get();
  if (!note) return;
  paint(); fill();
  if (!note.title && !note.body) $('title').focus();
})();
