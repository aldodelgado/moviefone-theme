'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  offlineConfig, routeLab, browserFault, stockCarousel, canRetryFonts, hlsTrial, hlsSegment, hlsResult,
} = require('./diagnostics.cjs');

test('HLS lab settings are limited to matched desktop playback and stay out of the matrix', () => {
  const member = 'a'.repeat(32);
  const profile = { web: '12.4.0', server: '12.4.0', mode: 'verify', name: 'desktop',
    engine: 'chromium', variant: 'dark' };
  for (const engine of ['chromium', 'firefox']) {
    for (const variant of ['dark', 'theme']) {
      const row = { ...profile, engine, variant };
      assert.deepEqual(hlsTrial(row, member, 'ts'), [{ name: member + '-preferFmp4HlsContainer', value: 'false' }]);
      assert.deepEqual(row.hls, { arm: 'ts', ts: 0, fmp4: 0 });
      assert.deepEqual(hlsTrial(row, member), []);
      assert.deepEqual(row.hls, { arm: 'default', ts: 0, fmp4: 0 });
    }
  }
  for (const change of [{ web: '12.5.0' }, { server: '12.5.0' }, { mode: 'smoke' },
    { name: 'legacy' }, { engine: 'webkit' }, { variant: 'rc2' }]) {
    const row = { ...profile, ...change };
    assert.deepEqual(hlsTrial(row, member), []);
    assert.equal(row.hls, undefined);
  }
  assert.throws(() => hlsTrial(profile, 'invalid'));
  assert.throws(() => hlsTrial(profile, member, 'off'));
});

test('only same-mount video HLS segment responses establish the observed transport', () => {
  for (const mount of ['', '/jellyfin']) {
    const base = 'http://127.0.0.1:18096' + mount;
    const path = '/Videos/abcd/hls1/main/3';
    assert.equal(hlsSegment(base, base + path + '.ts?api_key=secret'), 'ts');
    assert.equal(hlsSegment(base, base + path + '.mp4'), 'fmp4');
    assert.equal(hlsSegment(base, base + path + '.m4s'), 'fmp4');
    assert.equal(hlsSegment(base, base + '/videos/abcd/stream.mp4'), undefined);
    assert.equal(hlsSegment(base, base + '/other' + path + '.ts'), undefined);
    assert.equal(hlsSegment(base, 'https://example.invalid' + mount + path + '.ts'), undefined);
  }
  assert.equal(hlsResult({ arm: 'ts', ts: 0, fmp4: 0 }), 'hls-no-segments');
  assert.equal(hlsResult({ arm: 'ts', ts: 1, fmp4: 1 }), 'hls-unexpected-fmp4');
  assert.equal(hlsResult({ arm: 'default', ts: 0, fmp4: 2 }), undefined);
  assert.equal(hlsResult({ arm: 'ts', ts: 2, fmp4: 0 }), undefined);
});

test('HLS details only report known enums and retain nonfatal errors', () => {
  assert.equal(browserFault('HLS Error: Type: mediaError Details: bufferStalledError Fatal: false'),
    'hls-mediaError-bufferStalledError-nonfatal');
  assert.equal(browserFault('HLS Error: Type: private Details: secret Fatal: true?api_key=secret'),
    'hls-other-other-fatal');
  assert.equal(browserFault('NS_ERROR_DOM_MEDIA_DECODE_ERR: sensitive text'), 'media-decode');
  assert.equal(browserFault('SourceBuffer failed at http://example.invalid/'), 'media-source');
  assert.equal(browserFault('undefined'), 'empty-rejection');
});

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
  assert.equal(browserFault('ReferenceError: e is not defined in blob:private'), 'missing-symbol');
  assert.equal(browserFault('arbitrary sensitive text'), 'unclassified');
});
