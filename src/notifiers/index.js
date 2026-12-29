/*
 * Les "canaux" de rappel. Aujourd'hui il n'y en a qu'un : les notifications Windows.
 *
 * Pour ajouter l'iPhone plus tard : créer un fichier (par exemple ios.js) qui exporte
 *   { name: 'iphone', send: async ({ title, body }) => { ...envoi via un service de notifications... } }
 * puis l'ajouter dans la liste ci-dessous. Rien d'autre à changer.
 */
const windows = require('./windows');

function createNotifiers(ctx) {
  return [windows(ctx)];
}

async function sendAll(notifiers, message) {
  for (const n of notifiers) {
    try { await n.send(message); } catch (e) { console.error(`Rappel non envoyé (${n.name}) :`, e); }
  }
}

module.exports = { createNotifiers, sendAll };
