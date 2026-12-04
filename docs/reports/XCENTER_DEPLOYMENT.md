# X-Center deployment — 2026-11-14

Tempo Web 0.1.0 is publicly served at https://tempo.xcenter.it from commit
`ccb8fd36bba6e352d7d2ff34812f62cb32f20197`. The appliance serves a versioned
static directory through Nginx and its existing wildcard TLS certificate.
All user records stay in browser storage. No dedicated API, database or sync
service is required.

Public HTTPS returned the expected commit on /version.json and HTTP 200
for the root, /focus, manifest and service worker with appropriate content
types. In the live browser, the focus workspace and Settings rendered.
The QA query did not enable QA mode, and Settings exposed no Developer Ideas
unlock or server address field. The earlier loopback test exercised timer,
history and offline behavior. Production browser interaction was limited
to workspace navigation and Settings to avoid writing sample sessions.

Local verification passed four web tests, 29 Swift tests and the macOS
development bundle build. GitHub Actions succeeded for
[all four mobile packaging jobs](https://github.com/Xarber/Tempo/actions/runs/43507029286)
and [web, browser-policy and macOS validation](https://github.com/Xarber/Tempo/actions/runs/43507029311).
The Android builds and device IPA are unsigned. Simulator and physical-device
runtime tests, signing and store distribution remain pending.

This was the first Tempo deployment. The staged release is retained. For
withdrawal or rollback, follow [deployment instructions](../DEPLOYMENT.md).

## 2026-12-01 web update

Public HTTPS serves `346bd537c3edd4e76a4a3af6a6ff6661e1b3a8fd` with
`deployment: xcenter`. The shared appliance mount had sufficient bytes and
inodes for staging. The staged export was checksum-compared with the local
export. Nginx validated and stayed running through the atomic symlink switch.

Chrome first caught a missing hydration script and stylesheet in Expo's
custom HTML document. After that was fixed, the first production candidate
`adbb49c` was rolled back to `ccb8fd3`: the service worker attempted to cache
`/_expo/.routes.json`, which Nginx correctly responds to with 403. The successful
candidate excludes hidden build output from its cache list. The previous
working web release `ccb8fd36bba6e352d7d2ff34812f62cb32f20197` remains available
under the same releases directory for rollback.

Public HTTPS returned 200 on the landing, focus deep link, manifest and
service worker. A clean Chrome profile verified first entry, Back, Skip,
replay and completion, remembered dismissal after reload, production Settings
without Developer Ideas, offline reload, and the introduction in a 667×330
viewport. The identical staged export passed a separate local test for timer
start, pause, restoration after reload, resume and finish.

Expo dependency alignment, TypeScript, six web tests, four browser extension
policy tests and seven native-host Python tests passed. The audit passed the
high-severity gate and reported three moderate findings in Expo's fingerprint
dependency chain. Native SDK 58 packages, physical-device behavior, installed
PWA behavior and X-Center ID sign-in were outside this deployment verification.

## 2026-12-04 X-Center ID sign-in

Web and the dedicated account service are deployed at commit
`b16f16cae7fb811607140ce0f64dbfd1a60f3c9a`. The service is bound to the appliance
loopback interface. Docker depends on the existing shared-storage target. The
database and protected credential file are stored on their shared mounts.
The preceding static release `346bd53` and Tempo's pre-account Nginx file were
retained for rollback.

Chrome clicked **Sign in with X-Center ID** in Settings and reached the issuer's
passkey screen. The outgoing redirect used the verified HTTPS callback,
state, nonce, S256 PKCE and consent with `offline_access`. The first smoke
assertion incorrectly expected the provider to remain on its authorization
URL after forwarding to its sign-in page. The automatic rollback worked.
The corrected smoke inspects the actual 303 response before checking the
provider sign-in screen. The exact same candidate then passed after redeploy.

Live signed-out status and service health returned 200. Cross-origin login
returned 403 and an anonymous callback returned safely to Settings. The
general onboarding and offline workspace smoke passed. The [quality
run](https://github.com/Xarber/Tempo/actions/runs/47333538973) passed, including
the mocked callback, replay, refresh, sign-out and storage lifecycle tests.
A real passkey assertion, provider-issued token exchange and live renewal
remain unverified. Mobile sign-in and settings sync are separate pending work.

## 2026-12-04 official Account Overview update

Web and the Tempo account service are live on `46bf854fa5bdedfe62b8e6d9ddbc4677789341ff`.
Both previous release targets at `b16f16c` are retained. The staged web and
service sources were checksum-compared. Nginx configuration and service health
passed. The first verification rolled back both targets because an assertion
expected the old card's heading role. The corrected browser test verifies the
official custom element. The same candidate then passed after redeployment.

Public Chrome verified the SDK sign-in button, provider passkey page, S256
callback and Stay signed in scope. It also verified onboarding, production
Settings, and offline reload. The signed-out preferences endpoint returned 401.
A separate Chrome run against the matching export with synthetic provider
responses verified the full name, username, photo, Manage account & data and
the nested Sync settings save and restore flow. Automated account tests cover
private records, stale revision rejection and consent bound to the existing
account. [Quality workflow](https://github.com/Xarber/Tempo/actions/runs/47334787472).

Real passkey completion, live photo retrieval, and an authenticated X-Center ID
settings round trip remain open. Session history, projects and tasks are still
stored on the device.
