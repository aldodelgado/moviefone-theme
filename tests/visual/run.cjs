'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pw = require('playwright');
const { connect, root, pinnedRc2 } = require('../lifecycle/lab.cjs');
const { checkFixture } = require('./helpers.cjs');
const { browse } = require('./flows.cjs');
const { capture, audit } = require('./review.cjs');
const {
  routeLab, stockCarousel, browserFault, canRetryFonts, hlsTrial, hlsSegment, hlsResult,
} = require('./diagnostics.cjs');

const targets = [
  ['portrait', 'mobile', 390, 844, true],
  ['landscape', 'mobile', 844, 390, true],
  ['tablet', 'mobile', 820, 1180, true],
  ['tv', 'tv', 1920, 1080],
  ['legacy', 'desktop-legacy', 1440, 900],
  ['legacy-mobile', 'mobile-legacy', 390, 844, true],
  ['reflow', 'desktop', 720, 450],
  ['desktop', 'desktop', 1440, 900],
].map(([name, layout, width, height, touch = false]) => ({ name, layout, width, height, touch }));
const mode = process.argv[2];
const smoke = mode === 'smoke';
const matrix = [];
let baselines;
const output = path.join(root, 'test-results/visual');
const errors = [];
let phase = 'setup';
let timer;
function progress(next) {
  phase = next;
  if (process.env.GITHUB_ACTIONS !== 'true') return;
  clearTimeout(timer);
  const row = matrix.at(-1);
  const label = row ? [row.engine, row.name, row.variant, phase].join('/') : phase;
  console.log('Visual check', label);
  // A stalled browser must fail early enough for the workflow to upload partial evidence.
  timer = setTimeout(() => {
    if (row?.status === 'running') {
      row.stoppedAt ??= phase;
      row.status = 'failed';
      row.reason = 'no progress';
      saveMatrix();
    }
    console.error('Visual check stalled for two minutes at ' + label);
    // GitHub Actions always disposes this isolated container after a failed step.
    process.exit(1);
  }, 120000);
  timer.unref();
}

function saveMatrix() {
  fs.writeFileSync(path.join(output, 'matrix.json'), JSON.stringify(matrix, null, 2) + '\n');
}

function watch(page, diag, baseURL, hls) {
  function issue(label) {
    diag.issues.push(label);
  }
  // Correlate a possible HLS worker fallback without logging a worker
  // URL, stream ID, credentials, query string or arbitrary error text.
  let firstSegment;
  const spanish = () => phase === 'playback-audio-spanish';
  if (hls) {
    hls.workers = hls.earlyWorkerExits = hls.firstSegmentRepeats = 0;
    page.on('worker', worker => {
      if (!spanish()) return;
      hls.workers++;
      worker.once('close', () => {
        if (spanish()) hls.earlyWorkerExits++;
      });
    });
  }
  page.on('pageerror', (error) => {
    // Retain a useful failure class without recording exception messages or URLs.
    const type = ['TypeError', 'ReferenceError', 'SyntaxError', 'RangeError',
      'AbortError', 'NotAllowedError', 'NotSupportedError', 'InvalidStateError', 'NotFoundError',
      'NetworkError', 'SecurityError', 'QuotaExceededError', 'EncodingError', 'DOMException',
      'Error'].includes(error.name) ? error.name : 'other';
    issue('exception-' + type + '-' + phase + '-' + browserFault(error.message));
  });
  page.on('console', (event) => {
    if (event.type() !== 'error') return;
    if (diag.badLogin && /401|403/.test(event.text())) return;
    issue('console-error-' + phase + '-' + browserFault(event.text()));
  });
  page.on('response', (r) => {
    if (hls && r.ok()) {
      const format = hlsSegment(baseURL, r.url());
      if (format) {
        hls[format]++;
        const segment = new URL(r.url()).pathname.split('/').at(-1);
        if (spanish() && /^\d+\./.test(segment)) {
          if (segment === firstSegment) hls.firstSegmentRepeats++;
          firstSegment ??= segment;
        }
      }
    }
    if (r.status() < 400 || (diag.badLogin && [401, 403].includes(r.status()))) return;
    issue('http-' + r.status() + '-' + r.request().resourceType());
  });
}

