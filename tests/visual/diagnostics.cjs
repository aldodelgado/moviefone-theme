'use strict';
const { isDeepStrictEqual } = require('node:util');

const castPlugin = 'chromecastPlayer/plugin';

// A/B lab only. MF_HLS=default leaves the Web preference untouched. The TS
// arm unchecks "Prefer fMP4-HLS Container" for the disposable Member in both
// desktop variants. Never change server settings, media URLs or native WebKit.
// Jellyfin Web v12.4 src/scripts/settings/{userSettings.js:178,appSettings.js:6}
// and src/scripts/browserDeviceProfile.js:922-965 define this local key and fallback.
function hlsTrial(row, userId, arm = 'default') {
  if (!['default', 'ts'].includes(arm)) throw new Error('invalid MF_HLS arm');
  if (row.web !== '12.4.0' || row.server !== '12.4.0' || row.name !== 'desktop' ||
      row.mode === 'smoke' || !['dark', 'theme'].includes(row.variant) ||
      !['chromium', 'firefox'].includes(row.engine)) return [];
  if (!/^[a-f0-9-]{32,36}$/i.test(userId)) throw new Error('invalid lab member id');
  row.hls = { arm, ts: 0, fmp4: 0 };
  return arm === 'ts' ? [{ name: userId + '-preferFmp4HlsContainer', value: 'false' }] : [];
}

// Count successful video segments rather than guessing transport from a
// preference. Match DynamicHlsController's video route to exclude direct MP4.
// No paths, queries or account IDs enter the matrix.
function hlsSegment(baseURL, rawURL) {
  const url = new URL(rawURL);
  const base = new URL(baseURL);
  const prefix = base.pathname.replace(/\/$/, '') + '/';
  if (base.origin !== url.origin || !url.pathname.startsWith(prefix)) return;
  const match = /^videos\/[a-f0-9-]+\/hls1\/[^/]+\/-?\d+\.(ts|mp4|m4s)$/i.exec(url.pathname.slice(prefix.length));
  if (match) return match[1].toLowerCase() === 'ts' ? 'ts' : 'fmp4';
}

function hlsResult({ arm, ts, fmp4 }) {
  if (!ts && !fmp4) return 'hls-no-segments';
  if (arm === 'ts' && fmp4) return 'hls-unexpected-fmp4';
}

// Web v12.4 components/htmlMediaHelper.js logs both fatal and nonfatal
// hls.js failures. Return only known enum values, never arbitrary text.
function hlsFault(message) {
  const match = /HLS Error: Type: (\w+) Details: (\w*) Fatal: (true|false)\b/.exec(message);
  if (!match) return 'hls';
  const types = ['networkError', 'mediaError', 'keySystemError', 'muxError', 'otherError'];
  const details = [
    'manifestLoadError', 'manifestLoadTimeOut', 'manifestParsingError', 'manifestIncompatibleCodecsError',
    'levelLoadError', 'levelLoadTimeOut', 'levelParsingError', 'levelEmptyError',
    'fragLoadError', 'fragLoadTimeOut', 'fragParsingError', 'fragGap', 'fragDecryptError',
    'bufferAddCodecError', 'bufferIncompatibleCodecsError', 'bufferAppendError', 'bufferAppendingError',
    'bufferStalledError', 'bufferFullError', 'bufferSeekOverHole', 'bufferNudgeOnStall', 'internalException',
  ];
  return ['hls', types.includes(match[1]) ? match[1] : 'other',
    details.includes(match[2]) ? match[2] : 'other', match[3] === 'true' ? 'fatal' : 'nonfatal'].join('-');
}

// Jellyfin Web 12.4 reads config.json before booting its client plugins.
// Its Cast plugin injects Google's sender SDK on Chromium. Use the supported
// plugin list in the isolated browser and retain the external-request guard.
function offlineConfig(config) {
  const plugins = config?.plugins;
  if (!Array.isArray(plugins) || !plugins.every(p => typeof p === 'string') ||
      !plugins.includes('htmlVideoPlayer/plugin') ||
      plugins.filter(p => p === castPlugin).length !== 1) {
    throw new Error('unexpected lab Web configuration');
  }
  return { ...config, plugins: plugins.filter(p => p !== castPlugin) };
}

