'use strict';
const assert = require('node:assert/strict');
const { expect } = require('playwright/test');

// A browser may only receive disposable fixture credentials on this loopback service.
function checkFixture(f) {
  assert.match(f.baseURL, /^http:\/\/127\.0\.0\.1:18096(?:\/[\w.-]+)*$/);
  assert.equal(new URL(f.baseURL).href.replace(/\/$/, ''), f.baseURL);
  assert.equal(f.admin.username, 'Clerk');
  assert.equal(f.user.username, 'Member');
  for (const { password, token } of [f.admin, f.user]) assert.ok(password && token);
  return f;
}

async function openLogin(page, f) {
  checkFixture(f);
  await page.goto(f.baseURL + '/web/', { waitUntil: 'domcontentloaded' });
  const manual = page.locator('#loginPage .btnManual:visible');
  const name = page.locator('#txtManualName:visible');
  await name.or(manual).first().waitFor();
  if (await manual.isVisible()) await manual.click();
  await name.waitFor();
  await page.locator('#txtManualPassword').waitFor();
}

async function submit(page, f, account) {
  checkFixture(f);
  assert.equal(new URL(page.url()).origin, new URL(f.baseURL).origin);
  await page.locator('#txtManualName').fill(account.username);
  await page.locator('#txtManualPassword').fill(account.password);
  await page.locator('#loginPage button[type=submit]').click();
}

async function login(page, f, user = f.user) {
  await openLogin(page, f);
  await submit(page, f, user);
  await page.waitForURL(/#\/home\b/);
  await page.locator('.card:visible, a[href*="topParentId="]:visible').first().waitFor();
}

async function applied(page, version) {
  if (!page.url().includes('/dashboard'))
    await page
      .locator('link[rel="stylesheet"][href$="themes/dark/theme.css"]')
      .first()
      .waitFor({ state: 'attached' });
  const token = (name) =>
    page.evaluate(
      (key) => getComputedStyle(document.documentElement).getPropertyValue(key).trim().replace(/['"]/g, ''),
      name,
    );
  await expect.poll(() => token('--mf-version'), { timeout: 10000 }).toBe(version || '');
  if (version) await expect.poll(async () => (await token('--mf-primary')).toLowerCase()).toBe('#ff2e97');
}

module.exports = { checkFixture, openLogin, submit, login, applied };
