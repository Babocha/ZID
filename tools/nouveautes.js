// Avant l'installateur : écrit build/release-notes.md avec les nouveautés de la version de package.json.
const fs = require('fs');
const path = require('path');
const N = require('../src/core/nouveautes');
const { version } = require('../package.json');
const x = N.of(version);
if (!x) { console.error(`Écris d'abord les nouveautés de la version ${version} dans src/core/nouveautes.js`); process.exit(1); }
fs.writeFileSync(path.join(__dirname, '..', 'build', 'release-notes.md'), N.toText(x));