async function routeLab(route, baseURL, issues, row) {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin === new URL(baseURL).origin) {
    if (url.pathname !== new URL(baseURL + '/web/config.json').pathname) return route.continue();
    try {
      if (request.method() !== 'GET') throw new Error('unexpected configuration request');
      const res = await route.fetch({ maxRedirects: 0 });
      if (res.status() !== 200) throw new Error('configuration unavailable');
      const config = offlineConfig(await res.json());
      await route.fulfill({ status: 200, json: config });
      row.excludedPlugins = [castPlugin];
      return;
    } catch {
      issues.push('lab-config-failed');
      return route.abort('failed');
    }
  }
  if (['blob:', 'data:'].includes(url.protocol)) return route.continue();
  const cast = url.href === 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js';
  issues.push('external-' + request.resourceType() + (cast ? '-cast-sender' : ''));
  return route.abort('blockedbyclient');
}

// Stock carousel widths in run 51009008367. A different geometry in either
// direction requires another review. Never apply this control to theme CSS.
function stockCarousel(row, view, clipping) {
  if (!row.stock || row.variant !== 'dark' || row.web !== '12.4.0' || row.server !== '12.4.0' ||
      !['chromium-151.0.7922.34', 'firefox-153.0', 'webkit-26.5'].includes(row.engine + '-' + row.browser))
    return;
  const compact = row.name === 'reflow';
  const legacy = row.name === 'legacy';
  if (!['desktop', 'legacy', 'reflow'].includes(row.name) ||
      row.layout !== (legacy ? 'desktop-legacy' : 'desktop') || row.touch ||
      row.width !== (compact ? 720 : 1440) || row.height !== (compact ? 450 : 900) ||
      !(view === 'home' || view === 'movie' || (!legacy && view === 'long-title'))) return;
  const scrollWidth = view === 'home' ? (compact ? 1853 : 2154) : (compact ? 1687 : 1963);
  const expected = { width: row.width, scrollWidth, buttons: [] };
  return { expected, matches: isDeepStrictEqual(clipping, expected) };
}

// Only fixed labels can enter the artifact. Messages, stacks and request URLs
// can contain credentials. Classifying an event never makes it a passing check.
function browserFault(message) {
  if (/HLS Error|fragLoadError|bufferAppendError/i.test(message)) return hlsFault(message);
  for (const [label, pattern] of [
    ['cue-removal', /error removing cue from textTrack/i],
    ['missing-symbol', /(?:ReferenceError: )?\b[a-zA-Z_$] is not defined\b/],
    ['empty-rejection', /^(?:undefined|null|\[object (?:Object|Event)\])?$/i],
    ['media-decode', /NS_ERROR_DOM_MEDIA|NS_ERROR_DOM_AUDIO|decode error|EncodingError/i],
    ['media-source', /SourceBuffer|MediaSource|appendBuffer|QuotaExceededError/i],
    ['media-element', /media element error|MEDIA_ERR/i],
    ['fullscreen', /fullscreen/i],
    ['interrupted', /AbortError|abort(?:ed|ing)|interrupted|cancelled|NS_BINDING_ABORTED/i],
    ['media-play', /play\(\)|video\.play|autoplay|notallowederror/i],
    ['unsupported', /not supported|NotSupportedError/i],
    ['network', /networkerror|failed to fetch|load failed|loading failed/i],
    ['dom', /InvalidStateError|NotFoundError|DOMException/i],
    ['promise', /unhandled promise|promise rejection|uncaught \(in promise\)/i],
  ]) if (pattern.test(message)) return label;
  return 'unclassified';
}

function canRetryFonts(row, error) {
  return row.engine === 'webkit' && error.message === 'font readiness timed out' &&
    !row.retry && !row.issues.length && !row.audits.length &&
    row.regressions.every(item => item.endsWith(':unreviewed'));
}

module.exports = {
  offlineConfig, routeLab, stockCarousel, browserFault, canRetryFonts, hlsTrial, hlsSegment, hlsResult,
};
