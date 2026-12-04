// SPDX-License-Identifier: AGPL-3.0-only
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export const opaqueId = () => randomBytes(32).toString('base64url');

export function openStore(filename, key) {
    if (key.length !== 32) throw new Error('Invalid account storage key');
    const db = new DatabaseSync(filename);
    db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA secure_delete = ON;
        CREATE TABLE IF NOT EXISTS account_records (
            id TEXT PRIMARY KEY, expires INTEGER NOT NULL, payload TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS account_expiry ON account_records(expires);
    `);
    const digest = (id) => createHash('sha256').update(id).digest('hex');
    const encode = (id, value) => {
        const iv = randomBytes(12);
        const cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(id));
        const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
        return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url');
    };
    const decode = (id, row) => {
        if (!row) return undefined;
        const bytes = Buffer.from(row.payload, 'base64url');
        const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
            .setAAD(Buffer.from(id))
            .setAuthTag(bytes.subarray(12, 28));
        return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]));
    };
    const insert = db.prepare('INSERT INTO account_records VALUES (?, ?, ?)');
    const update = db.prepare('UPDATE account_records SET expires = ?, payload = ? WHERE id = ? AND expires > ?');
    const read = db.prepare('SELECT payload FROM account_records WHERE id = ? AND expires > ?');
    const take = db.prepare('DELETE FROM account_records WHERE id = ? AND expires > ? RETURNING payload');
    const remove = db.prepare('DELETE FROM account_records WHERE id = ?');
    const prune = db.prepare('DELETE FROM account_records WHERE expires <= ?');
    return {
        insert(id, value, expires) {
            insert.run(digest(id), expires, encode(id, value));
        },
        update(id, value, expires) {
            return update.run(expires, encode(id, value), digest(id), Date.now()).changes === 1;
        },
        read: (id) => decode(id, read.get(digest(id), Date.now())),
        take: (id) => decode(id, take.get(digest(id), Date.now())),
        remove: (id) => remove.run(digest(id)),
        prune: () => prune.run(Date.now()),
        close: () => db.close(),
    };
}
