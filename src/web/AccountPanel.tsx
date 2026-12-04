// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect, useState } from 'react';
import { Icon } from './icons';

type Account = { name: string };
type Session = Account | null | 'loading' | 'unavailable';

export default function AccountPanel() {
    const [session, setSession] = useState<Session>('loading');
    const [notice, setNotice] = useState<string>();
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const url = new URL(location.href);
        const result = url.searchParams.get('account');
        if (result === 'cancelled' || result === 'retry') {
            setNotice(result === 'cancelled'
                ? 'Sign-in was cancelled.'
                : 'Sign-in didn’t finish. Please try again.');
            url.searchParams.delete('account');
            history.replaceState(history.state, '', url.href);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        const check = () => {
            void fetch('/api/account/session', {
                cache: 'no-store',
                signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
            }).then(async (response) => {
                if (!response.ok) throw new Error();
                const data = await response.json() as { account: Account | null };
                if (data.account !== null && typeof data.account?.name !== 'string') throw new Error();
                if (!controller.signal.aborted) setSession(data.account);
            }).catch(() => {
                if (!controller.signal.aborted) setSession('unavailable');
            });
        };
        check();
        const onVisible = () => {
            if (document.visibilityState === 'visible') check();
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            controller.abort();
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [attempt]);

    return (
        <section className="panel" aria-labelledby="account-heading">
            <h2 id="account-heading"><Icon name="shield" /> X-Center ID</h2>
            <p>Your timer, history and projects are stored on this device.</p>
            {notice && <p role="status">{notice}</p>}
            {session === 'loading' && <p role="status">Checking your account…</p>}
            {session === 'unavailable' && (
                <>
                    <p role="status">Sign-in is unavailable right now.</p>
                    <button onClick={() => {
                        setSession('loading');
                        setAttempt((value) => value + 1);
                    }}>Retry</button>
                </>
            )}
            {session === null && (
                <form method="post" action="/api/account/start">
                    <button type="submit" className="button">Sign in with X-Center ID <Icon name="arrow" size={17} /></button>
                </form>
            )}
            {session && typeof session === 'object' && (
                <>
                    <p>Signed in as <strong>{session.name}</strong></p>
                    <p><a href="https://id.xcenter.it/">Manage account &amp; data</a></p>
                    <form method="post" action="/api/account/sign-out">
                        <button type="submit">Sign out</button>
                    </form>
                </>
            )}
        </section>
    );
}
