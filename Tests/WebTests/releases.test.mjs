// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publishedRelease, repository } from '../../src/web/releases.ts';

const release = { tag_name: 'v1.2.3', draft: false, prerelease: false };
const asset = (name, overrides = {}) => ({
    name,
    browser_download_url: `${repository}/releases/download/${release.tag_name}/${name}`,
    size: 5_000_000,
    state: 'uploaded',
    ...overrides,
});

test('lists compatible packages from the stable Tempo repository only', () => {
    const result = publishedRelease({
        ...release,
        assets: [
            asset('Tempo-macos.dmg'),
            asset('Tempo-ios-unsigned.ipa'),
            asset('Tempo-android-universal.apk'),
            asset('Tempo-android-universal-debug.apk'),
            asset('Tempo-android-universal-unsigned.apk'),
            asset('Tempo-android.aab'),
            asset('Tempo-ios-simulator.app.zip'),
            asset('Tempo-android-universal.apk', { browser_download_url: 'https://example.com/app.apk' }),
            asset('Tempo-ios-device.ipa', { state: 'new' }),
            asset('Tempo-android-arm64.apk'),
        ],
    });
    assert.equal(result.version, 'v1.2.3');
    assert.deepEqual(result.downloads.map(({ platform, format }) => [platform, format]), [
        ['macOS', 'DMG'], ['iOS & iPadOS', 'IPA · requires signing'], ['Android', 'APK'],
    ]);
});

test('ignores drafts, beta and distribution metadata when selecting stable downloads', () => {
    for (const overrides of [
        { draft: true }, { prerelease: true }, { tag_name: 'sources-v1.0' },
        { tag_name: 'v1.2.3-beta.1' }, { assets: null },
    ]) {
        assert.equal(publishedRelease({ ...release, assets: [], ...overrides }), undefined);
    }
    assert.deepEqual(publishedRelease({ ...release, assets: [] })?.downloads, []);
});
