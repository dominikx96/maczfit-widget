#!/usr/bin/env node
// Skleja źródła rozszerzenia w jeden skrypt do ręcznego wstrzyknięcia na żywą stronę (tylko do testów).
// Użycie: node scripts/build-inject.js > /tmp/maczfit-makro-inject.js
const fs = require('node:fs');
const path = require('node:path');

const extensionDir = path.join(__dirname, '..', 'extension');
const manifest = JSON.parse(fs.readFileSync(path.join(extensionDir, 'manifest.json'), 'utf8'));

// Poza rozszerzeniem nie ma chrome.storage, więc w testach zastępuje je localStorage.
const storageShim = `
if (!globalThis.chrome || !globalThis.chrome.storage) {
  const KEY = '__maczfitMakroTestStorage';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  globalThis.chrome = Object.assign(globalThis.chrome || {}, { storage: { local: {
    get: async (key) => { const all = read(); return key in all ? { [key]: all[key] } : {}; },
    set: async (items) => { localStorage.setItem(KEY, JSON.stringify(Object.assign(read(), items))); },
  } } });
}
`;

const sources = manifest.content_scripts[0].js.map((file) => fs.readFileSync(path.join(extensionDir, file), 'utf8'));
process.stdout.write([storageShim, ...sources, "'maczfit-makro wstrzyknięty';"].join('\n;\n'));
