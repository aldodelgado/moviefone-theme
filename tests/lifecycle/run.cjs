'use strict';
const {readFileSync} = require('node:fs');
const {execFileSync} = require('node:child_process');
const {join} = require('node:path');
const {isDeepStrictEqual} = require('node:util');
const {createHash} = require('node:crypto');
const {root, bundle, connect, check} = require('./lab.cjs');

const greeting = [
    'Hello, and welcome to Moviefone!',
    'Your favorite movies are just a click away.',
    'No late fees. No rewind required.'
];
let phase = 'package verification';
function step(name) {
    phase = name;
    console.log('Checking ' + name);
}
async function main() {
    const [dir, priorDir] = process.argv.slice(2);
    check(dir, 'expected artifacts directory');
    const pkg = bundle(dir);
    const previous = priorDir ? bundle(priorDir) : null;
    check(pkg.version === readFileSync(join(root,'VERSION'),'utf8').trim(), 'wrong target version');
    if (/^1\.0\.0\b/.test(pkg.version)) check(previous, '0.5.x release required');
    if (previous) check(/^0\.5\.\d+$/.test(previous.version), 'prior release must be 0.5.x');
    step('disposable lab identity and original branding');
    // Require the fixture's Docker label and ID match, in addition to the public server nonce.
    execFileSync('python3', [join(root,'tests/fixture/lab.py'), 'inspect'], {stdio:'inherit'});
    const f = JSON.parse(readFileSync(join(root, 'tests/fixture/.state/fixture.json'), 'utf8'));
    const lab = await connect(f);
    const {chromium, expect} = require('playwright/test');
    const {applied, login, openLogin} = require('../visual/helpers.cjs');
    const browser = await chromium.launch({args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
    const contexts = [];
    const origin = new URL(f.baseURL).origin;
    const path = f.baseURL.slice(origin.length) || '/';
    console.log('Jellyfin ' + f.serverVersion + ', Web ' + f.webVersion +
        ', Chromium ' + browser.version() + ', path ' + path);
    async function page({cache = false} = {}) {
        const context = await browser.newContext({
            locale:'en-US', viewport:{width:1440,height:900}, reducedMotion:'reduce',
            serviceWorkers:'block'
        });
        contexts.push(context);
        // Never forward test credentials to an external origin.
        // Playwright routing disables HTTP caching. Keep the warm-reload context unrouted.
        if (!cache) await context.route('**/*', route => {
            const target = new URL(route.request().url());
            return target.origin === origin ? route.continue() : route.abort('blockedbyclient');
        });
        const p = await context.newPage();
        p.setDefaultTimeout(15000);
        return p;
    }
    async function fingerprint(target) {
        // Compare resting buttons, after any hover/focus transitions and font loading.
        await target.page().mouse.move(1, 1);
        await target.waitFor({state: 'visible'});
        return target.evaluate(async element => {
            await document.fonts.ready;
            const fields = ['color', 'backgroundColor', 'fontFamily', 'fontSize', 'borderRadius', 'borderColor'];
            let previous, stable = 0;
            for (let attempt = 0; attempt < 30; attempt++) {
                await new Promise(resolve => setTimeout(resolve, 100));
                const s = getComputedStyle(element);
                const sample = fields.map(key => s[key]);
                const moving = element.getAnimations().some(a => a.playState === 'running');
                stable = !moving && previous && sample.every((v, i) => v === previous[i]) ? stable + 1 : 0;
                if (stable >= 3) return sample;
                previous = sample;
            }
            throw new Error('Button styles did not settle');
        });
    }
    const cssField = '#brandingPage textarea[name=CustomCss]';
    const adminSave = '#brandingPage button[type=submit]';
    const signIn = '#loginPage button[type=submit]';
    let admin, member;
    // Web 12.4 persists branding queries for 60 seconds across page reloads.
    // Advance only Date in the isolated browser. Keep normal timers, HTTP cache
    // and IndexedDB active, and require the actual server to deliver the update.
    const dates = new WeakMap();
    async function reloadBranding(target) {
        const time = Math.max(Date.now(), dates.get(target) || 0) + 65000;
        dates.set(target, time);
        await target.clock.setFixedTime(new Date(time));
        const [response] = await Promise.all([
            target.waitForResponse(r => /\/branding\/configuration$/i.test(new URL(r.url()).pathname)
                && r.request().method() === 'GET' && r.ok()),
            target.reload()
        ]);
        const config = await response.json();
        const saved = await lab.getBrand();
        check(config.CustomCss === saved.CustomCss, 'stale server CSS after cache expiry');
    }
    async function dashboard() {
        await admin.goto(f.baseURL + '/web/#/dashboard/branding');
        await reloadBranding(admin);
        await admin.locator(cssField).waitFor();
        await applied(admin, '');
        await expect(admin.locator(adminSave)).toBeEnabled();
        check(!await admin.evaluate(() =>
            [...document.querySelectorAll('style')].some(s => s.textContent.includes('--mf-version'))),
        'theme stylesheet leaked into dashboard');
        return fingerprint(admin.locator(adminSave));
    }
    async function change(css, disclaimer) {
        await admin.locator(cssField).fill(css);
        await admin.locator('#brandingPage textarea[name=LoginDisclaimer]').fill(disclaimer);
        await Promise.all([
            admin.waitForResponse(r => /\/system\/configuration\/branding$/i.test(new URL(r.url()).pathname)
                && r.request().method() === 'POST' && r.ok()),
            admin.locator(adminSave).click()
        ]);
        await expect(admin.locator('#brandingPage [role=alert]')).toContainText('Settings saved');
        const value = await lab.getBrand();
        check(value.CustomCss === css && value.LoginDisclaimer === disclaimer, 'dashboard write did not persist');
        await applied(admin, '');
    }
    async function userField(css, disable) {
        await member.goto(f.baseURL + '/web/#/mypreferencesdisplay?userId=' + f.user.id);
        const field = member.locator('#displayPreferencesPage textarea[name=customCss]');
        const toggle = member.locator('#displayPreferencesPage input[name=disableCustomCss]');
        await field.fill(css);
        await toggle.setChecked(disable);
        await member.locator('#displayPreferencesPage button[type=submit]').click();
        await member.getByText('Settings saved.', {exact:true}).first().waitFor();
        await member.reload();
        await expect(field).toHaveValue(css);
        check(await toggle.isChecked() === disable, 'server CSS toggle did not persist');
    }
    async function signedOut(version, branded = false, injection) {
        const p = await page();
        try {
            if (injection) await injection(p);
            await openLogin(p, f);
            await applied(p, version);
            await expect(p.locator(signIn)).toBeVisible();
            await expect(p.locator(signIn)).toBeEnabled();
            await p.locator(signIn).click({trial:true});
            if (branded) {
                for (const line of greeting) await expect(p.locator('#loginPage .loginDisclaimer')).toContainText(line);
            }
            await p.locator('#txtManualName').focus();
            return await fingerprint(p.locator(signIn));
        } finally {
            await p.context().close();
        }
    }
    const home = () => member.locator('.card:visible, a[href*="topParentId="]:visible').first().waitFor();
    async function refresh(version) {
        await reloadBranding(member);
        await home();
        await applied(member, version);
    }

    try {
        step('stock Dark, signed-out and administrator reference styles');
        const stock = await signedOut('');
        admin = await page();
        await login(admin, f, f.admin);
        const originalDashboard = await dashboard();
        member = await page({cache:true});
        await login(member, f);
        await applied(member, '');
        step('clean copy-and-paste installation without optional assets');
        const originalMessage = lab.before.LoginDisclaimer || '';
        await change(pkg.css, originalMessage);
        // Inspect the immediate warm reload as well. A new context must see the theme right away.
        await member.reload();
        await home();
        const immediate = await member.evaluate(() =>
            getComputedStyle(document.documentElement).getPropertyValue('--mf-version').trim().replace(/['"]/g, ''));
        check(immediate === '' || immediate === pkg.version, 'unexpected warm-cache theme version');
        console.log('Immediate warm reload', immediate ? 'updated' : 'pending branding refresh');
        await refresh(pkg.version);
        const themed = await signedOut(pkg.version);
        if (pkg.hasLogin) check(!isDeepStrictEqual(stock, themed), 'sign-in control did not change');
        check(isDeepStrictEqual(originalDashboard, await dashboard()), 'administrator styles changed');

        step('per-user CSS opt-out, override, removal and server fallback');
        await userField('', true);
        await applied(member, '');
        await userField(pkg.css, true);
        await applied(member, pkg.version);
        await userField('', false);
        await applied(member, pkg.version);
        check((await lab.getBrand()).CustomCss === pkg.css, 'personal settings changed server CSS');
        await member.goto(f.baseURL + '/web/#/home');
        await refresh(pkg.version);

        if (pkg.hasLogin) {
            step('server splash, library artwork and login message');
            await lab.installArt(pkg);
            await change(pkg.css, greeting.join('\n\n'));
            await signedOut(pkg.version, true);

            step('versioned artwork at the same origin');
            const folder = f.baseURL + '/themes/' + pkg.version + '/';
            function options(prefix) {
                return ':root:root{--mf-storefront:url("' + prefix + 'storefront.jpg");' +
                    '--mf-wordmark:url("' + prefix + 'wordmark.svg")}';
            }
            await change(pkg.css + '\n' + options(folder), greeting.join('\n\n'));
            const served = new Set();
            await signedOut(pkg.version, true, p => p.route(folder + '**', route => {
                const name = route.request().url().slice(folder.length);
                if (!['wordmark.svg','storefront.jpg'].includes(name)) return route.abort();
                served.add(name);
                return route.fulfill(name === 'wordmark.svg' ?
                    {contentType:'image/svg+xml', body:pkg.file('assets/brand/wordmark.svg')} :
                    {contentType:'image/jpeg', body:pkg.file('assets/backgrounds/storefront.jpg')});
            }));
            check(served.size === 2, 'optional artwork was not requested');
            step('missing optional versioned artwork and restrictive image policy');
            const missing = f.baseURL + '/themes/' + pkg.version + '/missing/';
            await change(pkg.css + '\n' + options(missing), greeting.join('\n\n'));
            const hits = new Set();
            const fallback = await signedOut(pkg.version, true, p => p.route(missing + '**', route => {
                hits.add(route.request().url());
                return route.fulfill({status:404, body:''});
            }));
            check(hits.size === 2 && isDeepStrictEqual(themed, fallback), 'missing artwork fallback failed');
            await change(pkg.css, greeting.join('\n\n'));
            let policySeen = false;
            await signedOut(pkg.version, true, p => p.route('**/web/', async route => {
                const res = await route.fetch({maxRedirects:0});
                policySeen = true;
                await route.fulfill({response:res, headers:{...res.headers(),
                    'content-security-policy':"img-src 'self'; font-src 'self'"}});
            }));
            check(policySeen, 'restricted image policy was not exercised');
        }

        if (previous) {
            step('upgrade, downgrade and reinstallation from verified archives');
            for (const build of [previous, pkg, previous, pkg]) {
                await change(build.css, greeting.join('\n\n'));
                await refresh(build.version);
                await signedOut(build.version, true);
                check(isDeepStrictEqual(originalDashboard, await dashboard()), 'admin recovery failed');
            }
            if (pkg.version === '1.0.0-rc.3') {
                step('restore the pinned rc.2 stylesheet, then reapply rc.3');
                const rollback = execFileSync('git', ['show',
                    'df652dd58d8981c1a109ce191670d0d8195b6889:dist/moviefone.css'
                ], {cwd:root, encoding:'utf8'});
                check(createHash('sha256').update(rollback).digest('hex') ===
                    '5bf2e6032d347ae6e6c2a5b8b78ec2062a2fa0dfdf29731e24f0a1bc21a195f9', 'rc.2 bytes mismatch');
                for (const build of [{version:'1.0.0-rc.2', css:rollback}, pkg]) {
                    await change(build.css, greeting.join('\n\n'));
                    await refresh(build.version);
                    await signedOut(build.version, true);
                    check(isDeepStrictEqual(originalDashboard, await dashboard()), 'candidate rollback failed');
                }
            }
        } else {
            step('pre-stable CSS reinstallation');
            await change('', originalMessage);
            await refresh('');
            await change(pkg.css, originalMessage);
            await refresh(pkg.version);
        }
        step('removal, original splash, message and library artwork');
        await change('', originalMessage);
        await lab.restore();
        await refresh('');
        step('reinstatement and recovery of a pre-existing third-party CSS setting');
        const originalCSS = ':root { --lab-original: restored; }';
        const old = {...lab.before, CustomCss:originalCSS};
        await lab.setBrand(old);
        await refresh('');
        const originalMarker = () => member.evaluate(() =>
            getComputedStyle(document.documentElement).getPropertyValue('--lab-original').trim());
        await expect.poll(originalMarker).toBe('restored');
        await dashboard();
        await change(pkg.css, originalMessage);
        await refresh(pkg.version);
        await expect.poll(originalMarker).toBe('');
        await change(originalCSS, originalMessage);
        await refresh('');
        await expect.poll(originalMarker).toBe('restored');
        await lab.restore();
        await refresh('');
        await expect.poll(originalMarker).toBe('');
        check(isDeepStrictEqual(stock, await signedOut('')), 'stock sign-in appearance did not return');
        check(isDeepStrictEqual(originalDashboard, await dashboard()), 'stock admin appearance did not return');
        check(!(await admin.locator(cssField).inputValue()), 'admin recovery field is not empty');
    } finally {
        // Local CSS is browser-profile specific. Discard all browser profiles before returning.
        try {
            await Promise.all(contexts.map(c => c.close()));
            await browser.close();
        } finally {
            await lab.restore();
        }
    }
    console.log('PASS packaged lifecycle ' + pkg.version);
}
main().catch(error => {
    // Playwright errors can include form values, tokens or API paths. Never log the raw exception.
    const frames = [...String(error.stack || '').matchAll(/tests\/(?:lifecycle|visual)\/[a-z-]+\.cjs:\d+:\d+/g)];
    const locations = frames.slice(0, 4).map(match => match[0]).join(' <- ');
    console.error('FAIL ' + phase + ' (' + error.name + '). ' + locations);
    process.exitCode = 1;
});
