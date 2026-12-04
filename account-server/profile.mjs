// SPDX-License-Identifier: AGPL-3.0-only
const text = (value) => typeof value === 'string' ? value.trim().slice(0, 100) : '';
export function accountProfile(identity) {
    const givenName = text(identity.given_name ?? identity.givenName);
    const surname = text(identity.family_name ?? identity.surname);
    return {
        givenName,
        surname,
        name: [givenName, surname].filter(Boolean).join(' ') || text(identity.name),
        username: text(identity.preferred_username ?? identity.username),
        picture: profilePicture(identity.picture) ? '/api/account/picture' : undefined,
    };
}
export function profilePicture(value) {
    if (typeof value !== 'string') return;
    try {
        const url = new URL(value, 'https://id.xcenter.it');
        if (url.origin === 'https://id.xcenter.it' && !url.username && !url.password) return url;
    } catch {}
}
