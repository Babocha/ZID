/*
 * Mises à jour : ZID regarde sur GitHub (page Releases) s'il existe une version plus récente.
 * Rien n'est téléchargé ni installé sans un clic. Le fichier reçu est vérifié (sha512) avant l'installation.
 * Essai sans GitHub : ZID_MAJ_ESSAI=http://localhost:8123 npm start (jamais actif dans l'appli installée).
 */
const fs = require('fs');
const path = require('path');
const N = require('../core/nouveautes');

function createUpdater({ app, onChange, beforeInstall, updater }) {
  let state = { status: 'none', version: null, notes: null, percent: 0 }; // none | checking | ready | downloading | installing | error
  let up = updater || null, busy = false;
  const set = (p) => { state = { ...state, ...p }; onChange(state); };
  const test = !app.isPackaged && process.env.ZID_MAJ_ESSAI;

  function load() {
    if (up || !(app.isPackaged || test)) return up;
    up = require('electron-updater').autoUpdater;
    if (test) {
      const conf = path.join(app.getPath('userData'), 'maj-essai.yml');
      fs.writeFileSync(conf, `provider: generic\nurl: ${test}\nupdaterCacheDirName: zid-maj-essai\n`);
      up.forceDevUpdateConfig = true;
      up.updateConfigPath = conf;
    }
    return up;
  }
  function setup() {
    if (!load() || up.zidReady) return !!up;
    up.zidReady = true;
    up.autoDownload = false;
    up.autoInstallOnAppQuit = false;
    up.logger = null;
    up.on('error', () => {}); // déjà géré plus bas ; sans ça, une coupure d'Internet ferait planter l'appli
    up.on('download-progress', (p) => { const percent = Math.floor(p.percent || 0); if (percent !== state.percent) set({ percent }); });
    return true;
  }

  // Renvoie 'ready' (nouvelle version), 'latest' (déjà à jour), 'net' (pas de réponse) ou 'off' (mode essai)
  async function check() {
    if (!setup()) return 'off';
    if (busy || ['downloading', 'installing'].includes(state.status)) return 'ready';
    busy = true;
    try {
      const r = await up.checkForUpdates();
      if (!r || !r.isUpdateAvailable) { set({ status: 'none', version: null, notes: null }); return 'latest'; }
      set({ status: 'ready', version: r.updateInfo.version, notes: N.fromText(r.updateInfo.releaseNotes), percent: 0 });
      return 'ready';
    } catch (e) {
      console.error('Mise à jour :', e.message);
      return state.version ? 'ready' : 'net'; // une version déjà trouvée reste proposée
    } finally { busy = false; }
  }
  async function install() {
    if (!up || !state.version || ['downloading', 'installing'].includes(state.status)) return false;
    set({ status: 'downloading', percent: 0 });
    try {
      await up.downloadUpdate();
      set({ status: 'installing', percent: 100 });
      beforeInstall();
      up.quitAndInstall(true, true); // sans fenêtre d'installation, puis ZID se rouvre
      return true;
    } catch (e) {
      console.error('Mise à jour :', e.message);
      set({ status: 'error', percent: 0 });
      return false;
    }
  }
  return { check, install, get: () => state };
}

module.exports = { createUpdater };
