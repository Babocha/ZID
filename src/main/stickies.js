/*
 * Les post-it posés sur le bureau : une petite fenêtre par note.
 * Ils restent affichés même quand la fenêtre principale est fermée,
 * et réapparaissent au même endroit au prochain démarrage.
 */
const { BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const I18n = require('../core/i18n');
const Plan = require('../core/plan');
const Notes = require('../core/notes');

const ROOT = path.join(__dirname, '..', '..');
const W = 300, H = 280;

function createStickies({ store, icon, isQuitting, onNoteChanged, showMain }) {
  const wins = new Map(); // id de la note -> fenêtre
  const sent = new Map(); // id -> date de la dernière version envoyée au post-it
  const bySender = new Map(); // webContents.id -> id de la note

  const findNote = (id) => store.get().notes.find((n) => n.id === id);

  function patch(id, changes, { touch = true, notify = true } = {}) {
    const s = store.get();
    const n = s.notes.find((x) => x.id === id);
    if (!n) return null;
    Object.assign(n, changes);
    if (touch) n.updatedAt = Date.now();
    store.set(s);
    const fresh = findNote(id);
    sent.set(id, fresh.updatedAt);
    if (notify) onNoteChanged(fresh);
    return fresh;
  }

  // Place par défaut : en haut à droite de l'écran, en cascade
  function defaultBounds() {
    const wa = screen.getPrimaryDisplay().workArea;
    const i = wins.size % 6;
    return { x: wa.x + wa.width - W - 32 - i * 28, y: wa.y + 32 + i * 36, width: W, height: H };
  }
  function visible(b) {
    if (!b) return false;
    return screen.getAllDisplays().some(({ workArea: a }) =>
      b.x + 60 < a.x + a.width && b.x + b.width - 60 > a.x && b.y >= a.y - 10 && b.y + 40 < a.y + a.height);
  }

  const load = (w) => w.loadFile(path.join(ROOT, 'src', 'renderer', 'sticky.html'), { query: { lang: I18n.lang } });
  let lang = I18n.lang;

  function open(n) {
    const b = visible(n.bounds) ? n.bounds : defaultBounds();
    const w = new BrowserWindow({
      x: b.x, y: b.y, width: b.width || W, height: b.height || H, minWidth: 200, minHeight: 150,
      frame: false, show: false, skipTaskbar: true, alwaysOnTop: n.onTop,
      maximizable: false, minimizable: false, fullscreenable: false,
      backgroundColor: Notes.COLORS[n.color].bg, title: Notes.title(n), icon,
      webPreferences: { preload: path.join(ROOT, 'sticky-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
    });
    const wcId = w.webContents.id;
    wins.set(n.id, w);
    bySender.set(wcId, n.id);
    sent.set(n.id, n.updatedAt);
    load(w);
    w.once('ready-to-show', () => w.showInactive());
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

    let t = null;
    const keepBounds = () => {
      clearTimeout(t);
      t = setTimeout(() => { if (!w.isDestroyed()) patch(n.id, { bounds: w.getBounds() }, { touch: false, notify: false }); }, 400);
    };
    w.on('moved', keepBounds);
    w.on('resized', keepBounds);
    w.on('close', () => {
      // Fermer un post-it = le retirer du bureau (la note reste dans l'appli)
      if (!isQuitting() && !w._bySync) patch(n.id, { desktop: false, bounds: w.getBounds() });
    });
    w.on('closed', () => { wins.delete(n.id); bySender.delete(wcId); });
  }

  function closeWin(id) {
    const w = wins.get(id);
    if (w && !w.isDestroyed()) { w._bySync = true; w.close(); }
  }

  // Met les post-it en accord avec les données (après chaque sauvegarde de l'appli)
  function sync() {
    const notes = store.get().notes;
    if (lang !== I18n.lang) { lang = I18n.lang; for (const w of wins.values()) if (!w.isDestroyed()) load(w); } // changement de langue
    for (const n of notes) {
      const show = n.desktop && !n.deletedAt;
      const w = wins.get(n.id);
      if (show && !w) open(n);
      else if (!show && w) closeWin(n.id);
      else if (w && !w.isDestroyed() && sent.get(n.id) !== n.updatedAt) {
        sent.set(n.id, n.updatedAt);
        w.setBackgroundColor(Notes.COLORS[n.color].bg);
        w.webContents.send('sticky:note', n);
      }
    }
    for (const id of [...wins.keys()]) if (!notes.some((n) => n.id === id)) closeWin(id);
  }

  function showAll() {
    for (const w of wins.values()) if (!w.isDestroyed()) { w.showInactive(); w.moveTop(); }
  }

  // Quand l'appli sauvegarde, on garde ce que les post-it ont changé entre-temps
  function merge(incoming) {
    const cur = new Map(store.get().notes.map((n) => [n.id, n]));
    const ids = new Set();
    incoming.notes = (incoming.notes || []).map((n) => {
      ids.add(n.id);
      const c = cur.get(n.id);
      if (!c) return n;
      const base = (c.updatedAt || 0) > (n.updatedAt || 0) ? c : n;
      // la place, le favori et « important » se règlent dans l'appli
      return { ...base, bounds: c.bounds, onTop: c.onTop, order: n.order, star: n.star, important: n.important, remindAt: n.remindAt };
    });
    // une note créée depuis un post-it et pas encore connue de la fenêtre
    for (const c of cur.values()) if (!ids.has(c.id) && c.desktop && !c.deletedAt) incoming.notes.push(c);
    return incoming;
  }

  const noteOf = (e) => bySender.get(e.sender.id);
  ipcMain.handle('sticky:get', (e) => findNote(noteOf(e)) || null);
  ipcMain.handle('sticky:update', (e, changes) => {
    const id = noteOf(e);
    if (!id || !changes || typeof changes !== 'object') return null;
    const w = wins.get(id);
    const c = {};
    if (typeof changes.title === 'string') c.title = changes.title.slice(0, 500);
    if (typeof changes.body === 'string') c.body = changes.body.slice(0, 100000);
    if (Notes.COLORS[changes.color]) { c.color = changes.color; w && w.setBackgroundColor(Notes.COLORS[c.color].bg); }
    if (typeof changes.onTop === 'boolean') {
      w && w.setAlwaysOnTop(changes.onTop);
      return patch(id, { onTop: changes.onTop }, { touch: false, notify: false });
    }
    if (w && c.title !== undefined) w.setTitle(Notes.title({ ...findNote(id), ...c }));
    return patch(id, c);
  });
  ipcMain.handle('sticky:close', (e) => { const w = wins.get(noteOf(e)); if (w) w.close(); });
  ipcMain.handle('sticky:open-main', () => showMain('notes'));
  ipcMain.handle('sticky:new', (e) => {
    const from = findNote(noteOf(e));
    const s = store.get();
    const n = Notes.fix({ id: 'n' + Plan.uid(), order: Notes.nextTop(s.notes), color: from ? from.color : 'yellow', desktop: true, onTop: from ? from.onTop : true });
    if (from && from.bounds) n.bounds = { ...from.bounds, x: from.bounds.x - 30, y: from.bounds.y + 30 };
    s.notes.push(n);
    store.set(s);
    onNoteChanged(findNote(n.id));
    open(findNote(n.id));
    return true;
  });

  return { sync, showAll, merge, count: () => wins.size };
}

module.exports = { createStickies };
