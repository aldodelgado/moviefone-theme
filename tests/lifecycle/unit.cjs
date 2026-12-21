'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {validateTarget, connect} = require('./lab.cjs');

// No network requests or real fixture secrets in unit tests.
const fixture = {
    baseURL:'http://127.0.0.1:18096/jellyfin', serverName:'Moviefone-lab-1234567890abcdef',
    serverId:'a'.repeat(32), serverVersion:'12.4.0', ids:{movies:'b'.repeat(32), tv:'c'.repeat(32)},
    admin:{token:'synthetic'}, user:{id:'d'.repeat(32)}
};
const identity = {Id:fixture.serverId, ServerName:fixture.serverName, Version:fixture.serverVersion};

test('refuse foreign origins, route changes and non-lab profiles before connecting', () => {
    validateTarget(fixture);
    validateTarget({...fixture, baseURL:'http://127.0.0.1:18096'});
    for (const mutation of [
        {baseURL:'http://127.0.0.1:8096'}, {baseURL:'http://127.0.0.1:18096@unknown.invalid'},
        {baseURL:fixture.baseURL + '/../web'}, {serverName:'Moviefone'}, {ids:{movies:'../live'}},
        {admin:{token:'malformed"header'}}
    ]) assert.throws(() => validateTarget({...fixture, ...mutation}));
});

test('identity mismatch never sends a credential or a write', async () => {
    let calls = 0;
    await assert.rejects(connect(fixture, async (url, init) => {
        calls++;
        assert.equal(init.method, 'GET');
        assert.deepEqual(init.headers, {});
        assert.equal(init.redirect, 'error');
        return Response.json({...identity, ServerName:'not a fixture'});
    }), /identity/);
    assert.equal(calls,1);
});

function fakeServer() {
    const state = {
        identity, writes:0, images:new Map(),
        branding:{LoginDisclaimer:'Welcome', CustomCss:'', SplashscreenEnabled:true}
    };
    state.request = async (url, {body, method, headers, redirect}) => {
        assert.equal(redirect,'error');
        assert.ok(url.startsWith(fixture.baseURL + '/'));
        const path = url.slice(fixture.baseURL.length);
        if (path === '/System/Info/Public') return Response.json(state.identity);
        assert.ok(headers.Authorization);
        if (path === '/Branding/Configuration') return Response.json(state.branding);
        if (method === 'POST') {
            state.writes++;
            if (path === '/System/Configuration/Branding') state.branding = JSON.parse(body);
            else state.images.set(path, [headers['Content-Type'],Buffer.from(body,'base64')]);
            return new Response(null,{status:204});
        }
        const [type, bytes] = state.images.get(path) || ['image/png',Buffer.from('old-' + path)];
        return new Response(bytes,{headers:{'Content-Type':type}});
    };
    return state;
}
test('round trip server settings and all three original synthetic images', async () => {
    const state = fakeServer();
    const lab = await connect(fixture, state.request);
    await lab.setBrand({...lab.before, CustomCss:'body{}', LoginDisclaimer:'Test'});
    await lab.installArt({file:name => Buffer.from('new-' + name)});
    assert.equal(state.images.size,3);
    assert.equal(state.writes,4);
    await lab.restore();
    assert.equal(state.writes,8);
    assert.deepEqual(state.branding, lab.before);
    for (const [path, [type, bytes]] of state.images) {
        assert.equal(type, 'image/png');
        assert.equal(bytes.toString(), 'old-' + path);
    }
});

test('never restore settings onto a replacement server', async () => {
    const state = fakeServer();
    const lab = await connect(fixture, state.request);
    state.identity = {...identity, Id:'f'.repeat(32)};
    await assert.rejects(lab.restore(), /lost/);
    assert.equal(state.writes,0);
});
test('refuse nonempty CSS at start of the installation rehearsal', async () => {
    const state = fakeServer();
    state.branding.CustomCss = 'unexpected';
    await assert.rejects(connect(fixture, state.request), /clean fixture/);
    assert.equal(state.writes,0);
});
