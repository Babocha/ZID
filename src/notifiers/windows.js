// Canal de rappel : notifications Windows (en bas à droite de l'écran).
const { Notification } = require('electron');

module.exports = function windowsNotifier({ iconPath, facePath, onClick }) {
  const keep = new Set(); // évite que Windows "oublie" la notification avant le clic
  return {
    name: 'windows',
    send: async ({ title, body, view, face }) => {
      if (!Notification.isSupported()) return;
      const n = new Notification({ title, body, icon: face && facePath ? facePath : iconPath, silent: false });
      keep.add(n);
      n.on('click', () => { keep.delete(n); onClick && onClick(view || 'today'); });
      n.on('close', () => keep.delete(n));
      n.show();
    },
  };
};
