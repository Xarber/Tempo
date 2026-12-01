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
