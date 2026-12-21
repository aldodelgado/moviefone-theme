'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PNG } = require('pngjs');
const { checkFixture } = require('./helpers.cjs');
const { compare, ratio, waitForAssets, findings } = require('./review.cjs');

test('audit keeps the one-pixel tolerance and reports clipping alongside low contrast', () => {
  const sample = { width: 720, scrollWidth: 721, buttons: [], pairs: [] };
  assert.deepEqual(findings(sample), { count: 0, failures: {} });
  assert.equal(findings({ ...sample, scrollWidth: 722 }).failures.clipping.scrollWidth, 722);
  const buttons = [[-2, 200]];
  const pairs = [{ fg: [255, 255, 255], bg: [192, 192, 192], aa: 4.5 }];
  const result = findings({ ...sample, buttons, pairs });
  assert.equal(result.count, 1);
  assert.deepEqual(result.failures.clipping.buttons, buttons);
  assert.deepEqual(result.failures.contrast, pairs);
});

test('an unresolved image or font fails the view before the whole job times out', async () => {
  await waitForAssets({ evaluate: async () => undefined });
  await assert.rejects(waitForAssets({ evaluate: () => new Promise(() => {}) }, 10), /assets timed out/);
});

test('guard refuses remote, redirected and malformed fixture roots', () => {
  const admin = { username: 'Clerk', password: 'example', token: 'example' };
  const user = { ...admin, username: 'Member' };
  const trial = (baseURL) => checkFixture({ admin, user, baseURL });
  const loopback = 'http://127.0.0.1:18096';
  trial(loopback);
  trial(loopback + '/jellyfin');
  for (const url of [
    loopback + '/../',
    loopback + '@example.com',
    'https://example.com',
    loopback + '?redirect=1',
  ]) {
    assert.throws(() => trial(url));
  }
});

test('opaque color contrast reference values', () => {
  assert.equal(ratio([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(ratio([0, 0, 0], [0, 0, 0]), 1);
  assert.ok(ratio([255, 46, 151], [9, 9, 18]) >= 4.5);
  assert.ok(ratio([255, 46, 151], [245, 243, 255]) < 4.5);
});

test('real PNG mismatch, size changes and stable image', () => {
  const frame = (width, value) => {
    const png = new PNG({ width, height: 8 });
    png.data.fill(value);
    for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
    return PNG.sync.write(png);
  };
  const a = frame(8, 0);
  assert.equal(compare(a, a).ratio, 0);
  assert.equal(compare(a, frame(7, 0)).reason, 'size');
  const changed = compare(a, frame(8, 255));
  assert.equal(changed.ratio, 1);
  assert.ok(PNG.sync.read(changed.diff));
});
