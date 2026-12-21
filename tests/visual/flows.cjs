'use strict';
const assert = require('node:assert/strict');
const { expect } = require('playwright/test');
const { openLogin, login, submit, applied } = require('./helpers.cjs');

async function recover(page, f, shot) {
  // Sign-in failure is deliberately isolated from general console-error auditing.
  await submit(page, f, { username: 'Nonexistent Test Account', password: 'invalid' });
  await page
    .getByText(/Invalid username or password|You are not authorized/i)
    .first()
    .waitFor();
  await expect(page.locator('#txtManualPassword')).toHaveValue('');
  await shot('notification');
  await page.locator('#loginPage .btnForgotPassword').click();
  await page.locator('#forgotPasswordPage #txtName').fill(f.user.username);
  await shot('recovery', ['#forgotPasswordPage #txtName']);
  const response = page.waitForResponse((r) => /\/Users\/ForgotPassword$/i.test(new URL(r.url()).pathname));
  await page.locator('#forgotPasswordPage #btnSubmit').click();
  assert.ok((await response).ok(), 'Recovery request failed');
  await page
    .getByText(/instructions on how|home network|contact .*admin|redirected to an external provider/i)
    .first()
    .waitFor();
  // Do not screenshot a recovery PIN or the path of a reset file.
}

async function modernControls(page, shot) {
  const open = async (title) => {
    const button = page.locator('button[title="' + title + '"]:visible').first();
    await button.focus();
    await page.keyboard.press('Enter');
    return async () => {
      await page.keyboard.press('Escape');
      await expect(button).toBeFocused();
    };
  };
  const closeFilter = await open('Filter');
  await page.locator('#filtersStatus-header').click();
  const filter = page.locator('#filter-popover input[value=IsUnplayed]');
  await filter.check();
  await expect(filter).toBeChecked();
  await shot('filter-dialog');
  await filter.uncheck();
  await closeFilter();
  const closeSort = await open('Sort');
  const options = page.locator('#sort-popover [role=menuitem]');
  const original = options.filter({ has: page.locator('svg') }).first();
  const label = (await original.innerText()).trim();
  const pick = options.filter({ hasNot: page.locator('svg') }).first();
  const replacement = (await pick.innerText()).trim();
  await pick.click();
  await page.locator('#sort-popover').getByText(replacement, { exact: true }).waitFor();
  await expect.poll(() => original.innerText()).toContain(replacement);
  await page.locator('#sort-popover').getByText(label, { exact: true }).click();
  await closeSort();
  for (const [mode, item] of [
    ['List View', '.listItem'],
    ['Grid View', '.card'],
  ]) {
    const closeView = await open('View settings');
    await page.locator('#selectview-popover').getByText(mode, { exact: true }).click();
    await closeView();
    await page
      .locator('#moviesPage ' + item + ':visible')
      .first()
      .waitFor();
    await shot(mode === 'List View' ? 'list' : 'grid');
  }
}