async function run(browser, f, info, stock, current, diag, row) {
  const origin = new URL(f.baseURL).origin;
  const settings = hlsTrial(row, f.user.id, process.env.MF_HLS);
  const context = await browser.newContext({
    viewport: { width: info.width, height: info.height },
    hasTouch: info.touch,
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'dark',
    deviceScaleFactor: 1,
    reducedMotion: info.name === 'reflow' || info.name === 'tv' ? 'reduce' : 'no-preference',
    serviceWorkers: 'block',
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: 'layout', value: info.layout }, ...settings] }],
    },
  });
  try {
    diag.issues = [];
    diag.badLogin = false;
    await context.route('**/*', route => routeLab(route, f.baseURL, diag.issues, row));
    const page = await context.newPage();
    watch(page, diag, f.baseURL, row.hls);
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(30000);
    const env = path.join(
      browser.browserType().name() + '-' + browser.version(),
      info.name,
      row.variant,
    );
    const shot = async (name, masks = []) => {
      progress(name);
      const failed = await capture(
        page,
        path.join(output, env),
        baselines && path.join(baselines, env),
        name,
        mode === 'verify' && row.variant !== 'rc2',
        ['.headerClock', '.currentTime', '.clock', ...masks],
      );
      row.views.push(name);
      if (failed) row.regressions.push(failed);
      const { count, failures } = await audit(page);
      row.solidPairs += count;
      const control = stockCarousel(row, name, failures.clipping);
      if (control) {
        row.stockGeometry.push({ name, actual: failures.clipping || null, ...control });
        if (!control.matches) diag.issues.push(name + '-stock-geometry-changed');
      }
      // Preserve every failure, but let subsequent views produce evidence too.
      for (const [kind, detail] of Object.entries(failures)) {
        if (kind === 'clipping' && control?.matches) continue;
        diag.issues.push(name + '-' + kind);
        row.audits.push({ name, kind, detail });
        console.error('Visual audit', name, kind, JSON.stringify(detail));
      }
    };
    await browse({
      page,
      f,
      info,
      shot,
      version: stock ? '' : current,
      reference: row.variant === 'rc2',
      smoke,
      stock,
      setStep: progress,
      diagnostics: diag,
      recordPlaybackFailure: () => { row.stoppedAt = phase; },
    });
    if (baselines && row.variant !== 'rc2') {
      const reviewed = path.join(baselines, env);
      for (const expected of fs.existsSync(reviewed) ? fs.readdirSync(reviewed) : []) {
        if (!row.views.includes(path.basename(expected, '.png')))
          row.regressions.push(expected + ':not-captured');
      }
    }
    if (!row.excludedPlugins) diag.issues.push('missing-lab-config');
    if (row.hls) {
      const failure = hlsResult(row.hls);
      if (failure) diag.issues.push(failure);
    }
    row.issues = [...new Set(diag.issues)];
    if (row.issues.length) throw new Error('browser-errors');
    if (row.regressions.length) throw new Error('visual-regression');
    row.status = mode === 'capture' || row.variant === 'rc2' ? 'awaiting review' : 'passed';
  } finally {
    row.issues = [...new Set(diag.issues)];
    await context.close();
  }
}

