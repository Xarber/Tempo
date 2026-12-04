// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { accountServer } from './account.mjs';
import { openStore } from './store.mjs';

const origin = 'https://tempo.xcenter.it';
const login = '/api/account/start';
const callback = '/api/account/callback';
const status = '/api/account/session';
const logout = '/api/account/sign-out';

test('requires a same-origin start, binds callback to its browser and consumes it once', async (t) => {
    const store = openStore(':memory:', randomBytes(32));
    let exchanges = 0;
    let refreshes = 0;
    const provider = async () => ({
        begin: async () => ({
            url: 'https://id.xcenter.it/authorize',
            transaction: {state: 'bound', expiresAt: Date.now() + 60_000},
        }),
        complete: async () => {
            exchanges++;
            return {
                tokens: {
                    access_token: 'issuer-access',
                    expires_in: 30,
                    refresh_token: 'issuer-refresh',
                    claims: () => ({iss: 'https://id.xcenter.it', sub: 'person-a'}),
                },
                identity: {sub: 'person-a', preferred_username: 'Tempo test'},
            };
        },
        userInfo: async () => ({ sub: 'person-a', preferred_username: 'tempo-test', given_name: 'Tempo', family_name: 'Example' }),
        refresh: async () => {
            refreshes++;
            return { access_token: 'new-access', expires_in: 600, refresh_token: 'new-refresh' };
        },
    });
    const server = accountServer({origin, provider, store}).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(() => {
        store.close();
        resolve();
    })));
    const request = (path, method = 'GET', headers = {}) => fetch(
        `http://127.0.0.1:${server.address().port}${path}`, {method, headers, redirect: 'manual'},
    );
    assert.equal((await request(login, 'POST', {origin: 'https://other.invalid'})).status, 403);
    const start = await request(login, 'POST', {origin});
    assert.equal(start.status, 303);
    const [loginCookie] = start.headers.getSetCookie();
    assert.match(loginCookie, /Secure; HttpOnly; SameSite=Lax/);
    const browser = {cookie: loginCookie.split(';')[0]};
    await request(callback + '?state=bound&code=ok');
    await request(callback + '?state=wrong&code=ok', 'GET', browser);
    assert.equal(exchanges, 0);
    const finished = await request(callback + '?state=bound&code=ok', 'GET', browser);
    const [, sessionCookie] = finished.headers.getSetCookie();
    assert.match(sessionCookie, /Max-Age=1209600/);
    const signedIn = {cookie: sessionCookie.split(';')[0]};
    await request(callback + '?state=bound&code=ok', 'GET', browser);
    assert.equal(exchanges, 1);
    const replies = await Promise.all([request(status, 'GET', signedIn), request(status, 'GET', signedIn)]);
    for (const response of replies) {
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await response.json(), {account: {givenName: 'Tempo', surname: 'Example', name: 'Tempo Example', username: 'tempo-test'}, sync: false});
    }
    assert.equal(refreshes, 1);
    assert.equal((await request(logout, 'POST', {...signedIn, origin})).status, 303);
    assert.deepEqual(await (await request(status, 'GET', signedIn)).json(), {account: null});
});

test('rejects expired records and cannot recreate a removed session during renewal', () => {
    const store = openStore(':memory:', randomBytes(32));
    try {
        store.insert('expired', {token: 'example'}, Date.now() - 10);
        assert.equal(store.take('expired'), undefined);
        store.insert('removed', {token: 'example'}, Date.now() + 60_000);
        store.remove('removed');
        assert.equal(store.update('removed', {token: 'new'}, Date.now() + 60_000), false);
    } finally { store.close(); }
});
