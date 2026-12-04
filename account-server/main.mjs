// SPDX-License-Identifier: AGPL-3.0-only
import { readFileSync } from 'node:fs';
import { createXCenterOIDC } from '@xcenter-id/server';
import { openStore } from './store.mjs';
import { accountServer } from './account.mjs';

const origin = 'https://tempo.xcenter.it';
const { clientId, clientSecret, storageKey } = JSON.parse(readFileSync('/run/tempo/account.json', 'utf8'));
if (!clientId || !clientSecret || !storageKey) throw new Error('Missing account configuration');
process.umask(0o077);
const store = openStore('/data/accounts.sqlite', Buffer.from(storageKey, 'base64url'));
const connections = new Map();
function provider(sync = false) {
    if (!connections.has(sync)) connections.set(sync, createXCenterOIDC({
        file: false,
        clientId,
        clientSecret,
        redirectUri: origin + '/api/account/callback',
        scopes: ['openid', 'profile', 'offline_access', ...(sync ? ['app_data'] : [])],
    }).catch((error) => {
        connections.delete(sync);
        throw error;
    }));
    return connections.get(sync);
}
accountServer({ origin, provider, store, clientId }).listen(8080, '0.0.0.0');
