'use strict';
// Read Jellyfin Web's own startup banner. Never send credentials or open an arbitrary server.
const { chromium } = require('playwright');
const banner = /^\[jellyfin-web\]\s*version:\s*(\d+\.\d+(?:\.\d+)?)\s*commit:/i;

async function inspect(base) {
  if (!['http://127.0.0.1:18096', 'http://127.0.0.1:18096/jellyfin'].includes(base)) {
    throw new Error('Expected the disposable loopback instance');
  }
  const origin = new URL(base).origin;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await page.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort('blockedbyclient'));
    const [message] = await Promise.all([
      page.waitForEvent('console', {
        predicate: event => event.type() === 'info' && banner.test(event.text()),
        timeout: 20000
      }),
      page.goto(base + '/web/', { waitUntil: 'domcontentloaded', timeout: 20000 })
    ]);
    return banner.exec(message.text())[1];
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  inspect(process.argv[2]).then(version => console.log(version)).catch(() => {
    console.error('Unable to confirm the Jellyfin Web version from its startup banner');
    process.exitCode = 1;
  });
}
module.exports = { banner, inspect };
