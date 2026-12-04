# Synchronization status

Cross-device transfer is pending. Web account sign-in is independent of the offline timer. SQLite is local storage, not synchronization. Export/import is explicit data portability, not live cross-device control.

Future service must use authenticated devices, secure credential storage, idempotency keys, version preconditions and deterministic conflicts. Preserve distinct offline completed work. A shared session should have one authoritative history ID and an audit trail. Prefer local trusted-peer transport where practical; use optional server coordination only when needed. Do not publish a backend that lacks authentication or pretend sample endpoints are secure synchronization.

## X-Center ID settings sync

The planned integration is opt-in. The timer, local storage, and exports remain
available without an account. Tempo needs the same account on different devices
to retrieve that person's private preferences. It does not need to administer the
account, read other apps' data, or share Tempo records with other users.

Web sign-in requests `openid profile offline_access` with
S256 PKCE. The provider owns the **Stay signed in** choice. Request it by default
and accept a short session when the user declines it or no refresh token is
returned. Request `app_data` separately when the user opts in to settings sync. Store confidential web credentials and provider tokens server-side,
serialize refresh rotation, and end the product session on sign-out or lost
access. Native clients require OS-backed credentials and an approved app link
or the SDK's supported backend handoff.

On 2026-12-01 live issuer discovery advertised those scopes and the refresh grant.
Signed-out `/me` returned 401. Account overview, linked apps and profile-visibility
endpoints returned 403. Those management APIs use separate administrative grants
and are outside Tempo's settings-sync scope. See the [provider account API guide](https://github.com/Xarber/xcenter-id-sdk/blob/main/docs/ACCOUNT_AND_PEER_APIS.md).

Use a private per-user record with revision preconditions. Start with focus and
break durations, cycle size, daily focus goal and timer presentation. Keep cycle
progress, sessions, intentions, projects, tasks and reflections local. Keep
permission and distraction settings device-local. Before the first merge,
explicitly offer the existing local or remote settings. Later changes should
merge against the last synced revision and surface conflicting edits. Test
callback activation, passkey and external FIDO2 sign-in, scope consent, renewal,
revision conflicts, account switching, revocation and removal of the remote record.

Private record revisions can prevent lost updates to a settings record. They do
not by themselves provide a timer coordinator with authoritative transitions,
idempotent commands and unique history. Running-session controls remain pending
a design and verified service guarantees for those operations.
