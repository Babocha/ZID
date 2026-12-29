/*
 * Arrêt programmé du PC : vérifie l'heure, prévient avant, puis éteint / met en veille / redémarre.
 * En mode essai (appli non installée, ou ZID_ARRET_ESSAI=1), rien n'est éteint : on l'écrit seulement.
 */
const { execFile } = require('child_process');
const Sd = require('../core/shutdown');

function run(action, dry) {
  if (dry) { console.log(`[essai] arrêt du PC : ${action}`); return; }
  const cb = (err) => { if (err) console.error('Arrêt du PC impossible :', err.message); };
  if (action === 'restart') return execFile('shutdown', ['/r', '/f', '/t', '0'], cb);
  if (action === 'sleep') {
    // Mise en veille (et pas en veille prolongée)
    return execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)"], cb);
  }
  return execFile('shutdown', ['/s', '/f', '/t', '0'], cb);
}

function createShutdown({ store, dry, onWarn, onChanged }) {
  // Change le réglage depuis l'appli principale (et prévient la fenêtre)
  function update(patch) {
    const s = store.get();
    s.settings.shutdown = Sd.fix({ ...s.settings.shutdown, ...patch });
    store.set(s);
    onChanged && onChanged(s.settings.shutdown);
  }

  function check(now = new Date()) {
    const sd = Sd.fix(store.get().settings.shutdown);
    // Un arrêt unique déjà passé depuis longtemps (PC éteint à ce moment-là) : on l'oublie
    if (!sd.daily && sd.at && !Sd.next(sd, now)) return update({ at: null });
    const t = Sd.next(sd, now);
    if (!t) return;
    const id = `${Sd.local(t)}:${sd.daily ? 'soir' : sd.id || ''}`;
    const fired = store.getFired();
    const warnAt = t - sd.warn * 60000;
    if (now >= warnAt && now < t && !fired[`arret-avis:${id}`]) {
      store.markFired(`arret-avis:${id}`);
      onWarn && onWarn(t, sd);
    }
    if (now >= t && now - t <= Sd.GRACE && !fired[`arret:${id}`]) {
      store.markFired(`arret:${id}`);
      if (!sd.daily) update({ at: null });
      run(sd.action, dry);
    }
  }

  // Annule le prochain arrêt : un arrêt unique est supprimé, en mode tous les soirs on saute ce soir.
  function cancel() {
    const sd = Sd.fix(store.get().settings.shutdown);
    const t = Sd.next(sd);
    if (sd.daily && t) update({ skip: Sd.key(t) });
    else update({ at: null });
  }

  return { check, cancel };
}

module.exports = { createShutdown };
