/*
 * Prières, côté appli :
 * - position : service de localisation de Windows (aucune clé, rien de payant)
 * - ville et mosquées : OpenStreetMap (gratuit, sans compte)
 * - voix d'adhan : téléchargées une fois depuis GitHub (abodehq/Athan-MP3), gardées dans le dossier "adhan"
 * - à l'heure de chaque prière : notification, et adhan joué par la fenêtre
 * Une fois la position connue, les horaires se calculent sans Internet.
 */
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const I18n = require('../core/i18n');
const { tr } = I18n;
const Pr = require('../core/prayer');

const UA = { 'User-Agent': 'ZID/1.0 (application de bureau)' };
const GRACE = 3 * 60000; // PC en veille à l'heure de la prière : on ne joue plus l'adhan après 3 min

// --- Position (Windows) ---
const LOCATE_PS = `
$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Devices.Geolocation.Geolocator, Windows.Devices.Geolocation, ContentType = WindowsRuntime]
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
  $acc = $asTask.MakeGenericMethod([Windows.Devices.Geolocation.GeolocationAccessStatus]).Invoke($null, @([Windows.Devices.Geolocation.Geolocator]::RequestAccessAsync()))
  $acc.Wait(15000) | Out-Null
  if ($acc.Result -ne 'Allowed') { Write-Output ('{"error":"denied"}'); exit }
  $g = New-Object Windows.Devices.Geolocation.Geolocator
  $t = $asTask.MakeGenericMethod([Windows.Devices.Geolocation.Geoposition]).Invoke($null, @($g.GetGeopositionAsync()))
  if (-not $t.Wait(25000)) { Write-Output ('{"error":"timeout"}'); exit }
  $c = $t.Result.Coordinate
  $inv = [Globalization.CultureInfo]::InvariantCulture
  Write-Output ('{"lat":' + $c.Point.Position.Latitude.ToString($inv) + ',"lon":' + $c.Point.Position.Longitude.ToString($inv) + ',"accuracy":' + [math]::Round($c.Accuracy).ToString($inv) + '}')
} catch { Write-Output ('{"error":"off"}') }
`;

function locate() {
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', LOCATE_PS], { timeout: 45000, windowsHide: true }, (err, out) => {
      if (err && !out) return resolve({ error: 'off' });
      const line = String(out || '').trim().split(/\r?\n/).pop();
      try { resolve(JSON.parse(line)); } catch { resolve({ error: 'off' }); }
    });
  });
}

// --- OpenStreetMap ---
const getJson = async (url, opts = {}) => {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000), ...opts, ...(opts.headers ? { headers: { ...UA, ...opts.headers } } : {}) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function placeName(a) {
  if (!a) return '';
  const city = a.city || a.town || a.village || a.municipality || a.county || '';
  return [city, a.country].filter(Boolean).join(', ');
}

