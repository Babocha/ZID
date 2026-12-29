/*
 * ZID — programme principal.
 * Ouvre la fenêtre, garde l'appli près de l'horloge (zone de notification),
 * sauvegarde les données et envoie les rappels.
 */
const { app, BrowserWindow, ipcMain, Tray, Menu, nativeTheme, nativeImage, dialog, shell, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const I18n = require('./src/core/i18n');
const { tr } = I18n;
const Plan = require('./src/core/plan');
const { dueReminders } = require('./src/core/reminders');
const { createStore } = require('./src/main/store');
const { createNotifiers, sendAll } = require('./src/notifiers');
const { createStickies } = require('./src/main/stickies');
const { createShutdown } = require('./src/main/shutdown');
const Sd = require('./src/core/shutdown');
const Pr = require('./src/core/prayer');
const Haja = require('./src/core/haja');
const PrM = require('./src/main/prayer');
const { nameNotifications } = require('./src/main/essai');
const { createUpdater } = require('./src/main/update');

// Identifiant que Windows utilise pour le nom et l'icône des notifications et de la barre des tâches.
// Il doit être le même que "appId" dans package.json (le raccourci du menu Démarrer le porte).
// En mode essai (non installé), on en prend un autre pour ne pas mélanger avec l'appli installée.
const APP_ID = app.isPackaged ? 'Zid.App' : 'Zid.Dev';
app.setAppUserModelId(APP_ID);
app.setPath('userData', process.env.ZID_DATA_DIR || path.join(app.getPath('appData'), app.isPackaged ? 'Zid' : 'Zid-essai'));

if (!app.requestSingleInstanceLock()) { app.quit(); }

const ICON = path.join(__dirname, 'src', 'assets', 'icon.png');
const TRAY_ICON = path.join(__dirname, 'src', 'assets', 'tray.png');
let win = null;
let tray = null;
let store = null;
let notifiers = [];
let stickies = null;
let shutdown = null;
let voices = null;
let prayerClock = null;
let adhanPlaying = false;
let updater = null;
let quitting = false;

const COLORS = {
  light: { bg: '#F2F2F7', symbol: '#1C1C1E' },
  dark: { bg: '#1C1C1E', symbol: '#F5F5F7' },
};
const palette = () => (nativeTheme.shouldUseDarkColors ? COLORS.dark : COLORS.light);

function createWindow(show = true) {
  win = new BrowserWindow({
    width: 1180, height: 800, minWidth: 860, minHeight: 600,
    show: false,
    title: 'ZID',
    icon: ICON,
    backgroundColor: palette().bg,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: palette().bg, symbolColor: palette().symbol, height: 44 },
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true,
      autoplayPolicy: 'no-user-gesture-required', // l'adhan doit pouvoir partir tout seul, à l'heure
      backgroundThrottling: false },
  });
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'), { query: { lang: I18n.lang } });
  win.once('ready-to-show', () => { if (show) win.show(); });
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    const fired = store.getFired();
    if (!fired['hint:tray']) {
      store.markFired('hint:tray');
      tray && tray.displayBalloon({ iconType: 'info', title: tr('ZID reste disponible'), content: tr("ZID est ici, près de l'horloge, pour t'envoyer tes rappels. Clic droit > Quitter pour fermer vraiment.") });
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}

function showWindow(view) {
  if (!win || win.isDestroyed()) createWindow(true);
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  win.webContents.send('wake');
  if (view) win.webContents.send('navigate', view);
}

function createTray() {
  let img = nativeImage.createFromPath(TRAY_ICON);
  if (img.isEmpty()) img = nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('ZID');
  updateTrayMenu();
  tray.on('click', () => showWindow());
  tray.on('double-click', () => showWindow());
}

// Menu du clic droit près de l'horloge (avec « Annuler l'arrêt » quand un arrêt est prévu)
function updateTrayMenu() {
  if (!tray) return;
  const sd = store ? store.get().settings.shutdown : null;
  const t = sd ? Sd.next(sd) : null;
  const pad = (n) => String(n).padStart(2, '0');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: tr('Ouvrir ZID'), click: () => showWindow('today') },
    { label: tr('Afficher les notes du bureau'), click: () => stickies && stickies.showAll() },
    ...(adhanPlaying ? [{ type: 'separator' }, { label: tr("Couper l'adhan"), click: () => win && !win.isDestroyed() && win.webContents.send('adhan:stop') }] : []),
    ...(t ? [{ type: 'separator' }, { label: tr("Annuler l'arrêt du PC ({0}:{1})", pad(t.getHours()), pad(t.getMinutes())), click: () => shutdown.cancel() }] : []),
    { type: 'separator' },
    { label: tr('Quitter'), click: () => { quitting = true; app.quit(); } },
  ]));
}