async function main() {
  assert.ok(['verify', 'smoke', 'capture'].includes(mode));
  if (mode === 'capture' && process.env.CI) throw new Error('local review only');
  const f = checkFixture(
    JSON.parse(fs.readFileSync(path.join(root, 'tests/fixture/.state/fixture.json'), 'utf8')),
  );
  const version = fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
  const css = fs.readFileSync(process.env.MF_CSS || path.join(root, 'dist/moviefone.css'), 'utf8');
  assert.equal(css.match(/--mf-version:\s*["']?([\d.\w-]+)/)?.[1], version);
  progress('fixture-identity');
  const lab = await connect(f);
  async function resetResume() {
    // Re-seed the same disposable title before each isolated profile.
    assert.match(f.ids.movie, /^[0-9a-f-]{32,36}$/i);
    const response = await fetch(
      f.baseURL + '/UserItems/' + f.ids.movie + '/UserData?userId=' + f.user.id,
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization:
            'MediaBrowser Client="Moviefone", Device="Lab", DeviceId="visual-resume", Version="1", Token="' +
            f.admin.token +
            '"',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          Played: false,
          PlayCount: 1,
          LastPlayedDate: '2020-03-04T03:00:00Z',
          PlaybackPositionTicks: 180000000,
          PlayedPercentage: 30,
        }),
      },
    );
    assert.ok(response.ok);
    const saved = await response.json();
    assert.ok(saved.Played === false && saved.PlaybackPositionTicks === 180000000,
      'resume position did not round trip');
  }
  fs.mkdirSync(output, { recursive: true });
  if (mode === 'verify') {
    const directory = require('node:child_process').execFileSync('python3',
      [path.join(__dirname, 'baselines.py')], { cwd: root, encoding: 'utf8' }).trim();
    baselines = path.resolve(root, directory);
    assert.equal(path.dirname(baselines), path.join(root, 'test-results'));
    assert.notEqual(baselines, output);
    process.on('exit', () => fs.rmSync(baselines, { recursive: true, force: true }));
  }
  if (process.env.GITHUB_ACTIONS === 'true') {
    const fonts = require('node:child_process').execFileSync('dpkg-query',
      ['-W', '-f=${binary:Package} ${Version}\n', 'fonts-*'], { encoding: 'utf8' });
    console.log('Capture fonts', fonts.split('\n').filter(line => /^fonts-\S+ \S+$/.test(line)).join(', '));
  }
  const targetsToRun = smoke ? targets.slice(-1) : targets;
  for (const engine of smoke ? ['chromium'] : ['chromium', 'firefox', 'webkit']) {
    progress('launch-' + engine);
    let browser;
    try {
      browser = await pw[engine].launch();
      for (const target of targetsToRun) {
        const diag = {};
        const variants = smoke ? ['theme'] : ['dark', 'theme'];
        // Only development has a full checkout in Actions. Supplemental views
        // use the same media and browser as the candidate, never as baselines.
        if (!smoke && version === '1.0.0-rc.3' && engine === 'chromium' &&
            (!process.env.CI || process.env.GITHUB_REF === 'refs/heads/development')) {
          variants.unshift('rc2');
        }
        for (const variant of variants) {
          const stock = variant === 'dark';
          const row = {
            version: variant === 'rc2' ? '1.0.0-rc.2' : version,
            variant,
            date: new Date().toISOString().slice(0, 10),
            server: f.serverVersion,
            web: f.webVersion,
            mode,
            engine,
            browser: browser.version(),
            ...target,
            emulated: true,
            stock,
            status: 'running',
            views: [],
            audits: [],
            stockGeometry: [],
            regressions: [],
            solidPairs: 0,
          };
          matrix.push(row);
          progress('install');
          saveMatrix();
          try {
            // Desktop playback on stock Dark can update the viewer's history.
            await resetResume();
            if (stock) await lab.restore();
            if (!stock && !version.startsWith('0.1.')) {
              const pkg = require('../lifecycle/lab.cjs').bundle(
                path.dirname(process.env.MF_CSS || path.join(root, 'artifacts/moviefone.css')),
              );
              assert.equal(css, pkg.css);
              await lab.installArt(pkg);
            }
            const greeting = 'Hello, and welcome to Moviefone!\n\nYour favorite movies are just a click away.\n\nNo late fees. No rewind required.';
            await lab.setBrand({
              ...lab.before,
              CustomCss: stock ? '' : variant === 'rc2' ? pinnedRc2().css : css,
              LoginDisclaimer: stock || version.startsWith('0.1.') ? lab.before.LoginDisclaimer : greeting,
            });
            try {
              await run(browser, f, target, stock, row.version, diag, row);
            } catch (error) {
              if (!canRetryFonts(row, error)) throw error;
              row.retry = {
                reason: error.message, stoppedAt: phase, views: row.views, regressions: row.regressions,
                stockGeometry: row.stockGeometry, solidPairs: row.solidPairs,
              };
              console.log('Fresh WebKit context after font timeout', target.name, variant, phase);
              Object.assign(row, { views: [], regressions: [], stockGeometry: [], solidPairs: 0 });
              delete row.excludedPlugins;
              saveMatrix();
              await resetResume();
              await run(browser, f, target, stock, row.version, diag, row);
            }
          } catch (e) {
            // Test URLs and errors may contain tokens. Report only safe identifiers.
            row.status = 'failed';
            row.stoppedAt ??= phase;
            row.testLine = e.stack?.match(/visual[\\/](flows|helpers|review)\.cjs:\d+/)?.[0];
            row.reason = [
              'clipping',
              'contrast',
              'browser-errors',
              'visual-regression',
              'unstable frame',
              'assets timed out',
              'visible image failed',
              'font load failed',
              'image load timed out',
              'image decode timed out',
              'font readiness timed out',
            ].includes(e.message)
              ? e.message
              : e.name === 'TimeoutError'
                ? 'timeout'
                : 'assertion-or-operation';
            errors.push([engine, target.name, variant, row.stoppedAt, row.reason].join('/'));
          } finally {
            saveMatrix();
            if (row.hls) console.log('HLS transport', engine, variant, row.hls);
            console.log('Visual result', engine, target.name, variant,
              row.status, row.reason || '', row.testLine || '', (row.issues || []).join(','));
          }
        }
      }
    } catch {
      errors.push(phase);
    } finally {
      progress('restore-' + engine);
      try {
        if (browser) await browser.close();
      } finally {
        await lab.restore();
      }
    }
  }
  if (errors.length) {
    console.error('Visual suite failed:', errors.join(', '));
    process.exitCode = 1;
  } else console.log(mode === 'capture' ? 'Review required. No baselines changed.' : mode + ' completed.');
}

main().catch(() => {
  console.error(
    'Visual run blocked during ' + phase + '. Check the disposable fixture and test dependencies.',
  );
  process.exitCode = 1;
});
