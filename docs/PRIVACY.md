# Privacy

Tempo keeps the timer and productivity records local by default. No analytics telemetry, trackers, ad SDKs, hidden application monitoring, window title collection, keystroke logging or screen capture. Optional app reminders inspect foreground bundle IDs transiently after opt-in; do not store activation history.

SQLite has restricted local permissions and no application encryption. Operating-system user access controls and optional FileVault protect disk access. Optional browser integration shares only configured domains, opaque session ID and short expiry with a user-installed local extension. It does not transmit private task names or activity records.

Files exported by the user contain private data and should be stored securely. No E2EE claim is made. Optional X-Center ID sign-in processes a provider subject, display name and
renewal credential on Tempo’s X-Center backend. The browser receives a secure
session cookie. Sign-out immediately removes the Tempo session. Sessions expire
after the access token lifetime or, with Stay signed in, after 14 days idle.
Expired records are pruned on service traffic. Provider credentials and the
linked-app grant can be managed at X-Center ID. No focus history, project data
or timer settings are uploaded by sign-in.

Session deletion is recoverable soft deletion. Permanent deletion, project deletion, whole-history clearing and encrypted export are not implemented; do not claim a UI control exists for them. Developer diagnostics avoid intentions, tokens and activity logs. Developer Ideas stay local until deliberate export.

Web Account Overview reads current profile details from X-Center ID. Tempo
proxies the account's protected photo over the same site without exposing
provider tokens. The browser does not cache account API responses. An optional
separate consent grants access to the private X-Center ID timer preferences
record. Users explicitly save, restore or remove that copy from the Account
Overview. Setting up sign-in or granting storage permission does not upload
history or other workspace data.
