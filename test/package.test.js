// Packs the npm package the way `npm publish` would, unpacks it somewhere else, and uses it.
// Catches a runtime file missing from "files" in package.json: the repo's own tests import the
// files straight from the working tree, so they pass even when the published package is broken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });

test('the packed npm package imports and answers offline', { timeout: 120000 }, (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'citycore-pack-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  run(npm, ['pack', '--silent', '--pack-destination', tmp], ROOT);
  const tgz = readdirSync(tmp).find((f) => f.endsWith('.tgz'));
  assert.ok(tgz, 'npm pack wrote no .tgz');
  run('tar', ['-xzf', tgz], tmp);
  const pkg = join(tmp, 'package');
  const env = { ...process.env, CITYCORE_CACHE_DIR: 'off' };

  // The library: import it by its package entry point and make calls that need no network.
  const script = `
    const c = await import(${JSON.stringify(join(pkg, 'lib', 'index.js'))});
    const ds = c.listDatasets();
    if (!Array.isArray(ds) || !ds.length) throw new Error('listDatasets() returned nothing');
    if (!c.listPlaceKinds().length) throw new Error('listPlaceKinds() returned nothing');
    const p = c.normalizePoint({ lat: 50.8798, lon: 4.7005 });
    if (!(p.lat > 50 && p.lon > 4)) throw new Error('normalizePoint() returned ' + JSON.stringify(p));
    await import(${JSON.stringify(join(pkg, 'lib', 'coords.js'))});
    console.log('ok');`;
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: tmp, env, encoding: 'utf8' });
  assert.match(out, /ok/);

  // The CLI: the "bin" entry, offline commands only.
  const cli = join(pkg, 'cli', 'citycore.js');
  const datasets = JSON.parse(execFileSync(process.execPath, [cli, 'datasets', '--compact'], { cwd: tmp, env, encoding: 'utf8' }));
  assert.ok(datasets.length > 0, 'citycore datasets printed nothing');
  const conv = execFileSync(process.execPath, [cli, 'convert', '--lat', '50.8798', '--lon', '4.7005'], { cwd: tmp, env, encoding: 'utf8' });
  assert.ok(conv.trim().length > 0, 'citycore convert printed nothing');
});
