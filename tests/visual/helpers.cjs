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
  // The manual button starts visible while Jellyfin still fetches public users.
  // Wait for the controller to choose manual mode or render an actual profile.
  const profile = page.locator('#divUsers .card:visible').first();
  await name.or(profile).first().waitFor();
  if (await profile.isVisible()) await manual.click();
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
  checkFixture(f);
  const current = page.url().split('#')[0];
  if (current !== f.baseURL + '/web/' || !await page.locator('#txtManualName').isVisible() ||
      !await page.locator('#txtManualPassword').isVisible()) await openLogin(page, f);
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
  try {
    await expect.poll(() => token('--mf-version'), { timeout: 10000 }).toBe(version || '');
  } catch (error) {
    // Never print URLs, account names, response bodies or the contents of a style block.
    const state = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      return {
        markerInStyle: [...document.querySelectorAll('style')].some(el => el.textContent.includes('--mf-version')),
        markerComputed: Boolean(root.getPropertyValue('--mf-version').trim()),
        paletteComputed: Boolean(root.getPropertyValue('--mf-primary').trim()),
        login: Boolean(document.querySelector('#txtManualName')?.getClientRects().length),
        home: Boolean(document.querySelector('#indexPage')?.getClientRects().length)
      };
    });
    console.error('CSS probe', { expectedInstalled: Boolean(version), ...state });
    throw error;
  }
  if (version) await expect.poll(async () => (await token('--mf-primary')).toLowerCase()).toBe('#ff2e97');
}

function signInToast(page) {
  return page.locator('.toastContainer > .toast')
    .filter({ hasText: /Invalid username or password|You are not authorized/i }).first();
}

module.exports = { checkFixture, openLogin, submit, login, applied, signInToast };
