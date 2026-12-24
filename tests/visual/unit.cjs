'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { PNG } = require('pngjs');
const { checkFixture } = require('./helpers.cjs');
const { capture, compare, ratio, waitForAssets, findings } = require('./review.cjs');
const { hasFixtureCaption, playbackWithGuide } = require('./flows.cjs');

test('caption check requires active fixture text on a showing track or visible Jellyfin overlay', () => {
  const text = 'Caption 3 — Test transmission';
  const read = (textTracks, overlays = []) => vm.runInNewContext('(' + hasFixtureCaption + ')(video)', {
    video: { textTracks },
    document: { querySelectorAll: selector => selector === '.videoSubtitlesInner' ? overlays : [] },
    getComputedStyle: el => el,
  });
  const track = { mode: 'showing', activeCues: [{ text }] };
  const overlay = { getClientRects: () => [{}], innerText: text, visibility: 'visible' };
  assert.equal(read([track]), true);
  assert.equal(read([], [overlay]), true);
  assert.equal(read([{ ...track, activeCues: [{ text: 'unrelated' }] }]), false);
  assert.equal(read([{ ...track, mode: 'hidden' }]), false);
  assert.equal(read([], [{ ...overlay, visibility: 'hidden' }]), false);
  assert.equal(read([], [{ ...overlay, getClientRects: () => [] }]), false);
});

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

test('off-screen detail controls fail even if the document width stays fixed', () => {
  const sample = { width: 390, scrollWidth: 390, buttons: [], pairs: [] };
  const fits = { kind: 'BUTTON', left: -1, right: 391 };
  const left = { kind: 'SELECT', left: -2, right: 200 };
  const right = { kind: 'H1', left: 20, right: 392 };
  assert.deepEqual(findings({ ...sample, details: [fits] }).failures, {});
  assert.deepEqual(findings({ ...sample, details: [fits, left, right] }).failures, {
    detailClipping: { width: 390, clipped: [left, right] },
  });
});

test('an unresolved image or font fails the view before the whole job times out', async () => {
  await waitForAssets({ evaluate: async () => undefined });
  await assert.rejects(waitForAssets({ evaluate: () => new Promise(() => {}) }, 10), /assets timed out/);
});

// Exercise the exact browser callback with an isolated document and controlled frames.
function assetPage(images, nextFrame = () => {}, fonts = [], layout = () => {}, labels = [], view = {}) {
  let frame = 0;
  if (!('ready' in fonts)) fonts.ready = Promise.resolve();
  if (!('status' in fonts)) fonts.status = 'loaded';
  const context = {
    document: { images, fonts, documentElement: { getBoundingClientRect: layout }, querySelectorAll: () => labels,
      ...view.document },
    performance: { now: () => frame * 500 },
    innerWidth: 720,
    innerHeight: 450,
    getComputedStyle: el => ({ visibility: 'visible', ...el.style }),
    requestAnimationFrame(callback) {
      assert.ok(++frame <= 30, 'asset scan exceeded the in-page deadline');
      nextFrame(frame);
      callback();
    },
  };
  return {
    context: () => ({ browser: () => ({ browserType: () => ({ name: () => view.engine }) }) }),
    evaluate: (fn, webkit) => vm.runInNewContext('(' + fn.toString() + ')(webkit)', { ...context, webkit }),
  };
}

test('layout drives both font cycles without forcing discarded or unused faces to load', async () => {
  let frames = 0;
  let finish;
  const load = () => assert.fail('explicit font request');
  const fonts = [{ status: 'unloaded', load }];
  await waitForAssets(assetPage([], undefined, fonts, () => {
    frames++;
    if (frames === 1 || frames === 3) {
      fonts.status = 'loading';
      fonts.ready = new Promise(done => { finish = done; });
      fonts.push({ status: 'loading', load });
    } else if (frames === 2 || frames === 4) {
      if (frames === 2) fonts.pop();
      else fonts.at(-1).status = 'loaded';
      fonts.status = 'loaded';
      finish();
    }
  }));
  assert.ok(frames >= 5);
});

