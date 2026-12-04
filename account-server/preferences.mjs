// SPDX-License-Identifier: AGPL-3.0-only
import { createUserClient } from '@xcenter-id/server';

export function validatedPreferences(value) {
    if (!value || typeof value !== 'object' || typeof value.digital !== 'boolean') return;
    const { focus, shortBreak, longBreak, cycleCount, dailyGoal, digital } = value;
    if (![focus, shortBreak, longBreak, cycleCount, dailyGoal].every(
        (number) => Number.isFinite(number) && number >= 1 && number <= 1440,
    )) return;
    return { focus, shortBreak, longBreak, cycleCount, dailyGoal, digital };
}

export function recordsFor(clientId, accessToken) {
    return createUserClient({ clientId, getAccessToken: () => accessToken }).records;
}

export async function readSmallJson(request) {
    let size = 0;
    const chunks = [];
    for await (const chunk of request) {
        size += chunk.length;
        if (size > 2048) return;
        chunks.push(chunk);
    }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {}
}
