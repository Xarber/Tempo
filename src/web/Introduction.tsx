// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';

const steps = [
    {
        icon: 'focus',
        title: 'Make time for what matters',
        description: 'In Focus, choose a duration and add an intention if you like. Start whenever you’re ready.',
    },
    {
        icon: 'projects',
        title: 'Give your work a place',
        description: 'Use Projects and Tasks to connect focused time with the work you care about.',
    },
    {
        icon: 'break',
        title: 'Leave room to rest',
        description: 'Take a break between sessions. In History, you can revisit your work and add a reflection.',
    },
];

export default function Introduction({ onDismiss }: { onDismiss: () => void }) {
    const [index, setIndex] = useState(0);
    const dialog = useRef<HTMLDialogElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const step = steps[index];
    const last = index === steps.length - 1;

    useEffect(() => {
        const element = dialog.current;
        element?.showModal();
        return () => element?.close();
    }, []);

    useEffect(() => {
        title.current?.focus();
    }, [index]);

    return (
        <dialog
            ref={dialog}
            className="introduction"
            aria-labelledby="introduction-title"
            aria-describedby="introduction-description"
            onCancel={(event) => {
                event.preventDefault();
                onDismiss();
            }}
        >
            <div className="introduction-inner">
                <header>
                    <img src="/tempo.svg" alt="Tempo" width="44" height="44" />
                    <button type="button" onClick={onDismiss}>Skip</button>
                </header>
                <section key={index} className="introduction-step">
                    <div className="introduction-icon"><Icon name={step.icon} size={30} /></div>
                    <p className="introduction-progress" role="status">
                        Step {index + 1} of {steps.length}
                    </p>
                    <h2 id="introduction-title" tabIndex={-1} ref={title}>{step.title}</h2>
                    <p id="introduction-description">{step.description}</p>
                </section>
                <footer>
                    {index > 0 && (
                        <button type="button" onClick={() => setIndex(index - 1)}>Back</button>
                    )}
                    <button
                        type="button"
                        className="button"
                        onClick={last ? onDismiss : () => setIndex(index + 1)}
                    >
                        {last ? 'Open Tempo' : 'Continue'}
                        <Icon name={last ? 'check' : 'arrow'} size={17} />
                    </button>
                </footer>
            </div>
        </dialog>
    );
}
