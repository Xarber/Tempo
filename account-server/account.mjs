// SPDX-License-Identifier: AGPL-3.0-only
import { createServer } from 'node:http';
import { opaqueId } from './store.mjs';
import { accountProfile, profilePicture } from './profile.mjs';
import { readSmallJson, recordsFor, validatedPreferences } from './preferences.mjs';

const signIn = '__Host-tempo-login';
const session = '__Host-tempo-account';
const settings = '/focus?section=settings';
const idle = 14 * 24 * 60 * 60 * 1000;

function readCookie(request, name) {
    const prefix = name + '=';
    const value = request.headers.cookie?.split(';').map((part) => part.trim())
        .find((part) => part.startsWith(prefix))?.slice(prefix.length);
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}

function cookie(name, value, seconds) {
    return `${name}=${value}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`;
}

function expiry(tokens) {
    if (!tokens.access_token || !Number.isFinite(tokens.expires_in) || tokens.expires_in <= 0) {
        throw new Error('Invalid token lifetime');
    }
    return Date.now() + Math.min(tokens.expires_in, 600) * 1000;
}

export function accountServer({ origin, provider, store, clientId, userRecords = recordsFor }) {
    const starts = new Map();
    const refreshing = new Map();
    let nextCleanup = 0;
    async function renew(id, current) {
        if (!current.refreshToken || (current.accessToken && current.accessExpires > Date.now() + 60_000)) return current;
        if (!refreshing.has(id)) {
            const pending = (async () => {
                try {
                    const client = await provider();
                    const tokens = await client.refresh(current.refreshToken);
                    if (!tokens.refresh_token) throw new Error('Missing replacement refresh token');
                    const next = {
                        ...current,
                        accessExpires: expiry(tokens),
                        accessToken: tokens.access_token,
                        refreshToken: tokens.refresh_token,
                    };
                    return store.update(id, next, Date.now() + idle) ? next : undefined;
                } catch {
                    // A consumed refresh token must never be retried after an uncertain response.
                    store.remove(id);
                    return undefined;
                }
            })().finally(() => refreshing.delete(id));
            refreshing.set(id, pending);
        }
        return refreshing.get(id);
    }

    return createServer(async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        const send = (status, data) => {
            res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'});
            res.end(JSON.stringify(data));
        };
        const redirect = (url, cookies = []) => {
            res.writeHead(303, { Location: String(url), 'Set-Cookie': cookies });
            res.end();
        };
        try {
            const url = new URL(req.url, origin);
            if (url.origin !== origin || !req.url.startsWith('/')) return send(400, { error: 'invalid_request' });
            const now = Date.now();
            if (now >= nextCleanup) {
                store.prune();
                starts.clear();
                nextCleanup = now + 60_000;
            }
            const loginId = readCookie(req, signIn);
            const sessionId = readCookie(req, session);
            if (['POST', 'PUT', 'DELETE'].includes(req.method) && req.headers.origin !== origin) {
                return send(403, { error: 'invalid_origin' });
            }

            switch (req.method + ' ' + url.pathname) {
                case 'GET /api/account/health':
                    return send(200, { status: 'ok' });
                case 'POST /api/account/start':
                case 'POST /api/account/start-sync': {
                    const sync = url.pathname.endsWith('/start-sync');
                    if (sync && (!sessionId || !store.read(sessionId))) return redirect(settings + '&account=retry');
                    const peer = req.headers['x-tempo-address'] || req.socket.remoteAddress;
                    const count = starts.get(peer) || 0;
                    if (count >= 12 || starts.size >= 3000) return redirect(settings + '&account=retry');
                    starts.set(peer, count + 1);
                    const client = await provider(sync);
                    const { url: authorization, transaction } = await client.begin();
                    if (loginId) store.remove(loginId);
                    const id = opaqueId();
                    store.insert(id, { ...transaction, sync }, transaction.expiresAt);
                    return redirect(authorization, [cookie(signIn, id, 600)]);
                }
                case 'GET /api/account/callback': {
                    const transaction = loginId && store.read(loginId);
                    if (!transaction || url.searchParams.get('state') !== transaction.state) {
                        return redirect(settings + '&account=retry');
                    }
                    const consumed = store.take(loginId);
                    const clearLogin = cookie(signIn, '', 0);
                    if (!consumed || url.searchParams.has('error')) {
                        return redirect(settings + '&account=cancelled', [clearLogin]);
                    }
                    try {
                        const client = await provider(consumed.sync);
                        const { tokens, identity } = await client.complete(url, consumed);
                        const claims = tokens.claims();
                        if (!identity?.sub || identity.sub !== claims?.sub) throw new Error('Invalid subject');
                        if (consumed.sync && (!sessionId || store.read(sessionId)?.subject !== claims.sub)) {
                            throw new Error('Unexpected account for sync consent');
                        }
                        const sync = tokens.scope?.split(' ').includes('app_data') ?? false;
                        const accessExpires = expiry(tokens);
                        const refreshToken = tokens.refresh_token;
                        const remaining = refreshToken ? idle : accessExpires - Date.now();
                        const id = opaqueId();
                        store.insert(id, {
                            subject: claims.sub,
                            issuer: claims.iss,
                            accessToken: tokens.access_token,
                            sync,
                            accessExpires,
                            refreshToken,
                        }, Date.now() + remaining);
                        if (sessionId) store.remove(sessionId);
                        return redirect(settings, [clearLogin, cookie(session, id, Math.ceil(remaining / 1000))]);
                    } catch {
                        return redirect(settings + '&account=retry', [clearLogin]);
                    }
                }
                case 'GET /api/account/picture':
                case 'GET /api/account/session': {
                    const picture = url.pathname.endsWith('/picture');
                    const signedOut = () => picture ? send(404, { error: 'picture_unavailable' }) : send(200, { account: null });
                    const current = sessionId && store.read(sessionId);
                    if (!current) return signedOut();
                    const active = await renew(sessionId, current);
                    if (!active?.accessToken || active.accessExpires <= Date.now() || !store.read(sessionId)) return signedOut();
                    const client = await provider();
                    const identity = await client.userInfo(active.accessToken, active.subject);
                    if (identity.sub !== active.subject || !store.read(sessionId)) return signedOut();
                    if (active !== current) res.setHeader('Set-Cookie', cookie(session, sessionId, idle / 1000));
                    if (!picture) return send(200, { account: accountProfile(identity), clientId, sync: active.sync === true });
                    const destination = profilePicture(identity.picture);
                    if (!destination) return signedOut();
                    const upstream = await fetch(destination, {
                        headers: { Authorization: 'Bearer ' + active.accessToken },
                        redirect: 'error',
                        signal: AbortSignal.timeout(5000),
                    });
                    if (!upstream.ok || upstream.headers.get('content-type')?.split(';')[0] !== 'image/jpeg' || !upstream.body) return signedOut();
                    const reader = upstream.body.getReader();
                    const chunks = [];
                    let size = 0;
                    while (true) {
                        const { value, done } = await reader.read();
                        if (done) break;
                        size += value.byteLength;
                        if (size > 2_000_000) {
                            await reader.cancel();
                            return signedOut();
                        }
                        chunks.push(value);
                    }
                    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
                    return res.end(Buffer.concat(chunks));
                }
                case 'GET /api/account/preferences':
                case 'PUT /api/account/preferences':
                case 'DELETE /api/account/preferences': {
                    const current = sessionId && store.read(sessionId);
                    if (!current) return send(401, { error: 'sign_in_required' });
                    if (!current.sync) return send(403, { error: 'consent_required' });
                    const active = await renew(sessionId, current);
                    if (!active?.accessToken || active.accessExpires <= Date.now() ||
                        !store.read(sessionId)) return send(401, { error: 'sign_in_required' });
                    const records = userRecords(clientId, active.accessToken);
                    try {
                        if (req.method === 'GET') {
                            const record = await records.get('preferences', 'timer');
                            const preferences = validatedPreferences(record.data);
                            if (!preferences || !Number.isSafeInteger(record.revision)) return send(502, { error: 'invalid_record' });
                            return send(200, { preferences, revision: record.revision });
                        }
                        const body = await readSmallJson(req);
                        if (!Number.isSafeInteger(body?.revision) || body.revision < 0) return send(400, { error: 'invalid_revision' });
                        if (req.method === 'DELETE') {
                            if (body.revision < 1) return send(400, { error: 'invalid_revision' });
                            await records.delete('preferences', 'timer', { revision: body.revision });
                            return send(200, { removed: true });
                        }
                        const data = validatedPreferences(body.preferences);
                        if (!data) return send(400, { error: 'invalid_preferences' });
                        const record = await records.put('preferences', 'timer', { public: false, data }, { revision: body.revision });
                        return send(200, { preferences: data, revision: record.revision });
                    } catch (error) {
                        if (error.status === 404 && req.method === 'GET') return send(200, { preferences: null, revision: 0 });
                        if ([409, 412, 428].includes(error.status)) return send(409, { error: 'revision_conflict' });
                        if ([401, 403].includes(error.status)) return send(403, { error: 'consent_required' });
                        throw error;
                    }
                }
                case 'POST /api/account/sign-out':
                    if (sessionId) store.remove(sessionId);
                    if (loginId) store.remove(loginId);
                    return redirect(settings, [cookie(session, '', 0), cookie(signIn, '', 0)]);
                default:
                    return send(404, { error: 'not_found' });
            }
        } catch {
            if (req.method === 'POST' && ['/api/account/start', '/api/account/start-sync'].includes(req.url)) {
                return redirect(settings + '&account=retry');
            }
            return send(503, { error: 'account_unavailable' });
        }
    });
}
