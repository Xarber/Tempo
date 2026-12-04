# Deployment and release

Tempo's public source repository is Xarber/Tempo. X-Center web hosting and
GitHub Actions validation artifacts are authorized. Store submissions and
distribution signing are separate. The macOS script assembles an ad-hoc signed
development bundle and records the Git commit.

The development branch is testing. Beta and main are promotion branches.
A testing push runs lightweight UADS checks without a full release build.

Public update channels, update discovery and structured release artifact manifests remain future work. Never present sources-v1.0 metadata as an app version. No hardcoded private GitHub token is permitted.

## X-Center web

Public endpoint is https://tempo.xcenter.it. Export from a clean checkout using
`EXPO_PUBLIC_TEMPO_DEPLOYMENT=xcenter npm run build:web`. This build-time
variable removes the QA mode and Developer Ideas unlock from the hosted UI.
It contains no secrets. The timer uses IndexedDB and works offline. Optional X-Center ID requires the dedicated same-origin account API described below.

Stage the export as a new directory under
`/srv/xcenter/apps/tempo/releases/<commit>`. Deploy the Nginx site from
`infra/x-center/tempo.conf` into the appliance's included
`/etc/nginx/sites-available/xcenter.d/` directory. Verify TLS compatibility and
`nginx -t`, then reload Nginx for initial provisioning. For subsequent updates
atomically switch the `/srv/xcenter/apps/tempo/current` symlink, retaining
the old target. Verify `/version.json` (uncached), `/`, `/focus`,
`/manifest.webmanifest` and `/sw.js` over public HTTPS. Switch the symlink
back to the previous release if validation fails. To withdraw a first
installation, remove only its site configuration, test and reload Nginx.

## X-Center ID web sign-in

Add `EXPO_PUBLIC_TEMPO_ACCOUNT=enabled` to the Expo web build to show **Sign in
with X-Center ID** in Settings. The service uses the verified
`https://tempo.xcenter.it/api/account/callback` redirect. Deploy
`account-server/` with its npm production dependencies on shared storage,
and place `infra/x-center/account-compose.yml` alongside the release
configuration. Use `npm ci --omit=dev --prefix account-server` with Node 24.
The vendor tarballs come from X-Center ID SDK commit
`57c4930abe34003dfb74923ec823ef6245a985ce` and are pinned by the npm lockfile.
Source and notices are available in the linked SDK repository.

Mount private JSON containing `clientId`, `clientSecret` and a separately
generated 32-byte base64url `storageKey` from
`/srv/xcenter/secrets/tempo-account/account.json`. Restrict it to the
service user and keep the parent directory private. The SQLite session
database lives under `/srv/xcenter/data/tempo-account`. Start the service
before enabling the Nginx route and the Settings feature flag. Probe
`/api/account/health` and verify the HTTPS authorization redirect before
switching the static symlink. Rollback restores the previous web release
and, if needed, the previous Tempo-only Nginx configuration.

The protected assets are the OAuth secret, refresh credentials, and each
user's account identity. Browser callbacks are bound to a single-use,
ten-minute transaction using a secure cookie, state, nonce and S256 PKCE.
The SDK validates the ID token and live UserInfo subject. Tempo returns
an opaque HttpOnly session cookie, encrypts stored credentials with AES-GCM,
and expires renewable sessions after 14 days idle. It clears the Tempo
session on sign-out. Provider-wide grant removal is available in the
X-Center ID dashboard. The timer never uploads history or settings as part
of sign-in. Service logs omit callback query strings.

## Native build artifacts

GitHub Actions validates and packages macOS, plus parallel iOS device,
iOS simulator, Android universal APK and AAB builds on beta/main. The iOS
device and Android artifacts are unsigned and need a trusted signing identity.
The macOS package is ad hoc signed. The workflows upload artifacts with version,
channel and commit metadata. Store submissions and distribution signing have
separate setup requirements.