async function playback(page, shot) {
  await page.locator('#itemDetailPage .btnPlay:visible').first().click();
  const video = page.locator('video:visible').first();
  const resume = page
    .locator('.actionSheetMenuItem:visible')
    .filter({ hasText: /Resume|Start from beginning/ })
    .first();
  await video.or(resume).first().waitFor();
  if (await resume.isVisible()) await resume.click();
  await video.waitFor();
  const active = () => video.evaluate((v) => !v.paused && v.readyState >= 2);
  await expect.poll(active, { timeout: 30000 }).toBeTruthy();
  const osd = page.locator('#videoOsdPage');
  async function button(name) {
    await page.mouse.move(70, 130);
    await page.mouse.move(100, 155);
    await osd.locator('.btn' + name).click();
  }
  await button('Pause');
  await expect.poll(() => video.evaluate((v) => v.paused)).toBeTruthy();
  const seek = osd.locator('.osdPositionSlider');
  const rect = await seek.boundingBox();
  assert.ok(rect && rect.width > 80);
  await seek.click({ position: { x: rect.width / 2, y: rect.height / 2 } });
  await expect.poll(() => video.evaluate((v) => v.currentTime), { timeout: 15000 }).toBeGreaterThan(23);
  assert.ok(await video.evaluate((v) => v.currentTime < 37));
  await shot('player', ['.osdPositionText', '.osdEndTime', '.sliderBubble']);
  for (const [name, language] of [
    ['Audio', /Spanish|Español|spa\b/i],
    ['Subtitles', /English|eng\b/i],
  ]) {
    await button(name);
    const option = page.locator('.actionSheetMenuItem:visible').filter({ hasText: language }).first();
    await option.click();
    await option.waitFor({ state: 'hidden' });
    await button(name);
    await option.locator('.check:visible').waitFor();
    await page.keyboard.press('Escape');
    await option.waitFor({ state: 'hidden' });
  }
  if (await video.evaluate((v) => v.paused)) await button('Pause');
  await expect.poll(active, { timeout: 30000 }).toBeTruthy();
  await expect
    .poll(
      () =>
        video.evaluate(
          (v) =>
            Array.from(v.textTracks).some(
              (track) => track.mode === 'showing' && track.activeCues?.length,
            ) || /Test transmission/.test(document.body.innerText),
        ),
      { timeout: 15000 },
    )
    .toBeTruthy();
  await button('Fullscreen');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await button('Fullscreen');
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.goBack();
  await page.locator('#itemDetailPage .btnPlay:visible').first().waitFor();
}