async function reverse(lat, lon) {
  try {
    const j = await getJson(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${lat}&lon=${lon}&accept-language=${I18n.lang}`);
    return { place: placeName(j.address) || j.display_name || '', cc: (j.address || {}).country_code || '' };
  } catch { return { place: '', cc: '' }; }
}

async function geocode(q) {
  const j = await getJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=${I18n.lang}&q=${encodeURIComponent(q)}`);
  return j.map((e) => ({ name: placeName(e.address) || e.display_name, detail: e.display_name, lat: Number(e.lat), lon: Number(e.lon), cc: (e.address || {}).country_code || '' }))
    .filter((e, i, a) => a.findIndex((x) => x.detail === e.detail) === i);
}

function meters(lat, lon, b) {
  const R = 6371e3, rad = (d) => (d * Math.PI) / 180;
  const dLa = rad(b.lat - lat), dLo = rad(b.lon - lon);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(b.lat)) * Math.sin(dLo / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const MOSQUE_NAME = /mosqu|masjid|mesquita|mezquita|moschee|camii|مسجد|islam/i;
const NOT_MOSQUE = /[ée]glise|church|temple|évangél|synagog|chapelle/i;

async function mosques(lat, lon) {
  const found = new Map();
  const add = (id, name, addr, p) => { if (!found.has(id)) found.set(id, { id: String(id), name: name || tr('Mosquée'), addr: addr || '', d: meters(lat, lon, p) }); };
  // 1) Overpass : toutes les mosquées dans un rayon de 10 km (selon les étiquettes de la carte)
  const q = `[out:json][timeout:25];nwr["amenity"="place_of_worship"]["religion"="muslim"](around:10000,${lat},${lon});out center tags;`;
  for (const url of OVERPASS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(30000) });
      if (!r.ok) continue;
      const j = JSON.parse(await r.text());
      for (const e of j.elements || []) {
        const p = e.center || e, t = e.tags || {};
        add(`${e.type}${e.id}`, t.name || t[`name:${I18n.lang}`] || t['name:ar'], [t['addr:housenumber'], t['addr:street'], t['addr:city']].filter(Boolean).join(' '), p);
      }
      break;
    } catch { /* serveur suivant */ }
  }
  // 2) Sinon (serveurs indisponibles) : recherche par nom autour de toi
  if (!found.size) {
    const d = 0.09, vb = [lon - d, lat + d, lon + d, lat - d].join(',');
    for (const word of ['mosque', 'mosquée', 'masjid', 'مسجد']) {
      try {
        const j = await getJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(word)}&viewbox=${vb}&bounded=1&limit=40&accept-language=${I18n.lang}`);
        for (const e of j) {
          if (!MOSQUE_NAME.test(e.name || '') || NOT_MOSQUE.test(e.name || '')) continue;
          add(`${e.osm_type}${e.osm_id}`, e.name, e.display_name.split(',').slice(1, 3).join(',').trim(), { lat: Number(e.lat), lon: Number(e.lon) });
        }
      } catch { /* mot suivant */ }
      await wait(1100); // règle d'OpenStreetMap : une demande par seconde au plus
    }
  }
  return [...found.values()].filter((m) => !NOT_MOSQUE.test(m.name)).sort((a, b) => a.d - b.d).slice(0, 12);
}

// --- Voix d'adhan ---
function createVoices(dir) {
  const folder = path.join(dir, 'adhan');
  fs.mkdirSync(folder, { recursive: true });
  const file = (f) => path.join(folder, path.basename(f));
  const pending = new Map();
  const has = (f) => { try { return fs.statSync(file(f)).size > 50000; } catch { return false; } };
  function ensure(f) {
    if (!Pr.VOICES.some((v) => v.file === f)) return Promise.resolve(false);
    if (has(f)) return Promise.resolve(true);
    if (pending.has(f)) return pending.get(f);
    const job = (async () => {
      try {
        const r = await fetch(Pr.VOICE_URL + encodeURIComponent(f), { headers: UA, signal: AbortSignal.timeout(60000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 50000) throw new Error('fichier trop petit');
        fs.writeFileSync(file(f) + '.tmp', buf);
        fs.renameSync(file(f) + '.tmp', file(f));
        return true;
      } catch (e) { console.warn('Adhan : téléchargement impossible (' + e.message + ')'); return false; } finally { pending.delete(f); }
    })();
    pending.set(f, job);
    return job;
  }
  async function data(f) { return (await ensure(f)) ? fs.readFileSync(file(f)) : null; }
  return { ensure, data, has };
}

// --- Heure des prières ---
function createPrayerClock({ store, onPrayer, onBefore }) {
  function check(now = new Date()) {
    const p = Pr.fix(store.get().settings.prayer);
    const list = Pr.times(p, now);
    if (!list) return;
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const fired = store.getFired();
    for (const x of list) {
      const mode = p.mode[x.id];
      if (mode === 'off') continue;
      if (p.before && !x.sun) {
        const b = x.time - p.before * 60000;
        const k = `priere-avant:${day}:${x.id}`;
        if (now >= b && now < x.time && !fired[k]) { store.markFired(k); onBefore && onBefore(x, p); }
      }
      const k = `priere:${day}:${x.id}`;
      if (now >= x.time && now - x.time <= GRACE && !fired[k]) { store.markFired(k); onPrayer && onPrayer(x, p, mode); }
    }
  }
  return { check };
}

module.exports = { locate, reverse, geocode, mosques, createVoices, createPrayerClock };