test('visible login text must pass the browser font check for its own weight, family and glyphs', async () => {
  const label = {
    getClientRects: () => [{}], innerText: ' Sign In ',
    style: { fontStyle: 'normal', fontWeight: '700', fontSize: '16px', fontFamily: '"Noto Sans", "Noto Sans HK"' },
  };
  const labels = [label, { getClientRects: () => [] }];
  let checks = 0;
  const requests = [];
  const fonts = Object.assign([], { load: async (...args) => requests.push(args), check(font, text) {
    assert.equal(font, 'normal 700 16px "Noto Sans"');
    assert.equal(text, 'Sign In');
    return ++checks > 2;
  } });
  await waitForAssets(assetPage([], undefined, fonts, undefined, labels));
  assert.ok(checks >= 4);
  assert.deepEqual(requests, [['normal 700 16px "Noto Sans"', 'Sign In']]);
  fonts.check = () => false;
  fonts.load = async () => { throw new Error('font transfer failed'); };
  await assert.rejects(waitForAssets(assetPage([], undefined, fonts, undefined, labels)), /font load failed/);
  fonts.load = async () => [];
  await assert.rejects(waitForAssets(assetPage([], undefined, fonts, undefined, labels)), /font readiness timed out/);
});

test('a replacement font cycle cannot use a stale readiness promise', async () => {
  let finish;
  const fonts = Object.assign([], { ready: new Promise(done => { finish = done; }) });
  let frames = 0;
  await waitForAssets(assetPage([], frame => {
    frames = frame;
    if (frame === 3) fonts.ready = Promise.resolve();
  }, fonts));
  assert.ok(frames >= 4);
  finish();
});

function webkitFontSet(face, synchronize) {
  const fonts = Object.assign([face], { status: 'loading', ready: new Promise(() => {}) });
  const style = { remove: () => synchronize(fonts) };
  return assetPage([], undefined, fonts, undefined, [], { engine: 'webkit', document: {
    readyState: 'complete',
    createElement: tag => {
      assert.equal(tag, 'style');
      return style;
    },
    head: { appendChild: child => assert.equal(child, style) },
  } });
}

test('WebKit synchronizes a stale font set and waits for its replacement cycle', async () => {
  const fallback = { status: 'error', loaded: new Promise(() => {}) };
  let synchronizations = 0;
  await waitForAssets(webkitFontSet(fallback, fonts => {
    synchronizations++;
    fallback.status = 'unloaded';
    fonts.status = 'loaded';
    fonts.ready = Promise.resolve();
  }));
  assert.equal(synchronizations, 1);
});

test('WebKit still blocks a genuinely pending or failed font', async () => {
  const loading = webkitFontSet({ status: 'loading' }, () => assert.fail('a live load was reset'));
  await assert.rejects(waitForAssets(loading), /font readiness timed out/);
  const failed = webkitFontSet({
    status: 'error',
    get loaded() { return Promise.reject(new Error('font transfer failed')); },
  }, () => assert.fail('a genuine failure was reset'));
  await assert.rejects(waitForAssets(failed), /font load failed/);
  let synchronizations = 0;
  const stalled = webkitFontSet({ status: 'unloaded' }, () => synchronizations++);
  await assert.rejects(waitForAssets(stalled), /font readiness timed out/);
  assert.equal(synchronizations, 1);
});

test('a failed, stalled, or still-loading font always blocks capture', async () => {
  const face = { status: 'loading' };
  await assert.rejects(waitForAssets(assetPage([], frame => {
    if (frame === 2) face.status = 'error';
  }, [face])), /font load failed/);
  const rejected = Object.assign([], { ready: Promise.reject(new Error('font download')) });
  await assert.rejects(waitForAssets(assetPage([], undefined, rejected)), /font load failed/);
  for (const fonts of [
    Object.assign([], { status: 'loading' }),
    Object.assign([], { ready: new Promise(() => {}) }),
    [{ status: 'loading', load: () => new Promise(() => {}) }],
  ]) {
    await assert.rejects(waitForAssets(assetPage([], undefined, fonts)), /font readiness timed out/);
  }
});

function poster(left = 0) {
  return {
    currentSrc: 'poster.jpg',
    complete: true,
    naturalWidth: 100,
    getBoundingClientRect: () => ({ left, right: left + 100, top: 0, bottom: 150, width: 100, height: 150 }),
    decode: async () => {},
  };
}

test('waits for partially visible posters and skips deferred images beyond both shelf edges', async () => {
  let decodes = 0;
  const visible = { ...poster(719), complete: false, decode: async () => { decodes++; } };
  const offscreen = left => ({ ...poster(left), decode: () => assert.fail('offscreen decode') });
  await waitForAssets(assetPage([offscreen(-100), visible, offscreen(720)], frame => {
    if (frame === 4) visible.complete = true;
  }));
  assert.equal(decodes, 1);
});

