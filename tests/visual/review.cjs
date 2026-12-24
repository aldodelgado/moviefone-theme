'use strict';
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch').default;
const fs = require('node:fs');
const path = require('node:path');
const { signInToast } = require('./helpers.cjs');

function compare(before, actual) {
  const a = PNG.sync.read(before);
  const b = PNG.sync.read(actual);
  if (a.width !== b.width || a.height !== b.height) return { ratio: 1, reason: 'size' };
  const diff = new PNG({ width: a.width, height: a.height });
  const count = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.08 });
  return { ratio: count / (a.width * a.height), diff: count && PNG.sync.write(diff) };
}

async function waitForAssets(page, timeout = 15000) {
  const webkit = page.context?.().browser()?.browserType().name() === 'webkit';
  const ready = page.evaluate(async webkit => {
    // Jellyfin recycles lazy images as shelves move. A detached image can leave
    // decode() pending in WebKit, so re-evaluate the visible set on each frame.
    const decoding = new WeakMap();
    let fontCycle;
    const requested = new Set();
    let failedRequest = false;
    let synchronizedStyles = false;
    function loginTextReady(fonts) {
      // Jellyfin splits Noto Sans into weight and Unicode subsets. Check the
      // text actually painted, without requesting every face in its fallback list.
      for (const el of document.querySelectorAll('#loginPage .inputLabel, #loginPage button')) {
        if (!el.getClientRects().length) continue;
        const style = getComputedStyle(el);
        const text = el.innerText.trim();
        if (!text || style.visibility !== 'visible') continue;
        const family = style.fontFamily.split(',')[0];
        const descriptor = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${family}`;
        if (!fonts.check(descriptor, text)) {
          // A check alone never initiates a missing subset load. Ask for
          // only this rendered label, once, after natural loading settles.
          const key = JSON.stringify([descriptor, text]);
          if (!requested.has(key)) {
            requested.add(key);
            fonts.load(descriptor, text).catch(() => { failedRequest = true; });
          }
          return false;
        }
      }
      return true;
    }
    const deadline = performance.now() + 14000;
    let waitingFor = 'assets timed out';
    let stable = false;
    for (;;) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      // Force layout before sampling fonts. Lazy WebKit font faces may not have
      // started loading when the login form or a recycled card first appears.
      document.documentElement.getBoundingClientRect();
      const fonts = document.fonts;
      const ready = fonts.ready;
      if (!fontCycle || fontCycle.promise !== ready) {
        const cycle = { promise: ready, settled: false };
        fontCycle = cycle;
        stable = false;
        ready.then(() => { cycle.settled = true; }, () => { cycle.failed = true; });
        // Already-resolved promises can settle without discarding this frame.
        await Promise.resolve();
      }
      if (failedRequest || fontCycle.failed) return 'font load failed';
      if (performance.now() >= deadline) return waitingFor;
      // A stylesheet swap can discard a loading face. Calling load() on
      // its WebKit wrapper races cancellation and changes the page's requests.
      // Wait for the current set, then check every face still registered.
      const loading = fonts.status === 'loading';
      if (!fontCycle.settled || loading) {
        const liveFaces = webkit && !synchronizedStyles && loading && document.readyState === 'complete'
          ? [...fonts] : [];
        if (liveFaces.length && !liveFaces.some(face => face.status === 'loading')) {
          // WebKit reports both a swap timeout and a failed transfer as "error".
          // Only the latter has already rejected the face's loaded promise.
          let rejectedFace = false;
          for (const face of liveFaces) {
            if (face.status === 'error') face.loaded.catch(() => { rejectedFace = true; });
          }
          await Promise.resolve();
          if (rejectedFace) return 'font load failed';
          // WebKit can retain a pending set after all live faces stop loading.
          // Invalidate styles once, as Playwright's WebKit screenshot setup does.
          const style = document.createElement('style');
          style.textContent = 'body {}';
          document.head.appendChild(style);
          document.documentElement.getBoundingClientRect();
          style.remove();
          synchronizedStyles = true;
        }
        waitingFor = 'font readiness timed out';
        stable = false;
        continue;
      }
      let pendingFont = false;
      for (const face of fonts) {
        if (face.status === 'error') return 'font load failed';
        if (face.status === 'loading') pendingFont = true;
      }
      if (pendingFont || !loginTextReady(fonts)) {
        waitingFor = 'font readiness timed out';
        stable = false;
        continue;
      }
      let pending = false;
      for (const img of document.images) {
        if (!img.currentSrc && !img.getAttribute('src') && !img.getAttribute('srcset')) continue;
        const b = img.getBoundingClientRect();
        if (!b.width || !b.height || b.right <= 0 || b.left >= innerWidth ||
            b.top >= innerHeight || b.bottom <= 0 || getComputedStyle(img).visibility !== 'visible')
          continue;
        if (!img.complete) {
          waitingFor = 'image load timed out';
          pending = true;
          continue;
        }
        if (!img.naturalWidth) return 'visible image failed';
        let entry = decoding.get(img);
        if (!entry || entry.src !== img.currentSrc) {
          entry = { src: img.currentSrc, status: 'pending', attempts: 0 };
          decoding.set(img, entry);
        }
        // WebKit can leave a decode pending across a source swap, even when
        // currentSrc ends up the same. Require a successful decode on the live
        // element, under the same deadline. Never retry a rejected image.
        if (entry.status === 'pending' && (!entry.attempts ||
            (entry.attempts === 1 && performance.now() - entry.started >= 2000))) {
          entry.started = performance.now();
          entry.attempts++;
          img.decode().then(
            () => { if (entry.status !== 'failed') entry.status = 'ready'; },
            () => { entry.status = 'failed'; },
          );
        }
        if (entry.status === 'failed') return 'visible image failed';
        if (entry.status !== 'ready') {
          waitingFor = 'image decode timed out';
          pending = true;
        }
      }
      if (!pending && stable && fonts.ready === ready && fonts.status === 'loaded') return;
      stable = !pending;
    }
  }, webkit);
  let timer;
  try {
    const failure = await Promise.race([
      ready,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('assets timed out')), timeout);
      }),
    ]);
    if (failure) throw new Error(failure);
  } finally {
    clearTimeout(timer);
  }
}

async function requireNotificationInFrame(toast) {
  const visible = await toast?.evaluate(el => new Promise(resolve => {
    const observer = new IntersectionObserver(([entry]) => {
      observer.disconnect();
      const style = getComputedStyle(el);
      resolve(el.isConnected && el.matches('.toastVisible:not(.toastHide)') &&
        style.visibility === 'visible' && Number(style.opacity) > 0 &&
        entry.boundingClientRect.width > 0 && entry.boundingClientRect.height > 0 &&
        entry.isIntersecting && entry.intersectionRatio === 1);
    }, { threshold: 1 });
    observer.observe(el);
  }));
  if (!visible) throw new Error('notification not fully visible during capture');
}

async function capture(page, output, baseline, name, verify, masks = []) {
  // Reflow puts the last clicked point over different cards as layouts shift.
  // Leave remote focus, touch input and player control visibility untouched.
  if (name !== 'player' && await page.evaluate(() =>
    !navigator.maxTouchPoints && !document.documentElement.classList.contains('layout-tv'))) {
    await page.mouse.move(1, 1);
  }
  await waitForAssets(page);
  const options = {
    animations: 'disabled',
    caret: 'hide',
    scale: 'css',
    // Only during capture, redact the random lab name and changing clock text.
    // Keep the space reserved for both so the layout audit remains meaningful.
    style:
      'header a[href="#/"]:has(img[aria-hidden]) { font-family: monospace; color: transparent !important; text-shadow: none !important }' +
      '.endsAt, .currentTimeText, #videoOsdPage .endsAtText { visibility: hidden !important }',
    mask: masks.map((selector) => page.locator(selector)),
    maskColor: '#29263a',
    timeout: 10000,
  };
  const notification = name === 'notification';
  const [toast] = notification ? await signInToast(page).elementHandles() : [];
  let last;
  try {
    if (notification) await requireNotificationInFrame(toast);
    // Wait for two matching frames without modifying the application stylesheet.
    last = await page.screenshot(options);
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(150);
      const next = await page.screenshot(options);
      if (next.equals(last)) break;
      last = next;
      if (i === 11) throw new Error('unstable frame');
    }
    // Compare or audit only after confirming the same toast survived capture.
    if (notification) await requireNotificationInFrame(toast);
  } finally {
    await toast?.dispose();
  }
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, name + '.png'), last);
  if (!verify) return;
  const expected = path.join(baseline, name + '.png');
  if (!fs.existsSync(expected)) return name + ':unreviewed';
  const change = compare(fs.readFileSync(expected), last);
  if (change.ratio > 0.0005) {
    if (change.diff) fs.writeFileSync(path.join(output, name + '-diff.png'), change.diff);
    return name + ':' + (change.reason || change.ratio.toFixed(6));
  }
}

function ratio(a, b) {
  function luminance(parts) {
    const [r, g, b] = parts
      .map((value) => value / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  }
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function findings({ width, scrollWidth, buttons, pairs, details = [] }) {
  const failures = {};
  if (scrollWidth > width + 1 || buttons.length) {
    failures.clipping = { width, scrollWidth, buttons };
  }
  // overflow-x:clip can hide controls without increasing document width.
  const clipped = details.filter(({ left, right }) => left < -1 || right > width + 1);
  if (clipped.length) failures.detailClipping = { width, clipped };
  const low = pairs.filter(({ fg, bg, aa }) => ratio(fg, bg) < aa);
  if (low.length) failures.contrast = low.slice(0, 3);
  return { count: pairs.length, failures };
}

async function audit(page) {
  // Measure the real DOM after screenshot-only masking and styles have been removed.
  const result = await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const width = document.documentElement.clientWidth;
    const pairs = [];
    const buttons = [];
    const details = [];
    const scrollWidth = document.documentElement.scrollWidth;
    for (const el of document.querySelectorAll(
      '#itemDetailPage:not(.hide) :is(.mainDetailButtons .btnPlay, .detailTrackSelect, ' +
      '.detailSectionContent .overview, .itemMiscInfo-primary, .nameContainer .itemName)',
    )) {
      const { width: w, height, left, right } = el.getBoundingClientRect();
      if (!w || !height || getComputedStyle(el).visibility !== 'visible') continue;
      details.push({ kind: el.tagName, left: Math.floor(left), right: Math.ceil(right) });
    }
    const color = (s) => /^rgb\(\d+, \d+, \d+\)$/.test(s) && s.match(/\d+/g).map(Number);
    for (const el of document.querySelectorAll(
      'label, button, h1, h2, .cardText, .inputLabel, .listItemBodyText, .sectionTitle, .MuiTypography-root, ' +
      '#itemDetailPage :is(.mediaInfoItem, .itemName bdi, .overview p)',
    )) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.right < 0 || r.left >= width || r.top >= innerHeight || r.bottom <= 0)
        continue;
      const s = getComputedStyle(el);
      if (s.visibility !== 'visible' || !el.textContent.trim() || el.disabled) continue;
      if (el.matches('#loginPage button:enabled') && (r.left < -1 || r.right > width + 1)) {
        buttons.push([Math.floor(r.left), Math.ceil(r.right)]);
      }
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const fg = color(s.color);
      const size = parseFloat(s.fontSize);
      const aa = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
      for (let n = el; n && fg; n = n.parentElement) {
        const layer = getComputedStyle(n);
        if (layer.opacity !== '1' || layer.backgroundImage !== 'none') break;
        if (layer.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
        const bg = color(layer.backgroundColor);
        if (bg) pairs.push({ fg, bg, aa });
        break;
      }
    }
    return { width, scrollWidth, buttons, pairs, details };
  });
  return findings(result);
}

module.exports = { capture, audit, compare, ratio, waitForAssets, findings };
