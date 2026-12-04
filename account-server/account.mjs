// SPDX-License-Identifier: AGPL-3.0-only
import { createServer } from 'node:http';
import { opaqueId } from './store.mjs';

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

export function accountServer({ origin, provider, store }) {
    const starts = new Map();
    const refreshing = new Map();
    let nextCleanup = 0;
    async function renew(id, current) {
        if (!current.refreshToken || current.accessExpires > Date.now() + 60_000) return current;
        if (!refreshing.has(id)) {
            const pending = (async () => {
                try {
                    const client = await provider();
                    const tokens = await client.refresh(current.refreshToken);
                    if (!tokens.refresh_token) throw new Error('Missing replacement refresh token');
                    const next = {
                        ...current,
                        accessExpires: expiry(tokens),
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
            if (req.method === 'POST' && req.headers.origin !== origin) {
                return send(403, { error: 'invalid_origin' });
            }

            switch (req.method + ' ' + url.pathname) {
                case 'GET /api/account/health':
                    return send(200, { status: 'ok' });
                case 'POST /api/account/start': {
                    const peer = req.headers['x-tempo-address'] || req.socket.remoteAddress;
                    const count = starts.get(peer) || 0;
                    if (count >= 12 || starts.size >= 3000) return redirect(settings + '&account=retry');
                    starts.set(peer, count + 1);
                    const client = await provider();
                    const { url: authorization, transaction } = await client.begin();
                    if (loginId) store.remove(loginId);
                    const id = opaqueId();
                    store.insert(id, transaction, transaction.expiresAt);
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
                        const client = await provider();
                        const { tokens, identity } = await client.complete(url, consumed);
                        const claims = tokens.claims();
                        if (!identity?.sub || identity.sub !== claims?.sub) throw new Error('Invalid subject');
                        const accessExpires = expiry(tokens);
                        const refreshToken = tokens.refresh_token;
                        const remaining = refreshToken ? idle : accessExpires - Date.now();
                        const id = opaqueId();
                        store.insert(id, {
                            subject: claims.sub,
                            issuer: claims.iss,
                            name: String(identity.preferred_username || identity.name || 'X-Center ID').slice(0, 100),
                            accessExpires,
                            refreshToken,
                        }, Date.now() + remaining);
                        if (sessionId) store.remove(sessionId);
                        return redirect(settings, [clearLogin, cookie(session, id, Math.ceil(remaining / 1000))]);
                    } catch {
                        return redirect(settings + '&account=retry', [clearLogin]);
                    }
                }
                case 'GET /api/account/session': {
                    const current = sessionId && store.read(sessionId);
                    if (!current) return send(200, { account: null });
                    const active = await renew(sessionId, current);
                    if (!active || active.accessExpires <= Date.now() || !store.read(sessionId)) {
                        return send(200, { account: null });
                    }
                    if (active !== current) res.setHeader('Set-Cookie', cookie(session, sessionId, idle / 1000));
                    return send(200, { account: { name: active.name } });
                }
                case 'POST /api/account/sign-out':
                    if (sessionId) store.remove(sessionId);
                    if (loginId) store.remove(loginId);
                    return redirect(settings, [cookie(session, '', 0), cookie(signIn, '', 0)]);
                default:
                    return send(404, { error: 'not_found' });
            }
        } catch {
            if (req.method === 'POST' && req.url === '/api/account/start') {
                return redirect(settings + '&account=retry');
            }
            return send(503, { error: 'account_unavailable' });
        }
    });
}