test('resolves a recycled poster even when its old decode never settles', async () => {
  const sources = [];
  const img = poster();
  img.decode = async () => {
    sources.push(img.currentSrc);
    if (img.currentSrc === 'poster.jpg') await new Promise(() => {});
  };
  await waitForAssets(assetPage([img], frame => {
    if (frame === 2) img.currentSrc = 'replacement.jpg';
  }));
  assert.deepEqual(sources, ['poster.jpg', 'replacement.jpg']);
});

test('a stalled decode needs a fresh successful decode of the same source', async () => {
  let attempts = 0;
  const img = poster();
  img.decode = async () => {
    if (++attempts === 1) await new Promise(() => {});
  };
  await waitForAssets(assetPage([img]));
  assert.equal(attempts, 2);
});

test('visible broken images, decode failures and failed fonts block capture', async () => {
  await assert.rejects(waitForAssets(assetPage([{ ...poster(), naturalWidth: 0 }])), /visible image failed/);
  const corrupt = { ...poster(), decode: async () => { throw new Error('decode'); } };
  await assert.rejects(waitForAssets(assetPage([corrupt])), /visible image failed/);
  await assert.rejects(waitForAssets(assetPage([], undefined, [{ status: 'error' }])), /font load failed/);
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

test('notification capture checks the same toast on both sides of the retained frame', async t => {
  const destination = fs.mkdtempSync(path.join(os.tmpdir(), 'moviefone-notification-'));
  t.after(() => fs.rmSync(destination, { recursive: true, force: true }));
  const png = PNG.sync.write(new PNG({ width: 1, height: 1 }));
  const present = { connected: true, visible: true, ratio: 1 };

  function pageFor(states, steps) {
    const toast = {
      async evaluate(check) {
        steps.push('check');
        const state = states.shift();
        return vm.runInNewContext('(' + check.toString() + ')(el)', {
          el: { isConnected: state.connected, matches: () => state.visible },
          getComputedStyle: () => ({ visibility: 'visible', opacity: '1' }),
          IntersectionObserver: class {
            constructor(callback) { this.callback = callback; }
            observe() {
              this.callback([{
                isIntersecting: true, intersectionRatio: state.ratio,
                boundingClientRect: { width: 20, height: 10 },
              }]);
            }
            disconnect() {}
          },
        });
      },
      async dispose() { steps.push('dispose'); },
    };
    const locator = {
      first: () => locator,
      filter: () => locator,
      elementHandles: async () => [toast],
    };
    return {
      locator: () => locator,
      evaluate: async () => false,
      waitForTimeout: async () => {},
      async screenshot() { steps.push('frame'); return png; },
    };
  }

  const steps = [];
  const output = path.join(destination, 'visible');
  const result = await capture(pageFor([present, present], steps), output, destination, 'notification', true);
  assert.equal(result, 'notification:unreviewed');
  assert.deepEqual(steps, ['check', 'frame', 'frame', 'check', 'dispose']);
  assert.deepEqual(fs.readFileSync(path.join(output, 'notification.png')), png);

  for (const [name, states, expected] of [
    ['clipped', [{ ...present, ratio: 0.99 }], ['check', 'dispose']],
    ['faded', [present, { ...present, visible: false }], ['check', 'frame', 'frame', 'check', 'dispose']],
    ['detached', [present, { ...present, connected: false }], ['check', 'frame', 'frame', 'check', 'dispose']],
  ]) {
    const observed = [];
    const rejected = path.join(destination, name);
    await assert.rejects(capture(pageFor(states, observed), rejected, destination, 'notification', true),
      /notification not fully visible during capture/);
    assert.deepEqual(observed, expected);
    assert.equal(fs.existsSync(rejected), false);
  }
});

test('a playback failure keeps its phase while the guide still runs', async () => {
  let phase;
  let stoppedAt;
  const resumeError = new Error('resume event timeout');
  await assert.rejects(playbackWithGuide(async () => {
    phase = 'playback-resume';
    throw resumeError;
  }, async () => {
    phase = 'guide';
  }, () => {
    stoppedAt = phase;
  }), error => error === resumeError);
  assert.equal(phase, 'guide');
  assert.equal(stoppedAt, 'playback-resume');
});
