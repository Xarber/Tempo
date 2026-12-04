// SPDX-License-Identifier: AGPL-3.0-only
import { createElement, useEffect, useRef, useState } from 'react';
import type { Settings } from '../core/tempo';
import type { TempoStore } from '../core/use-tempo';

type Profile = { name: string; username: string; picture?: string };
type AccountSession = { account: Profile | null; clientId?: string; sync?: boolean };
type AccountOverview = HTMLElement & {
    profile: Profile | null;
    signIn: () => void;
    signOut: () => void;
};
type Preferences = Omit<Settings, 'completed'>;
type Remote = { preferences: Preferences | null; revision: number };

function post(action: string) {
    const form = document.createElement('form');
    form.method = 'post';
    form.action = '/api/account/' + action;
    document.body.append(form);
    form.submit();
}

let loadOverview: Promise<CustomElementConstructor> | undefined;
function loadComponent() {
    if (!loadOverview) {
        const script = document.createElement('script');
        script.type = 'module';
        script.src = '/xcenter-id/account-overview.js';
        loadOverview = new Promise((resolve, reject) => {
            script.onload = () => resolve(customElements.get('xcenter-account-overview')!);
            script.onerror = () => {
                loadOverview = undefined;
                script.remove();
                reject(new Error('Account component unavailable'));
            };
            document.head.append(script);
        });
    }
    return loadOverview;
}

export default function AccountPanel({ store }: { store: TempoStore }) {
    const element = useRef<AccountOverview>(null);
    const [session, setSession] = useState<AccountSession>();
    const [notice, setNotice] = useState('');
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        const url = new URL(location.href);
        const result = url.searchParams.get('account');
        if (result === 'cancelled' || result === 'retry') {
            setNotice(result === 'cancelled' ? 'Sign-in was cancelled.' : 'Sign-in didn’t finish. Please try again.');
            url.searchParams.delete('account');
            history.replaceState(history.state, '', url.href);
        }
        const refresh = () => {
            void Promise.all([
                loadComponent(),
                fetch('/api/account/session', {
                    cache: 'no-store',
                    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
                }),
            ]).then(async ([, response]) => {
                if (!response.ok) throw new Error();
                const data = await response.json() as AccountSession;
                if (data.account !== null && (typeof data.account?.name !== 'string' ||
                    typeof data.account.username !== 'string')) throw new Error();
                if (!controller.signal.aborted) setSession((current) =>
                    JSON.stringify(current) === JSON.stringify(data) ? current : data,
                );
            }).catch(() => {
                if (!controller.signal.aborted) setNotice('X-Center ID is unavailable right now.');
            });
        };
        const onVisible = () => {
            if (document.visibilityState === 'visible') refresh();
        };
        refresh();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            controller.abort();
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [attempt]);

    useEffect(() => {
        if (!element.current || !session) return;
        element.current.signIn = () => post('start');
        element.current.signOut = () => post('sign-out');
        element.current.profile = session.account;
    }, [session]);

    return (
        <div>
            {notice && <p role="status">{notice}</p>}
            {session ? createElement('xcenter-account-overview', {
                ref: element,
                'client-id': session.clientId,
            }, session.account && <SyncSettings store={store} authorized={session.sync === true} />)
                : notice ? <button onClick={() => {
                    setNotice('');
                    setAttempt((value) => value + 1);
                }}>Retry</button> : <p role="status">Checking your X-Center ID account…</p>}
        </div>
    );
}

function SyncSettings({ store, authorized }: { store: TempoStore; authorized: boolean }) {
    const [remote, setRemote] = useState<Remote>();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    async function transfer(operation: 'read' | 'save' | 'restore' | 'delete') {
        setBusy(true);
        setMessage('');
        try {
            if (operation === 'restore' && remote?.preferences) {
                const preferences = remote.preferences;
                if (!await store.mutate((state) => ({
                    ...state, settings: { ...state.settings, ...preferences },
                }))) throw new Error('Couldn’t apply the saved settings.');
                setMessage('Saved settings applied on this device.');
                return;
            }
            const method = { read: 'GET', save: 'PUT', restore: 'GET', delete: 'DELETE' }[operation];
            const { focus, shortBreak, longBreak, cycleCount, dailyGoal, digital } = store.state.settings;
            const response = await fetch('/api/account/preferences', {
                method,
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: method === 'GET' ? undefined : JSON.stringify({
                    revision: remote?.revision,
                    preferences: { focus, shortBreak, longBreak, cycleCount, dailyGoal, digital },
                }),
            });
            if (response.status === 409) {
                setRemote(undefined);
                throw new Error('Another device changed the saved settings. Check the cloud copy before trying again.');
            }
            if (!response.ok) throw new Error('Couldn’t reach your X-Center ID settings.');
            const next: Remote = operation === 'delete'
                ? { preferences: null, revision: 0 }
                : await response.json();
            setRemote(next);
            setMessage(operation === 'save' ? 'Settings saved to X-Center ID.'
                : operation === 'delete' ? 'Cloud copy removed.'
                : next.preferences ? 'Saved settings are available.' : 'There are no saved settings yet.');
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Settings sync failed.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <details slot="settings">
            <summary>Sync settings</summary>
            <p>Save timer preferences to your private X-Center ID storage. This includes durations, cycle size, timer appearance and your daily goal.</p>
            <p>Session history, projects and tasks stay on this device.</p>
            {!authorized ? <form method="post" action="/api/account/start-sync">
                <button type="submit">Allow settings sync</button>
            </form> : <>
                <button disabled={busy} onClick={() => void transfer('read')}>Check cloud copy</button>
                {remote && <>
                    <button disabled={busy || !store.ready} onClick={() => {
                        if (!remote.preferences || window.confirm('Replace the settings saved on X-Center ID with this device’s settings?')) void transfer('save');
                    }}>Save this device’s settings</button>
                    {remote.preferences && <>
                        <button disabled={busy || !store.ready} onClick={() => {
                            if (window.confirm('Replace this device’s timer preferences with the saved settings?')) void transfer('restore');
                        }}>Use saved settings</button>
                        <button disabled={busy} onClick={() => {
                            if (window.confirm('Remove the saved settings from X-Center ID?')) void transfer('delete');
                        }}>Remove cloud copy</button>
                    </>}
                </>}
            </>}
            {message && <p role="status">{message}</p>}
        </details>
    );
}
