const test = require('node:test');
const assert = require('node:assert');
const N = require('../src/core/nouveautes');
const { createUpdater } = require('../src/main/update');
const { version } = require('../package.json');

test('les nouveautés de la version actuelle existent dans les deux langues', () => {
  const x = N.of(version);
  assert.ok(x && x.fr.length && x.fr.length === x.en.length);
  assert.deepEqual(N.fromText(N.toText(x)), { fr: x.fr, en: x.en });
  assert.deepEqual(N.fromText('<p>autre chose</p>'), { fr: [], en: [] });
});

const fake = (o = {}) => ({ on() {}, calls: [], async checkForUpdates() { if (o.net) throw new Error('net'); return { isUpdateAvailable: !o.latest, updateInfo: { version: '9.0.0', releaseNotes: N.toText({ fr: ['a'], en: ['b'] }) } }; },
  async downloadUpdate() { if (o.dl) throw new Error('dl'); this.calls.push('download'); }, quitAndInstall(...a) { this.calls.push(a); } });
const make = (up) => { let before = 0; const u = createUpdater({ app: { isPackaged: true }, onChange() {}, beforeInstall: () => before++, updater: up }); return { u, before: () => before }; };

test('une mise à jour attend un clic, puis s’installe et rouvre ZID', async () => {
  const up = fake(), { u, before } = make(up);
  assert.equal(await u.install(), false); // rien trouvé encore
  assert.equal(await u.check(), 'ready');
  assert.equal(up.autoDownload, false);
  assert.deepEqual(up.calls, []);
  assert.deepEqual(u.get().notes, { fr: ['a'], en: ['b'] });
  assert.equal(await u.install(), true);
  assert.deepEqual(up.calls, ['download', [true, true]]);
  assert.equal(before(), 1);
});
test('déjà à jour, sans Internet, ou téléchargement raté : ZID continue', async () => {
  assert.equal(await make(fake({ latest: true })).u.check(), 'latest');
  assert.equal(await make(fake({ net: true })).u.check(), 'net');
  const { u, before } = make(fake({ dl: true }));
  await u.check();
  assert.equal(await u.install(), false);
  assert.equal(u.get().status, 'error');
  assert.equal(before(), 0);
});
