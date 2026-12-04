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
let connection;
function provider() {
    connection ??= createXCenterOIDC({
        file: false,
        clientId,
        clientSecret,
        redirectUri: origin + '/api/account/callback',
        scopes: ['openid', 'profile', 'offline_access'],
    }).catch((error) => {
        connection = undefined;
        throw error;
    });
    return connection;
}
accountServer({ origin, provider, store }).listen(8080, '0.0.0.0');