async function browse({ page, f, info, shot, version, smoke, stock, setStep, diagnostics }) {
  const { layout, touch, name } = info;
  const primary = name === 'desktop';
  const route = async (hash, selector) => {
    setStep(hash.split('?')[0]);
    await page.goto(f.baseURL + '/web/#/' + hash, { waitUntil: 'domcontentloaded' });
    await page.locator(selector).first().waitFor();
    await applied(page, version);
  };
  setStep('login');
  await openLogin(page, f);
  await applied(page, version);
  const expectedLayout = 'layout-' + layout.split('-')[0];
  await page.waitForFunction((c) => document.documentElement.classList.contains(c), expectedLayout);
  await page.locator('#txtManualName').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#txtManualPassword')).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const focused = page.locator('#txtManualPassword');
  if (version) {
    await expect(focused).toHaveCSS('border-color', 'rgb(0, 229, 255)');
    await expect(page.locator('#loginPage button[type=submit]')).toHaveCSS('background-color', 'rgb(255, 46, 151)');
    if (info.name === 'reflow' || layout === 'tv') {
      await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement)
        .getPropertyValue('--mf-motion').trim())).toBe('0ms');
    }
  }
  await shot('login');
  if (primary && !stock && !smoke) {
    setStep('auth-error-recovery');
    diagnostics.badLogin = true;
    await recover(page, f, shot);
    diagnostics.badLogin = false;
  }
  setStep('home');
  await login(page, f);
  await applied(page, version);
  const movies = page.locator('.card[data-id="' + f.ids.movies + '"]:visible').first();
  await movies.waitFor();
  await page.locator('#loginPage').waitFor({ state: 'hidden' });
  if (version) {
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement)
      .getPropertyValue('--jf-palette-primary-main').trim().toLowerCase())).toBe('#ff2e97');
  }
  await shot('home');
  if (smoke) return;
  setStep('open-library');
  if (layout === 'tv') {
    await movies.focus();
    const initial = await page.evaluateHandle(() => document.activeElement);
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(
      (previous) => document.activeElement !== previous && document.activeElement !== document.body,
      initial,
    );
    await initial.dispose();
  }
  const moviesLink = page
    .locator(
      '.card[data-id="' +
        f.ids.movies +
        '"]:visible a.cardImageContainer:visible, .card[data-id="' +
        f.ids.movies +
        '"]:visible .cardImageContainer:visible:not(a)',
    )
    .first();
  if (layout === 'tv') {
    await movies.focus();
    await page.keyboard.press('Enter');
  } else if (touch) await moviesLink.tap();
  else {
    const link = movies.locator('a[href*="topParentId="]:visible').first();
    if (await link.isVisible()) await link.click();
    else await moviesLink.click();
  }
  await page.locator('#moviesPage .card:visible').first().waitFor();
  if (primary) {
    const card = (id) => page.locator('#moviesPage .card[data-id="' + id + '"]:visible').first();
    await card(f.ids.watched).locator('.playedIndicator').waitFor();
    await card(f.ids.movie).locator('.itemLinearProgress, .itemProgressBarForeground').first().waitFor();
    await expect(card(f.ids.movie).locator('.playedIndicator')).toHaveCount(0);
  }
  await shot('movies');
  if (primary) {
    await page.getByText('Unmarked Tape', { exact: true }).first().waitFor();
    const longTitle = page.getByText(/^An Exceptionally Long Title/).first();
    await longTitle.scrollIntoViewIfNeeded();
    await expect(longTitle).toBeInViewport();
    await modernControls(page, shot);
  }
  const detail = async (id, kind, title) => {
    await route('details?id=' + id, '#itemDetailPage:not(.hide) .mainDetailButtons');
    const view = page.locator('#itemDetailPage:visible').first();
    await expect(view).toContainText(title);
    await shot(kind);
  };
  await detail(f.ids.movie, 'movie', 'Night Shift');
  if (!primary) {
    await page.goBack();
    await page.locator('#moviesPage .card:visible').first().waitFor();
    return;
  }
  await route(
    'movies?topParentId=' + f.ids.empty + '&collectionType=movies',
    '#moviesPage .noItemsMessage:visible',
  );
  await shot('empty');
  await route('tv?topParentId=' + f.ids.tv + '&collectionType=tvshows', '#tvshowsPage .card:visible');
  await shot('tv-shows');
  await detail(f.ids.series, 'series', 'Video Club');
  await detail(f.ids.season, 'season', /Season 1|Opening Night/);
  await detail(f.ids.episode, 'episode', 'Opening Night');
  await detail(f.ids.collection, 'collection', 'Weekend Picks');
  await route('search', '#searchTextInput:visible');
  const query = page.locator('#searchTextInput');
  await query.fill('Night Shift');
  await page.locator('.searchResults').getByText('Night Shift', { exact: true }).first().waitFor();
  await shot('search');
  await query.fill('zznonexistent9000');
  await page
    .getByText(/No results found.*zznonexistent9000/i)
    .first()
    .waitFor();
  await shot('empty-search');
  await route('mypreferencesdisplay?userId=' + f.user.id, '#displayPreferencesPage [name=customCss]');
  await shot('preferences');
  if (!stock) {
    await route('details?id=' + f.ids.movie, '#itemDetailPage .btnPlay:visible');
    setStep('playback');
    await playback(page, shot);
  }
  const fixed = new Date();
  fixed.setUTCMinutes(12, 0, 0);
  await page.clock.setFixedTime(fixed);
  await route('livetv?tab=1', '.channelPrograms .programCell:visible');
  await page
    .locator('.guideProgramNameText:visible')
    .filter({ hasText: /Late Show|Coming Attractions/ })
    .first()
    .waitFor();
  const cells = page.locator('.channelPrograms:visible').first().locator('.programCell');
  const alignment = await cells.evaluateAll((items) =>
    items.slice(1, 6).map((el) => {
      const a = el.getBoundingClientRect(),
        b = el.previousElementSibling.getBoundingClientRect();
      return [Math.round(a.top), Math.round(a.width), Math.round(a.height), Math.round(a.left - b.right)];
    }),
  );
  assert.ok(
    alignment.length >= 2 &&
      alignment.every(([y, w, h, gap]) => y === alignment[0][0] && w > 0 && h > 0 && Math.abs(gap) <= 4),
    'guide cells misaligned',
  );
  if (stock) diagnostics.alignment = alignment;
  else assert.deepEqual(alignment, diagnostics.alignment);
  const firstRow = await page.locator('.channelPrograms:visible').first().boundingBox();
  const channel = await page.locator('.guide-channelHeaderCell:visible').first().boundingBox();
  assert.ok(
    firstRow && channel && Math.abs(firstRow.y + firstRow.height / 2 - channel.y - channel.height / 2) <= 3,
    'channel grid is offset',
  );
  await shot('guide', ['.timeslotHeaders', '.guideDateTabs']);
}
module.exports = { browse };
