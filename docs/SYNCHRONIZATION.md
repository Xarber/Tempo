# Synchronization status

Cross-device transfer is pending. Web account sign-in is independent of the offline timer. SQLite is local storage, not synchronization. Export/import is explicit data portability, not live cross-device control.

Future service must use authenticated devices, secure credential storage, idempotency keys, version preconditions and deterministic conflicts. Preserve distinct offline completed work. A shared session should have one authoritative history ID and an audit trail. Prefer local trusted-peer transport where practical; use optional server coordination only when needed. Do not publish a backend that lacks authentication or pretend sample endpoints are secure synchronization.

## X-Center ID settings sync

Web settings sync is opt-in. The timer, local storage, and exports remain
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

## Web Account Overview

The official X-Center ID web component is bundled from SDK Git revision
`57c4930abe34003dfb74923ec823ef6245a985ce` (web package 0.8.0). Its Manage
account & data dialog contains Tempo’s Sync settings. Tempo requests
`openid profile offline_access` for sign-in and checks live UserInfo before
returning name, surname, username and a same-origin protected photo URL.
The provider remains the profile source. Only session credentials are
persisted by Tempo. The photo proxy accepts bounded JPEG responses from
the configured issuer and never sends its bearer token to the browser.

The new manual controls request `app_data` separately. After consent, they
check, save, apply or remove the selected timer preferences in the private
X-Center ID `preferences/timer` record. Writes enforce the provider revision.
Local history, projects, tasks and session progress are outside this first
sync slice. Tests verify revision conflicts, consent, account binding, and local restore
with a synthetic account and cloud record. A real provider sign-in and
provider-backed settings round trip still require an account holder.

An optional full-workspace backup would use the provider's private app files
with resumable transfers instead of a single settings record. The existing
Tempo archive validator and ID-preserving merge are the restore entry points.
A backup is separate from ongoing synchronization or active session control.
