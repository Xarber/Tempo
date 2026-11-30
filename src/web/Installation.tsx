// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { publishedRelease, releasesEndpoint, repository } from './releases';

interface InstallPrompt extends Event {
    prompt: () => Promise<unknown>;
}

export default function Installation({ visible }: { visible: boolean }) {
    const [prompt, setPrompt] = useState<InstallPrompt>();
    const [installed, setInstalled] = useState(false);
    const [release, setRelease] = useState<ReturnType<typeof publishedRelease>>();
    const [status, setStatus] = useState<'loading' | 'available' | 'unpublished' | 'unavailable'>('loading');

    useEffect(() => {
        const standalone = matchMedia('(display-mode: standalone)');
        const checkDisplay = () => setInstalled(standalone.matches ||
            (navigator as Navigator & { standalone?: boolean }).standalone === true);
        const capture = (event: Event) => {
            event.preventDefault();
            setPrompt(event as InstallPrompt);
        };
        const done = () => {
            setInstalled(true);
            setPrompt(undefined);
        };
        checkDisplay();
        standalone.addEventListener('change', checkDisplay);
        window.addEventListener('beforeinstallprompt', capture);
        window.addEventListener('appinstalled', done);
        return () => {
            standalone.removeEventListener('change', checkDisplay);
            window.removeEventListener('beforeinstallprompt', capture);
            window.removeEventListener('appinstalled', done);
        };
    }, []);

    useEffect(() => {
        if (!visible) return;
        const controller = new AbortController();
        void (async () => {
            try {
                const response = await fetch(releasesEndpoint, { signal: controller.signal });
                if (response.status === 404) {
                    setRelease(undefined);
                    setStatus('unpublished');
                    return;
                }
                if (!response.ok) throw new Error();
                const current = publishedRelease(await response.json());
                setRelease(current);
                setStatus(current?.downloads.length ? 'available' : 'unpublished');
            } catch {
                if (!controller.signal.aborted) setStatus('unavailable');
            }
        })();
        return () => controller.abort();
    }, [visible]);

    async function install() {
        const request = prompt;
        if (!request) return;
        setPrompt(undefined);
        try {
            await request.prompt();
        } catch {
            // The browser's manual installation instructions remain available.
        }
    }

    return (
        <div className="installation">
            {!installed && (prompt ? (
                <button type="button" onClick={() => void install()}>
                    <Icon name="download" size={17} /> Install Web App
                </button>
            ) : (
                <details>
                    <summary>Install Web App</summary>
                    <p>In a supported browser, use Install in the browser menu. On iPhone or iPad, choose Share, then Add to Home Screen.</p>
                </details>
            ))}
            {release?.downloads.map((download) => (
                <a className="button" key={download.url} href={download.url}>
                    <Icon name="download" size={17} /> {download.platform} · {release.version}
                    <small>{download.format} · {(download.size / 1048576).toFixed(1)} MB</small>
                </a>
            ))}
            {status === 'unpublished' && <p>Native downloads are available when a stable release is published.</p>}
            {status === 'unavailable' && (
                <p>
                    {release?.downloads.length ? 'Showing the last release checked.' : 'Download availability couldn’t be checked.'}{' '}
                    <a href={repository + '/releases'}>GitHub Releases</a>
                </p>
            )}
        </div>
    );
}
