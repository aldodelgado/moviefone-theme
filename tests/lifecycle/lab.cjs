'use strict';
// Development only. This runner has no live-server mode or configurable host.
const {execFileSync} = require('node:child_process');
const {readFileSync, readdirSync} = require('node:fs');
const {resolve, join} = require('node:path');
const {isDeepStrictEqual} = require('node:util');
const {createHash} = require('node:crypto');
const root = resolve(__dirname, '../..');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function check(condition, message) {
    if (!condition) throw new Error(message);
}

function pinnedRc2() {
    const css = execFileSync('git', ['show',
        'df652dd58d8981c1a109ce191670d0d8195b6889:dist/moviefone.css'
    ], {cwd:root, encoding:'utf8'});
    check(digest(css) === '5bf2e6032d347ae6e6c2a5b8b78ec2062a2fa0dfdf29731e24f0a1bc21a195f9',
        'rc.2 bytes mismatch');
    return {version:'1.0.0-rc.2', css};
}

// Do not extract an arbitrary release ZIP to a writable checkout.
function bundle(dir) {
    dir = resolve(dir);
    const names = readdirSync(dir).filter(n => n.endsWith('.zip'));
    const version = names.length === 1 &&
        /^moviefone-theme-(\d+\.\d+\.\d+(?:-rc\.\d+)?)\.zip$/.exec(names[0])?.[1];
    check(version, 'one versioned release ZIP required');
    execFileSync('bash', [join(root, 'scripts/release-verify.sh'), dir, version],
        {stdio: 'inherit'});
    const file = path => execFileSync('unzip', ['-p', join(dir, names[0]), path],
        {maxBuffer: 16 * 1024 * 1024});
    const css = readFileSync(join(dir, 'moviefone.css'), 'utf8');
    check(css.includes('--mf-version'), 'missing theme version property');
    const majorOrMinor = version.split('.').slice(0, 2).map(Number);
    return {version, css, file, hasLogin: majorOrMinor[0] > 0 || majorOrMinor[1] >= 2};
}
function validateTarget(f) {
    check(/^http:\/\/127\.0\.0\.1:18096(?:\/jellyfin)?$/.test(f.baseURL) &&
        /^Moviefone-lab-[a-f\d]{16}$/.test(f.serverName) &&
        [f.ids?.movies, f.ids?.tv, f.serverId, f.user?.id].every(id => /^[a-f\d-]{32,36}$/i.test(id)) &&
        /^[a-z\d-]+$/i.test(f.admin?.token || ''), 'expected a disposable Moviefone lab');
}
async function connect(f, request = fetch) {
    validateTarget(f);
    const send = async (path, headers = {}, body) => {
        const res = await request(f.baseURL + path, {
            headers, body, method: body === undefined ? 'GET' : 'POST',
            redirect: 'error', signal: AbortSignal.timeout(30000)
        });
        check(res.ok, 'lab API returned HTTP ' + res.status);
        return res;
    };
    // No credential is sent before confirming the random fixture identity.
    const info = await (await send('/System/Info/Public')).json();
    check(info.Id === f.serverId && info.ServerName === f.serverName &&
        info.Version === f.serverVersion, 'fixture identity changed');
    const auth = {Authorization: 'MediaBrowser Client="Moviefone", Device="Lab", DeviceId="theme-rehearsal", Version="1", Token="' + f.admin.token + '"'};
    const getBrand = async () => (await send('/Branding/Configuration', auth)).json();
    const setBrand = async config => {
        await send('/System/Configuration/Branding', {...auth, 'Content-Type':'application/json'}, JSON.stringify(config));
        check(isDeepStrictEqual(await getBrand(), config), 'branding did not round trip');
    };
    const locations = new Map([
        ['assets/backgrounds/storefront.jpg', '/Branding/Splashscreen'],
        ['assets/libraries/movies.png', '/Items/' + f.ids.movies + '/Images/Primary'],
        ['assets/libraries/tv-shows.png', '/Items/' + f.ids.tv + '/Images/Primary']
    ]);
    const getImage = async path => {
        const res = await send(path, {...auth, Accept:'image/png, image/jpeg'});
        const type = res.headers.get('content-type').split(';')[0];
        check(['image/png', 'image/jpeg'].includes(type), 'unexpected image type');
        return {type, bytes:Buffer.from(await res.arrayBuffer())};
    };
    const putImage = async (path, {type, bytes}) => {
        await send(path, {...auth, 'Content-Type':type}, bytes.toString('base64'));
        const result = await getImage(path);
        check(type === result.type && digest(result.bytes) === digest(bytes), 'artwork bytes changed');
    };
    const originals = new Map();
    const before = await getBrand();
    check(before.SplashscreenEnabled && !before.CustomCss, 'start with a clean fixture and stock Dark');
    for (const path of locations.values()) originals.set(path, await getImage(path));
    async function installArt(pkg) {
        for (const [asset, path] of locations) {
            const bytes = pkg.file(asset);
            check(digest(bytes) !== digest(originals.get(path).bytes), 'fixture artwork is not distinctive');
            await putImage(path, {bytes, type:asset.endsWith('.png') ? 'image/png' : 'image/jpeg'});
        }
    }
    async function restore() {
        // Attempt every restore even if one fails. Never write to a replacement container.
        const now = await (await send('/System/Info/Public')).json();
        check(now.Id === info.Id && now.ServerName === info.ServerName, 'lost the original fixture');
        let failed = 0;
        for (const [path, image] of originals) {
            try {
                if (digest((await getImage(path)).bytes) !== digest(image.bytes)) await putImage(path, image);
            } catch { failed++; }
        }
        await setBrand(before);
        check(!failed, 'one or more original images did not restore');
    }
    return {before, getBrand, setBrand, installArt, restore};
}
module.exports = {root, check, bundle, connect, validateTarget, pinnedRc2};
