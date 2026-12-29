/*
 * Sauvegarde des données sur le PC (aucun envoi sur Internet).
 * - donnees.json : toutes tes données
 * - rappels.json : la liste des rappels déjà envoyés
 * - sauvegardes/ : une copie automatique par jour (les 14 dernières)
 */
const fs = require('fs');
const path = require('path');
const I18n = require('../core/i18n');
const Plan = require('../core/plan');
const Notes = require('../core/notes');
const Giving = require('../core/giving');
const Shutdown = require('../core/shutdown');
const Prayer = require('../core/prayer');
const Haja = require('../core/haja');

function createStore(dir, { lang } = {}) {
  const dataFile = path.join(dir, 'donnees.json');
  const firedFile = path.join(dir, 'rappels.json');
  const backupDir = path.join(dir, 'sauvegardes');
  fs.mkdirSync(backupDir, { recursive: true });

  const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const writeJson = (f, obj) => {
    const tmp = f + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
    fs.renameSync(tmp, f);
  };

  function normalize(s) {
    const d = Plan.seedState();
    s = s && typeof s === 'object' ? s : d;
    s.settings = { ...d.settings, ...(s.settings || {}) };
    s.settings.modules = { ...d.settings.modules, ...(s.settings.modules || {}) };
    s.settings.fx = { ...d.settings.fx, ...(s.settings.fx || {}) };
    s.settings.reminders = { ...d.settings.reminders, ...(s.settings.reminders || {}) };
    s.settings.lang = I18n.fix(s.settings.lang);
    I18n.set(s.settings.lang); // les rappels et les menus suivent la langue choisie
    s.settings.shutdown = Shutdown.fix(s.settings.shutdown);
    s.settings.haja = Haja.fix(s.settings.haja);
    s.settings.prayer = Prayer.fix(s.settings.prayer);
    if (!s.days || typeof s.days !== 'object') s.days = {};
    s.profile = { ...d.profile, ...(s.profile || {}) };
    s.app = 'zid';
    s.createdAt = s.createdAt || d.createdAt;
    for (const k of ['activities', 'weights', 'challenges', 'notes', 'events']) if (!Array.isArray(s[k])) s[k] = [];
    s.notes = Notes.ensureOrder(Notes.purge(s.notes.map(Notes.fix)));
    s.giving = Giving.fix(s.giving);
    s.version = s.version || 1;
    return s;
  }

  let state = readJson(dataFile);
  const firstRun = !state;
  state = normalize(state);
  if (firstRun && lang) { state.settings.lang = lang; state = normalize(state); } // proposée au premier écran
  if (firstRun) writeJson(dataFile, state);

  let fired = readJson(firedFile) || {};

  function backup() {
    const name = `donnees-${Plan.todayKey()}.json`;
    const target = path.join(backupDir, name);
    if (!fs.existsSync(target)) {
      try { fs.copyFileSync(dataFile, target); } catch {}
      const files = fs.readdirSync(backupDir).filter((f) => f.startsWith('donnees-')).sort();
      files.slice(0, Math.max(0, files.length - 14)).forEach((f) => { try { fs.unlinkSync(path.join(backupDir, f)); } catch {} });
    }
  }

  return {
    firstRun,
    dataFile,
    get: () => state,
    set(next) { state = normalize(next); writeJson(dataFile, state); backup(); },
    getFired: () => fired,
    markFired(key) {
      fired[key] = true;
      const limit = Plan.addDays(Plan.todayKey(), -14);
      for (const k of Object.keys(fired)) { const d = k.split(':')[1]; if (d && d < limit) delete fired[k]; }
      writeJson(firedFile, fired);
    },
    validate: (obj) => (obj && typeof obj === 'object' && obj.app === 'zid' && obj.settings && obj.days ? normalize(obj) : null),
  };
}

module.exports = { createStore };
