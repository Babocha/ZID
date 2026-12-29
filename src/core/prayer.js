/*
 * Prières : calcul des horaires (avec adhan-js, sans Internet), réglages et voix d'adhan.
 * Réglage : settings.prayer (voir defaults()).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../vendor/adhan.js'), require('./i18n'));
  else root.Prayer = factory(root.adhan, root.I18n);
})(typeof self !== 'undefined' ? self : this, function (adhan, I18n) {
  'use strict';
  const { tr } = I18n;

  const NAMES = [
    { id: 'fajr', fr: 'Fajr', ar: 'الفجر' },
    { id: 'sunrise', get fr() { return tr('Chourouk'); }, ar: 'الشروق', sun: true },
    { id: 'dhuhr', fr: 'Dhuhr', ar: 'الظهر' },
    { id: 'asr', fr: 'Asr', ar: 'العصر' },
    { id: 'maghrib', fr: 'Maghrib', ar: 'المغرب' },
    { id: 'isha', fr: 'Isha', ar: 'العشاء' },
  ];
  const IDS = NAMES.map((n) => n.id);

  const METHODS = [
    { id: 'custom', get label() { return tr('Personnalisée (angles Fajr et Isha)'); } },
    { id: 'uoif', get label() { return tr('UOIF (France) · 12°'); } },
    { id: 'france18', get label() { return tr('France · 18° (Mosquée de Paris)'); } },
    { id: 'morocco', get label() { return tr('Maroc (Habous) · 19° / 17°'); } },
    { id: 'mwl', get label() { return tr('Ligue islamique mondiale'); } },
    { id: 'ummalqura', get label() { return tr('Umm al-Qura (La Mecque)'); } },
    { id: 'egypt', get label() { return tr('Égypte'); } },
    { id: 'turkey', get label() { return tr('Turquie (Diyanet)'); } },
    { id: 'karachi', label: 'Karachi' },
    { id: 'isna', get label() { return tr('Amérique du Nord (ISNA)'); } },
    { id: 'moonsighting', label: 'Moonsighting Committee' },
    { id: 'dubai', get label() { return tr('Dubaï'); } },
    { id: 'qatar', label: 'Qatar' },
    { id: 'kuwait', get label() { return tr('Koweït'); } },
    { id: 'singapore', get label() { return tr('Singapour'); } },
  ];

  // La méthode proposée selon le pays (code à deux lettres) ; chacun peut la changer ensuite
  const COUNTRY = { ma: 'morocco', fr: 'uoif', sa: 'ummalqura', eg: 'egypt', tr: 'turkey', pk: 'karachi', us: 'isna', ca: 'isna', ae: 'dubai', qa: 'qatar', kw: 'kuwait', sg: 'singapore' };
  const methodFor = (cc) => COUNTRY[String(cc || '').toLowerCase()] || 'mwl';

  // Voix d'adhan : projet GitHub abodehq/Athan-MP3, téléchargées la première fois qu'on les choisit
  const VOICE_URL = 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/';
  const VOICES = [
    { file: 'Athan Mishary Alafasi.mp3', name: 'Mishary Alafasy' },
    { file: 'Athan Makkah.mp3', get name() { return tr('La Mecque'); } },
    { file: 'Athan Nasser Alqatami.mp3', name: 'Nasser Al-Qatami' },
    { file: 'Athan Mansoor Az-Zahrani.mp3', name: 'Mansour Az-Zahrani' },
    { file: 'Athan Mohammad Almenshawy.mp3', name: 'Mohammad Al-Minshawi' },
    { file: 'Athan Abed Albase6.mp3', name: 'Abdul Basit' },
    { file: 'Athan Mohammad Ref3at.mp3', name: 'Mohammad Refaat' },
    { file: 'Athan Hamad Deghreri.mp3', name: 'Hamad Deghreri' },
    { file: 'Athan Hamdan Almalki.mp3', name: 'Hamdan Al-Malki' },
    { file: 'Athan Ibrahim Al-Arkani.mp3', name: 'Ibrahim Al-Arkani' },
    { file: 'Athan Majed Al-hamathani.mp3', name: 'Majed Al-Hamathani' },
    { file: 'Athan Ahmad Nuyne3.mp3', name: 'Ahmad Nuyne' },
    { file: 'Athan Suhaib Khatba.mp3', name: 'Suhaib Khatba' },
    { file: 'Athan Al-fajer - Malek chebae.mp3', name: 'Malek Chebae (Fajr)' },
  ];
  const FAJR_SAME = 'same';
  const MODES = ['adhan', 'notif', 'off'];

  function defaults() {
    return {
      lat: null, lon: null, place: '', accuracy: null,
      method: 'uoif', madhab: 'shafi',
      fajrAngle: 15, ishaAngle: 14,   // pour la méthode « Personnalisée »
      adjusts: {},            // écarts en minutes, gardés pour chaque mosquée : { [mosquée]: { fajr: 2, ... } }
      mode: { fajr: 'adhan', sunrise: 'off', dhuhr: 'adhan', asr: 'adhan', maghrib: 'adhan', isha: 'adhan' },
      voice: 'Athan Mishary Alafasi.mp3',
      fajrVoice: 'Athan Al-fajer - Malek chebae.mp3',
      volume: 70,
      before: 0,              // rappel N minutes avant (0 = non)
      mosque: null,           // { id, name, addr, d }
      mosques: [],            // dernière recherche
      card: true,             // carte sur Aujourd'hui
    };
  }

  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const voiceOk = (f) => VOICES.some((v) => v.file === f);

  function fix(p) {
    const d = defaults();
    const s = { ...d, ...(p && typeof p === 'object' ? p : {}) };
    s.lat = num(s.lat); s.lon = num(s.lon); s.accuracy = num(s.accuracy);
    if (s.lat == null || s.lon == null || Math.abs(s.lat) > 90 || Math.abs(s.lon) > 180) { s.lat = null; s.lon = null; }
    s.place = typeof s.place === 'string' ? s.place.slice(0, 120) : '';
    if (!METHODS.some((m) => m.id === s.method)) s.method = d.method;
    if (!['shafi', 'hanafi'].includes(s.madhab)) s.madhab = d.madhab;
    const angle = (v, def) => { const n = Math.round(Number(v) * 2) / 2; return n >= 8 && n <= 22 ? n : def; };
    s.fajrAngle = angle(s.fajrAngle, d.fajrAngle);
    s.ishaAngle = angle(s.ishaAngle, d.ishaAngle);
    s.mode = { ...d.mode, ...(s.mode && typeof s.mode === 'object' ? s.mode : {}) };
    for (const k of IDS) if (!MODES.includes(s.mode[k])) s.mode[k] = d.mode[k];
    s.adjusts = s.adjusts && typeof s.adjusts === 'object' ? s.adjusts : {};
    if (!voiceOk(s.voice)) s.voice = d.voice;
    if (s.fajrVoice !== FAJR_SAME && !voiceOk(s.fajrVoice)) s.fajrVoice = d.fajrVoice;
    s.volume = Math.max(0, Math.min(100, Math.round(Number(s.volume)))); if (!Number.isFinite(s.volume)) s.volume = d.volume;
    s.before = [0, 10, 15].includes(Number(s.before)) ? Number(s.before) : 0;
    s.mosque = s.mosque && typeof s.mosque === 'object' && s.mosque.name ? s.mosque : null;
    s.mosques = Array.isArray(s.mosques) ? s.mosques.slice(0, 15) : [];
    s.card = s.card !== false;
    return s;
  }

  const adjKey = (p) => (p.mosque ? String(p.mosque.id || p.mosque.name) : '_');
  const adjust = (p) => { const a = p.adjusts[adjKey(p)]; return a && typeof a === 'object' ? a : {}; };

  function params(p) {
    const C = adhan.CalculationMethod;
    let prm;
    switch (p.method) {
      case 'custom': prm = C.Other(); prm.fajrAngle = p.fajrAngle; prm.ishaAngle = p.ishaAngle; break;
      case 'uoif': prm = C.Other(); prm.fajrAngle = 12; prm.ishaAngle = 12; break;
      case 'france18': prm = C.Other(); prm.fajrAngle = 18; prm.ishaAngle = 18; break;
      case 'morocco': prm = C.Other(); prm.fajrAngle = 19; prm.ishaAngle = 17; prm.methodAdjustments = { ...prm.methodAdjustments, dhuhr: 5, maghrib: 5 }; break;
      case 'mwl': prm = C.MuslimWorldLeague(); break;
      case 'ummalqura': prm = C.UmmAlQura(); break;
      case 'egypt': prm = C.Egyptian(); break;
      case 'turkey': prm = C.Turkey(); break;
      case 'karachi': prm = C.Karachi(); break;
      case 'isna': prm = C.NorthAmerica(); break;
      case 'moonsighting': prm = C.MoonsightingCommittee(); break;
      case 'dubai': prm = C.Dubai(); break;
      case 'qatar': prm = C.Qatar(); break;
      case 'kuwait': prm = C.Kuwait(); break;
      case 'singapore': prm = C.Singapore(); break;
      default: prm = C.MuslimWorldLeague();
    }
    prm.madhab = p.madhab === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
    return prm;
  }

  // Les 6 horaires d'un jour : [{ id, fr, ar, sun, time: Date }], ou null sans position
  function times(pr, day = new Date()) {
    const p = fix(pr);
    if (p.lat == null) return null;
    const coords = new adhan.Coordinates(p.lat, p.lon);
    const prm = params(p);
    if (adhan.HighLatitudeRule && adhan.HighLatitudeRule.recommended) prm.highLatitudeRule = adhan.HighLatitudeRule.recommended(coords);
    const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
    const t = new adhan.PrayerTimes(coords, d, prm);
    const a = adjust(p);
    return NAMES.map((n) => {
      const time = new Date(t[n.id].getTime() + (Number(a[n.id]) || 0) * 60000);
      time.setSeconds(0, 0);
      return { ...n, time };
    });
  }

  // Prochaine prière (sans le Chourouk) : { ...nom, time, tomorrow }
  function next(pr, now = new Date()) {
    const today = times(pr, now);
    if (!today) return null;
    const n = today.find((x) => !x.sun && x.time > now);
    if (n) return { ...n, tomorrow: false };
    const tm = new Date(now); tm.setDate(tm.getDate() + 1);
    return { ...times(pr, tm)[0], tomorrow: true };
  }

  const pad = (n) => String(n).padStart(2, '0');
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  function left(t, now = new Date()) {
    const min = Math.max(0, Math.ceil((t - now) / 60000));
    if (min < 1) return tr("dans moins d'une minute");
    const h = Math.floor(min / 60), m = min % 60;
    return tr('dans {0}', h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`);
  }
  const voiceFor = (p, id) => (id === 'fajr' && p.fajrVoice !== FAJR_SAME ? p.fajrVoice : p.voice);
  const voiceName = (f) => (VOICES.find((v) => v.file === f) || {}).name || f;
  const distance = (d) => (d < 1000 ? `${Math.round(d / 10) * 10} m` : `${I18n.dec((d / 1000).toFixed(1))} km`);

  return { methodFor, NAMES, IDS, METHODS, VOICES, VOICE_URL, FAJR_SAME, MODES, defaults, fix, times, next, left, hm, adjKey, adjust, voiceFor, voiceName, distance };
});
