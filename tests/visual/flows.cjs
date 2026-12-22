'use strict';
const assert = require('node:assert/strict');
const { expect } = require('playwright/test');
const { openLogin, login, submit, applied } = require('./helpers.cjs');

async function recover(page, f, shot) {
  // Sign-in failure is deliberately isolated from general console-error auditing.
  await submit(page, f, { username: 'Nonexistent Test Account', password: 'invalid' });
  const toast = page.getByText(/Invalid username or password|You are not authorized/i).first();
  // A translated, offscreen toast already counts as visible in Playwright.
  await expect(toast).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#txtManualPassword')).toHaveValue('');
  await shot('notification');
  await expect(toast).toBeInViewport({ ratio: 1 });
  await toast.waitFor({ state: 'hidden' });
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

async function homeProgram(page, baseURL, diagnostics) {
  // The server picks "On Now" by its own clock. Check that endpoint first,
  // then request the real 12:00–12:30 slot from the same 72-hour XMLTV guide.
  // Both responses are unmodified. Never follow a redirect with lab credentials.
  const now = new Date();
  now.setUTCDate(now.getUTCDate() + 1);
  now.setUTCHours(12, 12, 0, 0);
  const start = now.getTime() - 12 * 60000;
  const end = start + 30 * 60000;
  const endpoint = new URL(baseURL + '/LiveTv/Programs/Recommended');
  const matches = url => url.origin === endpoint.origin &&
    url.pathname.toLowerCase() === endpoint.pathname.toLowerCase() &&
    [...url.searchParams].some(([key, value]) => key.toLowerCase() === 'isairing' && value === 'true');
  await page.clock.setFixedTime(now);
  await page.route(matches, async route => {
    try {
      assert.equal(route.request().method(), 'GET');
      const current = await route.fetch({ maxRedirects: 0 });
      assert.equal(current.status(), 200);
      const { Items } = await current.json();
      assert.equal(Items.length, 1);
      assert.match(Items[0].Name, /^(Late Show|Coming Attractions)$/);
      const url = new URL(route.request().url());
      url.pathname = url.pathname.replace(/\/Recommended$/i, '');
      for (const key of [...url.searchParams.keys()]) {
        if (key.toLowerCase() === 'isairing') url.searchParams.delete(key);
      }
      url.searchParams.set('maxStartDate', now.toISOString());
      url.searchParams.set('minEndDate', now.toISOString());
      const response = await route.fetch({ url: url.href, maxRedirects: 0 });
      assert.equal(response.status(), 200);
      const slot = (await response.json()).Items;
      assert.equal(slot.length, 1);
      assert.equal(slot[0].Name, 'Late Show');
      assert.equal(Date.parse(slot[0].StartDate), start);
      assert.equal(Date.parse(slot[0].EndDate), end);
      await route.fulfill({ response });
    } catch {
      diagnostics.issues.push('home-program-request-failed');
      await route.abort('failed');
    }
  });
  return async shot => {
    const tile = page.locator('#homeTab .card[data-type="Program"]').first();
    await expect(tile).toContainText('Late Show');
    const bar = tile.locator('.itemProgressBar[data-automode="time"]');
    await expect(bar).toHaveAttribute('data-starttime', String(start));
    await expect(bar).toHaveAttribute('data-endtime', String(end));
    await expect(bar.locator('.itemProgressBarForeground')).toBeVisible();
    await shot('home');
    await page.unroute(matches);
    await page.clock.setSystemTime(new Date());
  };
}

async function homeShelf(page) {
  // Use Jellyfin's actual controls. Shrinking scrollWidth by hiding cards
  // would pass the document-width test but fail this navigation check.
  // The right button becomes disabled on reaching the end. Keep the same
  // controls selected during the whole round trip, including that state.
  const controls = page.locator('#homeTab .emby-scrollbuttons')
    .filter({ has: page.locator('button[data-direction="right"]:visible') }).first();
  const next = controls.locator('button[data-direction="right"]');
  const back = controls.locator('button[data-direction="left"]');
  await expect(next).toBeEnabled();
  await expect(back).toBeDisabled();
  const position = () => controls.evaluate(el => {
    const frame = el.nextElementSibling;
    const track = frame.querySelector('.scrollSlider');
    return Math.round(track.getBoundingClientRect().left - frame.getBoundingClientRect().left);
  });
  const initial = await position();
  await next.click();
  await expect.poll(position).toBeLessThan(initial - 20);
  await expect(back).toBeEnabled();
  // Wait for the translated shelf to settle before reversing direction.
  let previous = initial;
  await expect.poll(async () => {
    const current = await position();
    const settled = current === previous && current < initial - 20;
    previous = current;
    return settled;
  }).toBeTruthy();
  await back.click();
  await expect.poll(async () => Math.abs(await position() - initial)).toBeLessThanOrEqual(1);
  await expect(back).toBeDisabled();
}

async function modernControls(page, shot, setStep, ids) {
  const open = async (title) => {
    const button = page.locator('button[title="' + title + '"]:visible').first();
    await button.focus();
    await page.keyboard.press('Enter');
    return async () => {
      await page.keyboard.press('Escape');
      await expect(button).toBeFocused();
    };
  };
  setStep('filter-unplayed');
  const closeFilter = await open('Filter');
  await page.locator('#filtersStatus-header').click();
  const filters = page.locator('#filter-popover');
  const filter = filters.getByRole('checkbox', { name: 'Unplayed', exact: true });
  const label = filters.getByText('Unplayed', { exact: true });
  const watched = page.locator('#moviesPage .card[data-id="' + ids.watched + '"]');
  const unplayed = page.locator('#moviesPage .card[data-id="' + ids.movie + '"]');
  // Web 12.4 cancels the native checkbox change and updates it via React.
  // Use the visible label and wait for the controlled input and results to agree.
  await expect(filter).not.toBeChecked();
  await label.click();
  await expect(watched).toHaveCount(0);
  await expect(unplayed).toBeVisible();
  await expect(filter).toBeChecked();
  await shot('filter-dialog');
  setStep('restore-filter');
  await label.click();
  await expect(watched).toBeVisible();
  await expect(filter).not.toBeChecked();
  await closeFilter();
  setStep('sort');
  const closeSort = await open('Sort');
  const sort = page.locator('#sort-popover');
  const selected = sort.getByRole('menuitem').filter({ has: page.locator('svg') });
  const original = (await selected.innerText()).trim();
  // The first unselected option after Name is Random in Web 12.4.
  const replacement = original === 'Runtime' ? 'Name' : 'Runtime';
  await sort.getByRole('menuitem', { name: replacement, exact: true }).click();
  await expect(selected).toHaveText(replacement);
  await sort.getByRole('menuitem', { name: original, exact: true }).click();
  await expect(selected).toHaveText(original);
  await closeSort();
  for (const [mode, item, name] of [
    ['List View', '.vertical-list .listItem', 'list'],
    ['Grid View', '.vertical-wrap .card', 'grid'],
  ]) {
    setStep('switch-' + name);
    const closeView = await open('View settings');
    const option = page.locator('#selectview-popover [role=menuitem]').filter({ hasText: mode });
    await option.getByText(mode, { exact: true }).click();
    // The Grid row always has a settings icon. Only its leading icon denotes selection.
    await expect(option.locator('.MuiListItemIcon-root svg')).toBeVisible();
    await closeView();
    await page
      .locator('#moviesPage ' + item + ':visible')
      .first()
      .waitFor();
    await shot(name);
  }
}

function hasFixtureCaption(v) {
  const contains = text => /Test transmission/.test(text);
  return Array.from(v.textTracks).some(track => track.mode === 'showing' &&
    Array.from(track.activeCues || []).some(cue => contains(cue.text))) ||
    Array.from(document.querySelectorAll('.videoSubtitlesInner')).some(el =>
      el.getClientRects().length && getComputedStyle(el).visibility === 'visible' &&
      contains(el.innerText));
}

async function playback(page, shot, setStep) {
  await page.locator('#itemDetailPage .btnPlay:visible').first().click();
  const video = page.locator('video:visible').first();
  const resume = page
    .locator('.actionSheetMenuItem:visible')
    .filter({ hasText: /Resume|Start from beginning/ })
    .first();
  await video.or(resume).first().waitFor();
  if (await resume.isVisible()) await resume.click();
  await video.waitFor();
  const active = () => video.evaluate((v) => !v.paused && !v.seeking && v.readyState >= 2);
  async function advancing() {
    await expect.poll(active, { timeout: 30000 }).toBeTruthy();
    const previous = await video.evaluate(v => v.currentTime);
    await expect.poll(() => video.evaluate((v, time) =>
      !v.paused && !v.seeking && v.readyState >= 2 && v.currentTime > time, previous),
    { timeout: 15000 }).toBeTruthy();
  }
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
  // Verify the real slider first. Its midpoint can round to adjacent frames
  // and cues. Capture the middle of a single frame in the 24 fps fixture.
  await expect.poll(() => video.evaluate(v => !v.seeking && v.readyState >= 2)).toBeTruthy();
  const frame = (30 * 24 + 12.5) / 24;
  await video.evaluate((v, time) => { v.currentTime = time; }, frame);
  await expect.poll(() => video.evaluate((v, time) => v.paused && !v.seeking &&
    v.readyState >= 2 && Math.abs(v.currentTime - time) < 1 / 48, frame),
    { timeout: 15000 }).toBeTruthy();
  // Web 12.4 throttles time updates for 700 ms. While paused, toggling the
  // duration label refreshes the OSD immediately. Restore remaining time.
  const duration = osd.locator('.osdDurationText');
  await expect(duration).toHaveText(/^-/);
  await duration.click();
  await expect(duration).toHaveText('1:00');
  await duration.click();
  await expect(duration).toHaveText('-0:29');
  await expect(osd.locator('.osdPositionText')).toHaveText('0:30');
  const paused = await video.evaluate(v => ({
    ready: v.paused && !v.seeking && v.readyState >= 2,
    time: v.currentTime, length: v.duration,
  }));
  assert.ok(paused.ready && Math.abs(paused.time - frame) < 1 / 48 &&
    Math.abs(paused.length - 60) <= 0.1, 'Paused fixture changed during OSD refresh');
  const percent = await seek.evaluate(el => el.valueAsNumber);
  assert.ok(Math.abs(percent - 100 * paused.time / paused.length) <= 0.1,
    'Seek slider does not match the paused frame');
  await shot('player', ['.osdPositionText', '.osdEndTime', '.sliderBubble']);
  // A paused WebKit player can intentionally hold only its current
  // frame. Request playback first, then wait for both buffering and motion.
  setStep('playback-resume');
  await pressAndWait('Pause', 'playing');
  await expect.poll(() => video.evaluate(v => !v.paused && !v.seeking &&
    v.readyState >= v.HAVE_FUTURE_DATA), { timeout: 15000 }).toBeTruthy();
  await advancing();
  // Check the fixture cue on either of Jellyfin's text rendering paths.
  const caption = () => video.evaluate(hasFixtureCaption);
  // Use the active player's menu for both languages. This also establishes
  // a known starting track if a previous play remembered Spanish.
  for (const [name, language, phase] of [
    ['Audio', /English|eng\b/i, 'audio-english'],
    ['Subtitles', /\bOff\b/i, 'subtitles-off-before-audio'],
    ['Audio', /Spanish|Español|spa\b/i, 'audio-spanish'],
    ['Subtitles', /\bOff\b/i, 'subtitles-off'],
    ['Subtitles', /English|eng\b/i, 'subtitles-english'],
  ]) {
    setStep('playback-' + phase);
    await button(name);
    const option = page.locator('.actionSheetMenuItem:visible').filter({ hasText: language }).first();
    await option.waitFor();
    // Web 12.4 reloads the source for Firefox and players without audioTracks.
    // Arm the listener before selection. The old source can still advance
    // while the server prepares its replacement, and Pause would interrupt it.
    const reload = name === 'Audio' && !await option.locator('.check:visible').count() &&
      (page.context().browser().browserType().name() === 'firefox' || !await video.evaluate(v => !!v.audioTracks));
    const playbackState = reload && await page.evaluateHandle(() => {
      const state = { playing: false };
      const onPlaying = event => {
        if (!(event.target instanceof HTMLVideoElement)) return;
        state.playing = true;
        document.removeEventListener('playing', onPlaying, true);
      };
      document.addEventListener('playing', onPlaying, true);
      return state;
    });
    await option.click();
    await option.waitFor({ state: 'hidden' });
    if (reload) {
      await expect.poll(() => playbackState.evaluate(state => state.playing), { timeout: 30000 }).toBeTruthy();
      await playbackState.dispose();
    }
    if (name === 'Audio') await advancing();
    await button(name);
    await option.locator('.check:visible').waitFor();
    // Desktop action sheets use buttons. Confirm the checked track with
    // Enter instead of relying on the TV layout's Escape-to-Back shortcut.
    await option.press('Enter');
    await option.waitFor({ state: 'hidden' });
    await expect(page.locator('.actionSheetMenuItem:visible')).toHaveCount(0);
    if (phase.startsWith('subtitles-off')) await expect.poll(caption).toBe(false);
    if (name === 'Audio') await advancing();
  }
  setStep('playback-cues');
  if (await video.evaluate((v) => v.paused)) await button('Pause');
  await expect.poll(active, { timeout: 30000 }).toBeTruthy();
  await expect.poll(caption, { timeout: 15000 }).toBeTruthy();
  // WebKit can expose fullscreenElement before the transition has completed.
  // Observe the event, Jellyfin's resulting control state, and a stable viewport
  // before reversing the transition or stopping the player.
  async function pressAndWait(name, event) {
    const state = await video.evaluateHandle((v, type) => {
      const seen = { done: false };
      const target = type === 'fullscreenchange' ? document : v;
      target.addEventListener(type, () => { seen.done = true; }, { once: true });
      return seen;
    }, event);
    try {
      await button(name);
      await page.waitForFunction(seen => seen.done, state);
    } finally {
      await state.dispose();
    }
  }
  await advancing();
  for (const enter of [true, false]) {
    setStep(enter ? 'playback-fullscreen-enter' : 'playback-fullscreen-exit');
    await pressAndWait('Fullscreen', 'fullscreenchange');
    await osd.locator(enter ? '.btnFullscreen .fullscreen_exit' : '.btnFullscreen .fullscreen').waitFor();
    await page.waitForFunction(async ({ enter, viewport }) => {
      const width = innerWidth, height = innerHeight;
      if (!enter && (width !== viewport.width || height !== viewport.height)) return false;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return !!document.fullscreenElement === enter && innerWidth === width && innerHeight === height;
    }, { enter, viewport: page.viewportSize() });
    await advancing();
  }
  setStep('playback-after-fullscreen');
  await expect.poll(() => video.evaluate(v => !v.paused && !v.seeking &&
    v.readyState >= v.HAVE_FUTURE_DATA)).toBeTruthy();
  setStep('playback-pause');
  await pressAndWait('Pause', 'pause');
  await expect.poll(() => video.evaluate(v => v.paused && !v.seeking)).toBeTruthy();
  await osd.locator('.btnPause .play_arrow').waitFor();
  setStep('playback-return');
  // Use the same Back action as a viewer. Keep the context alive until
  // Jellyfin has finished reporting the stopped session to the server.
  const [stopped] = await Promise.all([
    page.waitForResponse(r => r.request().method() === 'POST' &&
      /\/Sessions\/Playing\/Stopped$/i.test(new URL(r.url()).pathname)),
    page.locator('.osdHeader button[aria-label="Back"]').click(),
  ]);
  assert.ok(stopped.ok(), 'Server did not accept playback stop');
  await page.locator('#itemDetailPage .btnPlay:visible').first().waitFor();
  await expect(video).toBeHidden();
}

async function inspectDetails(view, kind, themed, modern) {
  if (themed && (kind === 'episode' || kind === 'collection')) {
    const ribbon = view.locator('.detailRibbon');
    await expect(ribbon.locator('.nameContainer')).toBeVisible();
    await expect(ribbon.locator('.itemMiscInfo-primary')).toBeVisible();
    await expect(ribbon.locator('.btnPlay')).toBeVisible();
    // A narrow desktop ribbon can lose the poster width twice in WebKit.
    // Check individual metadata items too, since they can overflow a flex box.
    await expect.poll(() => ribbon.evaluate(el => {
      const title = el.querySelector('.nameContainer').getBoundingClientRect();
      const info = el.querySelector('.itemMiscInfo-primary');
      const metadata = info.getBoundingClientRect();
      const actions = el.querySelector('.mainDetailButtons').getBoundingClientRect();
      const labels = [title, metadata, ...Array.from(info.children, item => item.getBoundingClientRect())];
      if (title.bottom > metadata.top + 1 || metadata.bottom > el.getBoundingClientRect().bottom + 1) {
        return false;
      }
      return labels.every(r => !r.width || !r.height ||
        r.bottom <= actions.top + 1 || r.top >= actions.bottom - 1 ||
        r.right <= actions.left + 1 || r.left >= actions.right - 1);
    }), { message: 'Detail title, metadata and actions must not overlap' }).toBe(true);
  }
  if (kind === 'movie' || kind === 'episode') {
    const play = view.locator('.mainDetailButtons .btnPlay');
    await expect(play).toBeVisible();
    await expect(play).toBeEnabled();
    const overview = view.locator('.detailSectionContent .overview');
    await expect(overview).toHaveText(/\S/);
    if (themed) {
      await expect(play).toHaveCSS('background-color', /^rgb\((255, 46, 151|0, 229, 255)\)$/);
      await expect(view.locator('.detailRibbon')).toHaveCSS('background-image', /linear-gradient/);
      await expect(overview).toHaveCSS('background-image', /linear-gradient/);
      if (modern) await expect(overview).toHaveCSS('box-shadow', /inset/);
      if (modern && kind === 'episode') {
        await expect(view.locator('.nameContainer .itemName.subtitle')).toHaveCSS('color', 'rgb(0, 229, 255)');
      }
    }
    if (kind === 'movie') {
      await expect(view.locator('.itemMiscInfo-primary')).toContainText('1994');
      for (const selector of ['.selectAudio', '.selectSubtitles']) {
        const track = view.locator(selector);
        await expect(track).toBeVisible();
        await expect(track).toBeEnabled();
        // Two audio languages and an external caption plus the native Off option.
        await expect(track.locator('option')).toHaveCount(2);
      }
      await expect(view.locator('.selectSubtitles option[value="-1"]')).toHaveText('Off');
    }
    return overview;
  }
  if (kind === 'series') return view.locator('#listChildrenCollapsible .card .cardImageContainer').first();
  if (kind === 'season') {
    const rows = view.locator('#listChildrenCollapsible .vertical-list .listItem');
    await expect(rows).toContainText(['Opening Night', 'Tape Deck']);
    return rows.first();
  }
  const covers = view.locator('.collectionItemsContainer .card .cardImageContainer');
  await expect(covers).toHaveCount(2);
  return covers.first();
}

async function playbackWithGuide(play, checkGuide, recordPlaybackFailure) {
  try {
    await play();
  } catch (error) {
    recordPlaybackFailure();
    throw error;
  } finally {
    await checkGuide();
  }
}

async function browse({
  page, f, info, shot, version, smoke, stock, reference, setStep, diagnostics, recordPlaybackFailure,
}) {
  const { layout, touch, name } = info;
  const primary = name === 'desktop';
  const candidate = !stock && !reference;
  const detailStyles = candidate && !/^0\.|^1\.0\.0-rc\.[12]$/.test(version);
  const route = async (hash, selector) => {
    setStep(hash.split('?')[0]);
    await page.goto(f.baseURL + '/web/#/' + hash, { waitUntil: 'domcontentloaded' });
    await page.locator(selector).first().waitFor();
    await applied(page, version);
  };
  // Hidden time labels still occupy their real width. Crossing 10 UTC
  // moves the TV header buttons and centered detail metadata. Keep
  // playback on its native clock and reserve the tablet guide slot.
  const layoutTime = new Date();
  layoutTime.setUTCHours(9, 12, 0, 0);
  if (name === 'landscape' || name === 'tv') await page.clock.setFixedTime(layoutTime);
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
  if (primary && candidate && !smoke) {
    setStep('auth-error-recovery');
    diagnostics.badLogin = true;
    await recover(page, f, shot);
    diagnostics.badLogin = false;
  }
  setStep('home');
  const captureHome = name === 'tablet' ? await homeProgram(page, f.baseURL, diagnostics) : null;
  await login(page, f);
  await applied(page, version);
  const movies = page.locator('.card[data-id="' + f.ids.movies + '"]:visible').first();
  await movies.waitFor();
  await page.locator('#loginPage').waitFor({ state: 'hidden' });
  if (version) {
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement)
      .getPropertyValue('--jf-palette-primary-main').trim().toLowerCase())).toBe('#ff2e97');
  }
  if (captureHome) await captureHome(shot);
  else await shot('home');
  if (smoke) return;
  if (primary) {
    setStep('home-shelf-forward-back');
    await homeShelf(page);
  }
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
  const card = (id) => page.locator('#moviesPage .card[data-id="' + id + '"]:visible').first();
  const poster = card(f.ids.movie).locator('.cardScalable').first();
  await expect(poster.locator('.cardImageContainer').first()).toBeVisible();
  if (detailStyles && await card(f.ids.movie).evaluate(el => el.matches('.portraitCard, .overflowPortraitCard'))) {
    const edge = await poster.evaluate(el => {
      const style = getComputedStyle(el, '::after');
      return style.content !== 'none' && style.pointerEvents === 'none';
    });
    if (!edge) diagnostics.issues.push('poster-sleeve-missing-or-blocking');
  } else if (candidate && /^0[.]5[.]/.test(version) &&
      await card(f.ids.movie).evaluate(el => el.matches('.portraitCard, .overflowPortraitCard'))) {
    // 0.5 uses the original cover shadow. The striped sleeve arrives in rc.3.
    await expect(poster).not.toHaveCSS('box-shadow', 'none');
  }
  if (primary) {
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
    await modernControls(page, shot, setStep, f.ids);
  }
  const detail = async (id, kind, title) => {
    await route('details?id=' + id, '#itemDetailPage:not(.hide) .mainDetailButtons');
    const view = page.locator('#itemDetailPage:visible').first();
    await expect(view).toContainText(title);
    setStep(kind + '-content');
    let content;
    try {
      content = await inspectDetails(view, kind, candidate, detailStyles);
      await expect(content).toBeVisible();
    } catch (error) {
      // Keep collecting screenshots for the other views. Every issue still fails the run.
      const line = error.stack?.match(/flows\.cjs:(\d+)/)?.[1];
      diagnostics.issues.push(kind + '-content-' + (line || 'unknown'));
    }
    // The mobile hero uses a detached Image, then a CSS background.
    // document.images cannot tell us when this fixture art is painted.
    if (kind === 'movie' && name === 'portrait') {
      const banner = view.locator('#itemBackdrop');
      await expect(banner).toBeVisible();
      await expect.poll(() => banner.evaluate(el => !el.classList.contains('lazy-hidden') &&
        el.style.backgroundImage.includes('url(')), { timeout: 15000 }).toBeTruthy();
    }
    await shot(kind);
    if (content && await content.isVisible() && await content.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.top < 0 || rect.bottom > innerHeight;
    })) {
      await content.scrollIntoViewIfNeeded();
      await expect(content).toBeInViewport();
      await shot(kind + '-content');
    }
  };
  if (name === 'tablet') await page.clock.setFixedTime(layoutTime);
  await detail(f.ids.movie, 'movie', 'Night Shift');
  if (!primary) {
    await page.goBack();
    await page.locator('#moviesPage .card:visible').first().waitFor();
  } else {
    await route(
      'movies?topParentId=' + f.ids.empty + '&collectionType=movies',
      '#moviesPage .noItemsMessage:visible',
    );
    await shot('empty');
    await route('tv?topParentId=' + f.ids.tv + '&collectionType=tvshows', '#tvshowsPage .card:visible');
    await shot('tv-shows');
  }
  await detail(f.ids.series, 'series', 'Video Club');
  await detail(f.ids.season, 'season', /Season 1|Opening Night/);
  await detail(f.ids.episode, 'episode', 'Opening Night');
  await detail(f.ids.collection, 'collection', 'Weekend Picks');
  if (['desktop', 'reflow', 'portrait', 'tv'].includes(name)) {
    await route('details?id=' + f.ids.longTitle, '#itemDetailPage:not(.hide) .mainDetailButtons');
    setStep('long-title');
    const nameBox = page.locator('#itemDetailPage:visible .nameContainer .itemName:visible').first();
    await expect(nameBox).toContainText('An Exceptionally Long Title');
    await shot('long-title');
    const overlap = await nameBox.evaluate(el => {
      const title = el.getBoundingClientRect();
      const fields = document.querySelector('#itemDetailPage .trackSelections')?.getBoundingClientRect();
      return fields?.height > 0 && title.bottom > fields.top + 1 &&
        title.right > fields.left && title.left < fields.right;
    });
    if (overlap) diagnostics.issues.push('long-title-overlaps-tracks');
  }
  if (!primary || reference) return;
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
  // Play media with the real browser clock. Playwright's fixed guide time
  // installs a clock in this entire context, including performance.now().
  // Keep the guide check even if a player assertion fails.
  await playbackWithGuide(
    async () => {
      await route('details?id=' + f.ids.movie, '#itemDetailPage .btnPlay:visible');
      setStep('playback');
      await playback(page, shot, setStep);
    },
    async () => {
      try {
        await guide(page, route, shot, stock, diagnostics);
      } catch (error) {
        const line = error.stack?.match(/flows\.cjs:(\d+)/)?.[1];
        diagnostics.issues.push('guide-check-' + (line || 'unknown'));
      }
    },
    recordPlaybackFailure,
  );
}

async function guide(page, route, shot, stock, diagnostics) {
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
  await shot('guide', ['.timeslotHeaders', '.guideDateTabs']);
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
}
module.exports = { browse, hasFixtureCaption, playbackWithGuide };
