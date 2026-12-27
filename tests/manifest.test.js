const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const extensionDir = path.join(__dirname, '..', 'extension');
const manifest = JSON.parse(fs.readFileSync(path.join(extensionDir, 'manifest.json'), 'utf8'));

test('manifest: MV3 i tylko uprawnienie storage', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['storage']);
  for (const key of ['host_permissions', 'optional_host_permissions', 'background', 'action', 'web_accessible_resources'])
    assert.equal(manifest[key], undefined, key);
  assert.equal(manifest.name, 'Makro dla Maczfit');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
});

test('manifest: jeden skrypt treści tylko dla maczfit.pl', () => {
  assert.equal(manifest.content_scripts.length, 1);
  const [script] = manifest.content_scripts;
  assert.deepEqual(script.matches, ['https://maczfit.pl/*']);
  assert.equal(script.world, undefined);
  assert.equal(script.css, undefined);
});

test('manifest: pliki skryptu istnieją i są w kolejności zależności', () => {
  const files = manifest.content_scripts[0].js;
  for (const file of files) assert.ok(fs.existsSync(path.join(extensionDir, file)), file);
  const index = (name) => files.indexOf(`src/${name}`);
  for (const dependency of ['core.js', 'api.js', 'page.js', 'styles.js', 'widget.js'])
    assert.ok(index(dependency) !== -1 && index(dependency) < index('controller.js'), dependency);
  assert.equal(files[files.length - 1], 'src/content.js');
  const onDisk = fs.readdirSync(path.join(extensionDir, 'src')).map((name) => `src/${name}`).sort();
  assert.deepEqual([...files].sort(), onDisk);
});

test('źródła rozszerzenia nie wysyłają niczego poza odczytem z maczfit.pl', () => {
  const sources = fs.readdirSync(path.join(extensionDir, 'src')).map((name) => fs.readFileSync(path.join(extensionDir, 'src', name), 'utf8')).join('\n');
  assert.doesNotMatch(sources, /method:\s*['"](POST|PUT|PATCH|DELETE)['"]/i);
  assert.doesNotMatch(sources, /XMLHttpRequest|sendBeacon|WebSocket|innerHTML|eval\(/);
  // Przestrzeń nazw SVG to identyfikator, nie adres, pod który cokolwiek jest wysyłane.
  const withoutSvgNamespace = sources.replaceAll('http://www.w3.org/2000/svg', '');
  const hosts = [...withoutSvgNamespace.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1]);
  assert.deepEqual([...new Set(hosts)], ['maczfit.pl']);
});

test('manifest: ikony 16, 48 i 128 px to pliki PNG o zgodnych wymiarach', () => {
  assert.deepEqual(Object.keys(manifest.icons || {}).sort(), ['128', '16', '48']);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const [size, file] of Object.entries(manifest.icons)) {
    const png = fs.readFileSync(path.join(extensionDir, file));
    assert.deepEqual(png.subarray(0, 8), signature, file);
    assert.equal(png.toString('ascii', 12, 16), 'IHDR', file);
    assert.equal(png.readUInt32BE(16), Number(size), `${file} szerokość`);
    assert.equal(png.readUInt32BE(20), Number(size), `${file} wysokość`);
  }
});
