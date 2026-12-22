'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { offlineConfig, routeLab, browserFault, stockCarousel, canRetryFonts } = require('./diagnostics.cjs');

const cast = 'chromecastPlayer/plugin';
const video = 'htmlVideoPlayer/plugin';
const config = { plugins: ['first', cast, video, 'last'], themes: ['dark'] };
test('lab Web config changes only Cast and rejects unexpected configuration', () => {
  assert.deepEqual(offlineConfig(config), { plugins: ['first', video, 'last'], themes: ['dark'] });
  assert.equal(config.plugins.length, 4);
  for (const plugins of [null, [], [video], [cast], [cast, video, cast], [cast, video, 3]])
    assert.throws(() => offlineConfig({ plugins }));
});

test('configuration is read only from the exact loopback origin, without redirects', async () => {
  for (const path of ['', '/jellyfin']) {
    const base = 'http://127.0.0.1:18096' + path;
    let requested = base + '/web/config.json';
    const issues = [], row = {};
    const route = {
      request: () => ({ url: () => requested, method: () => 'GET', resourceType: () => 'script' }),
      fetch: async opts => {
        assert.deepEqual(opts, { maxRedirects: 0 });
        return { status: () => 200, json: () => config };
      },
      fulfill: ({ json }) => assert.deepEqual(json, offlineConfig(config)),
      abort: reason => reason,
      continue: () => 'allowed',
    };
    await routeLab(route, base, issues, row);
    assert.deepEqual(row.excludedPlugins, [cast]);
    assert.deepEqual(issues, []);
    requested = base + '/web/other.json';
    assert.equal(await routeLab(route, base, issues, row), 'allowed');
    requested = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js';
    assert.equal(await routeLab(route, base, issues, row), 'blockedbyclient');
    requested = 'https://example.invalid' + path + '/web/config.json';
    assert.equal(await routeLab(route, base, issues, row), 'blockedbyclient');
    assert.deepEqual(issues, ['external-script-cast-sender', 'external-script']);
  }
});

test('stock geometry is exact, versioned and forbidden on candidate or reference runs', () => {
  const row = { engine: 'webkit', browser: '26.5', server: '12.4.0', web: '12.4.0',
    stock: true, variant: 'dark', name: 'desktop', layout: 'desktop', width: 1440, height: 900 };
  const observed = { width: 1440, scrollWidth: 1963, buttons: [] };
  assert.ok(stockCarousel(row, 'movie', observed).matches);
  for (const change of [{ scrollWidth: 1962 }, { scrollWidth: 1964 }, { buttons: [[-3, 100]] }])
    assert.ok(!stockCarousel(row, 'movie', { ...observed, ...change }).matches);
  assert.ok(!stockCarousel(row, 'movie', undefined).matches);
  for (const change of [{ stock: false }, { variant: 'rc2' }, { variant: 'theme' }, { web: '12.5.0' },
    { name: 'portrait' }, { browser: '26.6' }, { width: 1300 }])
    assert.equal(stockCarousel({ ...row, ...change }, 'movie', observed), undefined);
  assert.equal(stockCarousel(row, 'episode', observed), undefined);
});

test('only one clean WebKit font timeout can restart a browser context', () => {
  const row = { engine: 'webkit', issues: [], audits: [], regressions: ['login:unreviewed'] };
  const timeout = new Error('font readiness timed out');
  assert.ok(canRetryFonts(row, timeout));
  for (const change of [{ retry: {} }, { engine: 'chromium' }, { issues: ['exception'] },
    { audits: [{}] }, { regressions: ['login:0.00055'] }])
    assert.ok(!canRetryFonts({ ...row, ...change }, timeout));
  assert.ok(!canRetryFonts(row, new Error('font load failed')));
  assert.ok(!canRetryFonts(row, new Error('image decode timed out')));
});

test('browser errors receive fixed diagnostic labels without including any input data', () => {
  assert.equal(browserFault('AbortError at http://example.invalid/?key=secret'), 'interrupted');
  assert.equal(browserFault('HLS Error: mediaError https://example.invalid/'), 'hls');
  assert.equal(browserFault('arbitrary sensitive text'), 'unclassified');
});
