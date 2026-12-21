'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pw = require('playwright');
const { connect, root } = require('../lifecycle/lab.cjs');
const { checkFixture } = require('./helpers.cjs');
const { browse } = require('./flows.cjs');
const { capture, audit } = require('./review.cjs');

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
const output = path.join(root, 'test-results/visual');
const errors = [];
let phase = 'setup';

function watch(page, diag) {
  function issue(label) {
    diag.issues.push(label);
  }
  page.on('pageerror', () => issue('exception'));
  page.on('console', (event) => {
    if (event.type() !== 'error') return;
    if (diag.badLogin && /401|403/.test(event.text())) return;
    issue('console-error');
  });
  page.on('response', (r) => {
    if (r.status() < 400 || (diag.badLogin && [401, 403].includes(r.status()))) return;
    issue('http-' + r.status() + '-' + r.request().resourceType());
  });
}

async function run(browser, f, info, stock, current, diag, row) {
  const origin = new URL(f.baseURL).origin;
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
      origins: [{ origin, localStorage: [{ name: 'layout', value: info.layout }] }],
    },
  });
  try {
    diag.issues = [];
    diag.badLogin = false;
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      diag.issues.push('external-' + route.request().resourceType());
      return route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    watch(page, diag);
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(30000);
    const env = path.join(
      browser.browserType().name() + '-' + browser.version(),
      info.name,
      stock ? 'dark' : 'theme',
    );
    const shot = async (name, masks = []) => {
      phase = name;
      const auditCount = await audit(page);
      row.solidPairs += auditCount;
      const failed = await capture(
        page,
        path.join(output, env),
        path.join(__dirname, 'baselines', env),
        name,
        mode === 'verify',
        ['.headerClock', '.currentTime', '.clock', ...masks],
      );
      row.views.push(name);
      if (failed) row.regressions.push(failed);
    };
    await browse({
      page,
      f,
      info,
      shot,
      version: stock ? '' : current,
      smoke,
      stock,
      setStep: (s) => {
        phase = s;
      },
      diagnostics: diag,
    });
    row.issues = [...new Set(diag.issues)];
    if (row.issues.length) throw new Error('browser-errors');
    if (row.regressions.length) throw new Error('visual-regression');
    row.status = mode === 'capture' ? 'awaiting review' : 'passed';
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
  phase = 'fixture-identity';
  const lab = await connect(f);
  async function resetResume() {
    // Re-seed the same disposable title before each browser engine starts.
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
  }
  fs.mkdirSync(output, { recursive: true });
  const targetsToRun = smoke ? targets.slice(-1) : targets;
  for (const engine of smoke ? ['chromium'] : ['chromium', 'firefox', 'webkit']) {
    phase = 'launch-' + engine;
    let browser;
    try {
      browser = await pw[engine].launch();
      phase = 'resume-fixture';
      await resetResume();
      for (const target of targetsToRun) {
        const diag = {};
        for (const stock of smoke ? [false] : [true, false]) {
          phase = 'install';
          const row = {
            version,
            date: new Date().toISOString().slice(0, 10),
            server: f.serverVersion,
            web: f.webVersion,
            mode,
            engine,
            browser: browser.version(),
            ...target,
            emulated: true,
            stock,
            status: 'failed',
            views: [],
            regressions: [],
            solidPairs: 0,
          };
          matrix.push(row);
          try {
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
              CustomCss: stock ? '' : css,
              LoginDisclaimer: stock || version.startsWith('0.1.') ? lab.before.LoginDisclaimer : greeting,
            });
            await run(browser, f, target, stock, version, diag, row);
          } catch (e) {
            // Test URLs and errors may contain tokens. Report only safe identifiers.
            row.stoppedAt = phase;
            row.reason = [
              'clipping',
              'contrast',
              'browser-errors',
              'visual-regression',
              'unstable frame',
            ].includes(e.message)
              ? e.message
              : e.name === 'TimeoutError'
                ? 'timeout'
                : 'assertion-or-operation';
            errors.push([engine, target.name, stock ? 'dark' : 'theme', phase, row.reason].join('/'));
          } finally {
            fs.writeFileSync(path.join(output, 'matrix.json'), JSON.stringify(matrix, null, 2) + '\n');
          }
        }
      }
    } catch {
      errors.push(phase);
    } finally {
      phase = 'restore-' + engine;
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