/* ---------- Démarrage avec Windows ---------- */
function setAutostart(on) {
  if (!app.isPackaged) return false; // seulement pour l'appli installée
  app.setLoginItemSettings({ openAtLogin: !!on, name: 'Zid', path: process.execPath, args: ['--au-demarrage'] });
  return loginItem().openAtLogin;
}
const loginItem = () => app.getLoginItemSettings({ name: 'Zid', path: process.execPath, args: ['--au-demarrage'] });
const autostartOn = () => app.isPackaged && loginItem().openAtLogin;
// Coupé à la main dans le Gestionnaire des tâches de Windows (onglet Démarrage) ?
const autostartBlocked = () => { if (!app.isPackaged) return false; const l = loginItem(); return l.openAtLogin && l.executableWillLaunchAtLogin === false; };

/* ---------- Rappels ---------- */
async function checkReminders() {
  try {
    const due = dueReminders(new Date(), store.get(), store.getFired());
    for (const r of due) {
      store.markFired(r.key);
      await sendAll(notifiers, r);
    }
  } catch (e) { console.error('Erreur rappels :', e); }
}

function applyTheme(mode) {
  nativeTheme.themeSource = ['light', 'dark'].includes(mode) ? mode : 'system';
}

/* ---------- Échanges avec la fenêtre ---------- */
function registerIpc() {
  ipcMain.handle('state:get', () => store.get());
  ipcMain.handle('state:save', (_e, s) => { store.set(stickies.merge(s)); stickies.sync(); updateTrayMenu(); return true; });
  ipcMain.handle('prayer:locate', async () => {
    const r = await PrM.locate();
    if (r.error) return r;
    Object.assign(r, await PrM.reverse(r.lat, r.lon));
    return r;
  });
  ipcMain.handle('prayer:geocode', async (_e, q) => { try { return await PrM.geocode(String(q || '').slice(0, 100)); } catch { return { error: 'net' }; } });
  ipcMain.handle('prayer:mosques', async (_e, lat, lon) => { try { return await PrM.mosques(Number(lat), Number(lon)); } catch { return { error: 'net' }; } });
  ipcMain.handle('adhan:ensure', (_e, f) => voices.ensure(String(f)));
  ipcMain.handle('adhan:data', (_e, f) => voices.data(String(f)));
  ipcMain.on('adhan:playing', (_e, on) => { adhanPlaying = !!on; updateTrayMenu(); });
  ipcMain.handle('shutdown:cancel', () => { shutdown.cancel(); return store.get().settings.shutdown; });
  ipcMain.handle('app:info', () => ({ version: app.getVersion(), dataFile: store.dataFile, autostart: autostartOn(), autostartBlocked: autostartBlocked(), packaged: app.isPackaged }));
  ipcMain.handle('update:get', () => updater.get());
  ipcMain.handle('update:check', () => updater.check());
  ipcMain.handle('update:install', () => updater.install());
  ipcMain.handle('app:theme', (_e, mode) => { applyTheme(mode); return true; });
  ipcMain.handle('app:autostart', (_e, on) => setAutostart(on));
  ipcMain.handle('app:test-notification', async () => {
    const tasks = Plan.getTasks(store.get(), Plan.todayKey());
    const st = store.get(), haja = st.settings.haja, next = tasks.find((t) => !t.done);
    if (haja.on) { await sendAll(notifiers, { face: true, title: haja.name, body: Haja.now({ state: st, date: new Date(), tasks, next }).text }); return true; }
    await sendAll(notifiers, { title: tr("Voici ce que tu as à faire aujourd'hui"), body: tasks.map((t, i) => `${i + 1}. ${t.title}`).slice(0, 6).join('\n') || tr('Journée libre : repose-toi.') });
    return true;
  });
  ipcMain.handle('data:export', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: tr('Exporter une sauvegarde'), defaultPath: path.join(app.getPath('documents'), `zid-sauvegarde-${Plan.todayKey()}.json`),
      filters: [{ name: tr('Sauvegarde ZID'), extensions: ['json'] }],
    });
    if (canceled || !filePath) return false;
    fs.writeFileSync(filePath, JSON.stringify(store.get(), null, 2), 'utf8');
    return true;
  });
  ipcMain.handle('data:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: tr('Importer une sauvegarde'), properties: ['openFile'], filters: [{ name: tr('Sauvegarde ZID'), extensions: ['json'] }] });
    if (canceled || !filePaths[0]) return { ok: false };
    let obj = null;
    try { obj = store.validate(JSON.parse(fs.readFileSync(filePaths[0], 'utf8'))); } catch {}
    if (!obj) return { ok: false, error: tr("Ce fichier n'est pas une sauvegarde de ZID.") };
    store.set(obj);
    applyTheme(obj.settings.theme);
    win.webContents.send('state:replaced', store.get());
    stickies.sync();
    return { ok: true };
  });
  ipcMain.handle('data:open-folder', () => shell.showItemInFolder(store.dataFile));
}

app.on('second-instance', () => showWindow('today'));
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', (e) => e.preventDefault && e.preventDefault());

