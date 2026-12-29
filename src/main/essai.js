/*
 * Mode essai (npm start) : le nom et l'icône de ZID dans les notifications Windows.
 * Windows les prend dans le raccourci du menu Démarrer qui porte l'identifiant de l'appli.
 * Hors installation, Electron crée lui-même un raccourci « Electron » avec cet identifiant,
 * une seule fois, quand les notifications sont préparées. On le remplace par « Zid (essai) ».
 */
const { app, shell, Notification } = require('electron');
const fs = require('fs');
const path = require('path');

function nameNotifications(appId) {
  if (app.isPackaged || process.platform !== 'win32') return;
  const root = path.join(__dirname, '..', '..');
  const menu = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
  const auto = path.join(menu, 'Electron.lnk');
  const ours = path.join(menu, 'Zid (essai).lnk');
  const replace = () => {
    try {
      // On ne supprime que le raccourci créé pour cette copie de ZID, pas celui d'un autre projet
      if (fs.existsSync(auto)) {
        const l = shell.readShortcutLink(auto);
        if (l.appUserModelId === appId && path.normalize(l.target).toLowerCase() === process.execPath.toLowerCase()) fs.unlinkSync(auto);
      }
      shell.writeShortcutLink(ours, fs.existsSync(ours) ? 'replace' : 'create', {
        target: process.execPath, args: `"${root}"`, cwd: root, description: 'Zid (essai)',
        icon: path.join(root, 'build', 'icon.ico'), iconIndex: 0,
        appUserModelId: appId, toastActivatorClsid: app.toastActivatorCLSID,
      });
    } catch (e) { console.error("Nom des notifications d'essai :", e); }
  };
  Notification.isSupported(); // prépare les notifications : Electron écrit son raccourci ici
  replace();
  setTimeout(replace, 1500); // au cas où il l'écrirait un peu plus tard
}

module.exports = { nameNotifications };
