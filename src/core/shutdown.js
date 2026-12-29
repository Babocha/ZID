/*
 * Arrêt programmé du PC : calcul de la prochaine heure d'arrêt (partagé entre l'appli et la fenêtre).
 * Réglage : settings.shutdown = { at, daily, time, action, warn, skip }
 *   at     : 'AAAA-MM-JJTHH:MM' pour un arrêt unique, ou null
 *   daily  : true = tous les soirs à "time"
 *   action : 'off' (éteindre) | 'sleep' (veille) | 'restart' (redémarrer)
 *   warn   : minutes de préavis (notification)
 *   skip   : 'AAAA-MM-JJ' = soir annulé (en mode tous les soirs)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./i18n'));
  else root.Shutdown = factory(root.I18n);
})(typeof self !== 'undefined' ? self : this, function (I18n) {
  'use strict';

  const GRACE = 2 * 60000; // si le PC était éteint ou en veille à l'heure prévue, on n'agit plus après 2 min
  const ACTIONS = ['off', 'sleep', 'restart'];
  const pad = (n) => String(n).padStart(2, '0');
  const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const local = (d) => `${key(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

  function defaults() {
    return { at: null, daily: false, time: '23:30', action: 'off', warn: 5, skip: null, id: null };
  }

  function fix(sd) {
    const d = defaults();
    const s = { ...d, ...(sd && typeof sd === 'object' ? sd : {}) };
    if (!(typeof s.at === 'string' && AT.test(s.at))) s.at = null;
    s.daily = !!s.daily;
    if (!(typeof s.time === 'string' && TIME.test(s.time))) s.time = d.time;
    if (!ACTIONS.includes(s.action)) s.action = d.action;
    s.warn = [1, 5, 10].includes(Number(s.warn)) ? Number(s.warn) : d.warn;
    if (!(typeof s.skip === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.skip))) s.skip = null;
    if (typeof s.id !== 'string') s.id = null;
    return s;
  }

  const parseAt = (at) => { const [d, t] = at.split('T'); const [y, m, dd] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number); return new Date(y, m - 1, dd, h, mi, 0, 0); };
  const atTime = (day, time) => { const [h, m] = time.split(':').map(Number); const d = new Date(day); d.setHours(h, m, 0, 0); return d; };

  // Prochaine heure d'arrêt (Date) ou null. Une heure passée depuis moins de 2 min compte encore.
  function next(sd, now = new Date()) {
    const s = fix(sd);
    if (s.daily) {
      for (let i = 0; i < 3; i++) {
        const day = new Date(now); day.setDate(day.getDate() + i);
        const t = atTime(day, s.time);
        if (now - t > GRACE) continue;
        if (s.skip === key(t)) continue;
        return t;
      }
      return null;
    }
    if (s.at) { const t = parseAt(s.at); return now - t > GRACE ? null : t; }
    return null;
  }

  // "Dans 2 h 26 min"
  function left(t, now = new Date()) {
    const min = Math.max(0, Math.ceil((t - now) / 60000));
    if (min < 1) return tr("dans moins d'une minute");
    const h = Math.floor(min / 60), m = min % 60;
    return tr('dans {0}', h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`);
  }

  // Prochaine fois à "time" (aujourd'hui, ou demain si l'heure est passée)
  function nextAt(time, now = new Date()) {
    let t = atTime(now, time);
    if (t <= now) { t = new Date(t); t.setDate(t.getDate() + 1); }
    return local(t);
  }

  const LABEL = { get off() { return tr("s'éteindra"); }, get sleep() { return tr('se mettra en veille'); }, get restart() { return tr('redémarrera'); } };
  const VERB = { get off() { return tr('Éteindre'); }, get sleep() { return tr('Mettre en veille'); }, get restart() { return tr('Redémarrer'); } };

  return { GRACE, ACTIONS, defaults, fix, next, left, nextAt, local, key, LABEL, VERB };
});