app.whenReady().then(() => {
  store = createStore(app.getPath('userData'), { lang: app.getLocale().startsWith('en') ? 'en' : 'fr' });
  applyTheme(store.get().settings.theme);
  // Démarrage avec Windows : remis en place s'il s'est perdu
  // (par exemple après une réinstallation), tant que le réglage est activé dans l'appli.
  if (app.isPackaged && store.get().settings.autostart && !autostartOn()) setAutostart(true);

  nameNotifications(APP_ID); // mode essai seulement
  notifiers = createNotifiers({
    iconPath: ICON,
    facePath: path.join(__dirname, 'src', 'assets', 'haja', 'visage.png'),
    onClick: (view) => {
      // Clic sur la notification d'une prière pendant l'adhan : on coupe le son
      if (view === 'prayers' && adhanPlaying && win && !win.isDestroyed()) win.webContents.send('adhan:stop');
      showWindow(view);
    },
  });
  stickies = createStickies({
    store, icon: ICON, isQuitting: () => quitting,
    showMain: (view) => showWindow(view),
    onNoteChanged: (n) => { if (win && !win.isDestroyed()) win.webContents.send('note:changed', n); },
  });
  shutdown = createShutdown({
    store,
    dry: !app.isPackaged || process.env.ZID_ARRET_ESSAI === '1',
    onChanged: (sd) => { updateTrayMenu(); if (win && !win.isDestroyed()) win.webContents.send('shutdown:changed', sd); },
    onWarn: (t, sd) => {
      const pad = (n) => String(n).padStart(2, '0');
      sendAll(notifiers, { title: tr('Le PC {0} à {1}:{2}', Sd.LABEL[sd.action], pad(t.getHours()), pad(t.getMinutes())), body: tr('Pense à enregistrer ton travail. Clique ici pour annuler.'), view: 'shutdown' });
      showWindow('shutdown');
    },
  });
  voices = PrM.createVoices(app.getPath('userData'));
  prayerClock = PrM.createPrayerClock({
    store,
    onBefore: (x, p) => sendAll(notifiers, { title: tr('{0} dans {1} min', x.fr, p.before), body: tr('À {0}', Pr.hm(x.time)) + (p.mosque ? ' · ' + p.mosque.name : ''), view: 'prayers' }),
    onPrayer: (x, p, mode) => {
      sendAll(notifiers, {
        title: x.sun ? tr('Chourouk · {0}', Pr.hm(x.time)) : `${x.fr} · ${Pr.hm(x.time)}`,
        body: (x.sun ? tr('Lever du soleil.') : tr("C'est l'heure de la prière{0}.", p.mosque ? ' · ' + p.mosque.name : '')) + (mode === 'adhan' ? tr(" Clique ici pour couper l'adhan.") : ''),
        view: 'prayers',
      });
      if (mode === 'adhan') {
        if (!win || win.isDestroyed()) createWindow(false);
        const send = () => win.webContents.send('adhan:play', { file: Pr.voiceFor(p, x.id), volume: p.volume, name: x.fr });
        if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send); else send();
      }
    },
  });
  updater = createUpdater({
    app,
    onChange: (u) => { if (win && !win.isDestroyed()) win.webContents.send('update:changed', u); },
    beforeInstall: () => { quitting = true; },
  });
  registerIpc();
  createTray();

  const startedWithWindows = process.argv.includes('--au-demarrage');
  createWindow(!startedWithWindows || store.get().settings.startOpen !== false);
  stickies.sync(); // remet les post-it sur le bureau

  nativeTheme.on('updated', () => {
    if (win && !win.isDestroyed()) {
      try { win.setTitleBarOverlay({ color: palette().bg, symbolColor: palette().symbol, height: 44 }); } catch {}
      win.setBackgroundColor(palette().bg);
    }
  });

  checkReminders();
  setInterval(checkReminders, 20 * 1000);
  const checkShutdown = () => { try { shutdown.check(); } catch (e) { console.error('Erreur arrêt du PC :', e); } };
  checkShutdown();
  setInterval(checkShutdown, 10 * 1000);
  const checkPrayers = () => { try { if (store.get().settings.modules.prayers) prayerClock.check(); } catch (e) { console.error('Erreur prières :', e); } };
  checkPrayers();
  setInterval(checkPrayers, 10 * 1000);
  // Les voix choisies sont téléchargées à l'avance, pour que l'adhan marche même sans Internet
  setTimeout(() => { if (!store.get().settings.modules.prayers) return; const p = store.get().settings.prayer; voices.ensure(p.voice); if (p.fajrVoice !== Pr.FAJR_SAME) voices.ensure(p.fajrVoice); }, 15000);
  // Une nouvelle version ? Peu après l'ouverture, puis toutes les 6 heures. Rien ne s'installe sans un clic.
  setTimeout(() => updater.check(), process.env.ZID_MAJ_ESSAI ? 1000 : 20000);
  setInterval(() => updater.check(), 6 * 3600 * 1000);
  setInterval(updateTrayMenu, 60 * 1000);
  powerMonitor.on('resume', () => { checkReminders(); checkShutdown(); checkPrayers(); win && win.webContents.send('wake'); });
  powerMonitor.on('unlock-screen', () => { checkReminders(); win && win.webContents.send('wake'); });
});
