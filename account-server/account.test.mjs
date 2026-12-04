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

test('preferences require consent and stay private with provider-managed revisions', async (t) => {
    const store = openStore(':memory:', randomBytes(32));
    const valid = 'a'.repeat(43);
    const unconsented = 'b'.repeat(43);
    const expires = Date.now() + 120_000;
    store.insert(valid, { accessToken: 'account-a', accessExpires: expires, sync: true }, expires);
    store.insert(unconsented, { accessToken: 'account-b', accessExpires: expires }, expires);
    let record;
    const failure = (status) => Object.assign(new Error(), { status });
    const server = accountServer({
        origin,
        store,
        clientId: 'tempo-test',
        userRecords(clientId, token) {
            assert.equal(clientId, 'tempo-test');
            assert.equal(token, 'account-a');
            return {
                get(collection, id) {
                    assert.deepEqual([collection, id], ['preferences', 'timer']);
                    if (!record) throw failure(404);
                    return record;
                },
                put(collection, id, body, { revision }) {
                    assert.deepEqual([collection, id, body.public], ['preferences', 'timer', false]);
                    assert.equal(Object.hasOwn(body.data, 'completed'), false);
                    if (revision !== (record?.revision ?? 0)) throw failure(412);
                    record = { data: body.data, revision: revision + 1 };
                    return record;
                },
                delete(collection, id, { revision }) {
                    assert.deepEqual([collection, id], ['preferences', 'timer']);
                    if (revision !== record?.revision) throw failure(412);
                    record = undefined;
                },
            };
        },
    }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(() => {
        store.close();
        resolve();
    })));
    const request = (id, method = 'GET', body, requestOrigin = origin) => fetch(
        `http://127.0.0.1:${server.address().port}/api/account/preferences`, {
            method, body: JSON.stringify(body),
            headers: { cookie: '__Host-tempo-account=' + id, origin: requestOrigin },
        },
    );
    const preferences = { focus: 25, shortBreak: 5, longBreak: 15, cycleCount: 4, dailyGoal: 90, digital: false };
    assert.equal((await request('')).status, 401);
    assert.equal((await request(unconsented)).status, 403);
    assert.deepEqual(await (await request(valid)).json(), { preferences: null, revision: 0 });
    assert.equal((await request(valid, 'PUT', { preferences, revision: 0 }, 'https://other.invalid')).status, 403);
    assert.equal((await request(valid, 'PUT', { preferences: { ...preferences, focus: -1 }, revision: 0 })).status, 400);
    assert.deepEqual(await (await request(valid, 'PUT', { preferences: { ...preferences, completed: 8 }, revision: 0 })).json(), { preferences, revision: 1 });
    assert.equal((await request(valid, 'PUT', { preferences, revision: 0 })).status, 409);
    assert.deepEqual(await (await request(valid)).json(), { preferences, revision: 1 });
    assert.equal((await request(valid, 'DELETE', { revision: 1 })).status, 200);
    assert.deepEqual(await (await request(valid)).json(), { preferences: null, revision: 0 });
});

test('additional consent cannot replace the signed-in account', async (t) => {
    const store = openStore(':memory:', randomBytes(32));
    const sessionId = 'c'.repeat(43);
    const expires = Date.now() + 120_000;
    store.insert(sessionId, { subject: 'first', accessToken: 'existing', accessExpires: expires }, expires);
    let account = 'second';
    const server = accountServer({
        origin,
        store,
        provider: async (sync) => {
            assert.equal(sync, true);
            return {
                begin: async () => ({
                    url: 'https://id.xcenter.it/authorize',
                    transaction: {state: 'bound-sync', expiresAt: expires},
                }),
                complete: async () => ({
                    tokens: {
                        access_token: 'consented-token',
                        expires_in: 600,
                        scope: 'openid profile app_data',
                        claims: () => ({iss: 'https://id.xcenter.it', sub: account}),
                    },
                    identity: {sub: account},
                }),
            };
        },
    }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(() => {
        store.close();
        resolve();
    })));
    const root = `http://127.0.0.1:${server.address().port}`;
    async function consent() {
        const sessionCookie = '__Host-tempo-account=' + sessionId;
        const start = await fetch(root + '/api/account/start-sync', {
            method: 'POST', redirect: 'manual', headers: {origin, cookie: sessionCookie},
        });
        assert.equal(new URL(start.headers.get('location')).origin, 'https://id.xcenter.it');
        const transactionCookie = start.headers.getSetCookie()[0].split(';')[0];
        return fetch(root + callback + '?state=bound-sync&code=test', {
            redirect: 'manual', headers: {cookie: sessionCookie + '; ' + transactionCookie},
        });
    }
    assert.match((await consent()).headers.get('location'), /account=retry/);
    assert.equal(store.read(sessionId).subject, 'first');
    account = 'first';
    const granted = await consent();
    const [sessionCookie] = granted.headers.getSetCookie().filter((value) => value.startsWith('__Host-tempo-account='));
    const nextId = sessionCookie.split(';')[0].split('=')[1];
    assert.equal(store.read(nextId).sync, true);
    assert.equal(store.read(sessionId), undefined);
});
