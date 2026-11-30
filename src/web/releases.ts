// SPDX-License-Identifier: AGPL-3.0-only
export const repository = 'https://github.com/Xarber/Tempo';
export const releasesEndpoint = 'https://api.github.com/repos/Xarber/Tempo/releases/latest';

type Download = { platform: string; format: string; url: string; size: number };
type Release = { version: string; downloads: Download[] };

export function publishedRelease(value: unknown): Release | undefined {
    if (!value || typeof value !== 'object') return;
    const { tag_name: version, draft, prerelease, assets } = value as Record<string, unknown>;
    if (draft !== false || prerelease !== false || typeof version !== 'string' ||
        !/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) ||
        !Array.isArray(assets)) return;

    const downloads: Download[] = [];
    for (const entry of assets) {
        if (!entry || typeof entry !== 'object') continue;
        const { name, browser_download_url: url, size, state } = entry;
        if (state !== 'uploaded' || typeof name !== 'string' ||
            !/^tempo[-.][A-Za-z0-9._-]+$/i.test(name) ||
            url !== `${repository}/releases/download/${version}/${name}` ||
            !Number.isSafeInteger(size) || size <= 0) continue;
        const file = name.toLowerCase();
        if (file.endsWith('.dmg') || (file.includes('macos') && file.endsWith('.app.zip'))) {
            downloads.push({ platform: 'macOS', format: file.endsWith('.dmg') ? 'DMG' : 'ZIP', url, size });
        } else if (file.endsWith('.ipa') && !file.includes('simulator')) {
            downloads.push({ platform: 'iOS & iPadOS', format: 'IPA · requires signing', url, size });
        } else if (file.endsWith('.apk') && file.includes('universal') &&
            !/(unsigned|debug)/.test(file)) {
            downloads.push({ platform: 'Android', format: 'APK', url, size });
        }
    }
    return { version, downloads };
}
