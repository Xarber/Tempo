# Active task queue

Scope comes from the request to verify builds, repair discovered failures and apply the new UADS. Process in creation order, except when a dependency or security issue needs priority.

| ID | Order | Priority | Task and dependencies | Status | Evidence and next action |
|---|---:|---|---|---|---|
| TEMPO-001 | 1 | High | Verify native CI outputs from `ccb8fd3` | Verified | Mobile run 43507029286 and macOS run 43507029311. All five archive checks and four mobile checksums passed. |
| TEMPO-002 | 2 | High | Bootstrap schema, registry, quality checks and evidence tracking | Implemented | Structural validator and local tests passed. Remote workflow execution and finer-grained requirement mapping remain open. |
| TEMPO-003 | 3 | High | Enforce persistent task reconciliation under sections 51–52 | Verified | This queue and the AGENTS.md discovery instruction are checked by the validator. |
| TEMPO-004 | 4 | High | Finish onboarding, genuine screenshot tooling and isolated sample mode | In Progress | Desktop and short-viewport Chrome checks passed for the web tour, skip, persistence and Settings replay. Genuine captures, screenshot tooling, release acknowledgment and native counterparts remain. |
| TEMPO-005 | 5 | High | Finish landing downloads and PWA installation | In Progress | Added GitHub source link, PWA install prompt with manual fallback, and filtered stable downloads. Two new package-filter tests pass. GitHub latest-release endpoint returned 404. Production landing navigation and offline reload passed in Chrome. Browser installation confirmation, beta listings and alternative installers remain open. Badges depend on compatible published releases. |
| TEMPO-006 | 6 | High | Finish release validation and operations compliance | Queued | Sections 40–50. Add measurable runtime gates, screenshot review and evidence automation. Publication requires authorized channels and eligible artifacts. |
| TEMPO-007 | 7 | High | Verify simulator and physical-device runtime | Blocked | This Mac lacks a working Xcode Simulator installation. Device tests require suitable hardware and signed packages. |
| TEMPO-008 | 8 | High | Remediate the dependency audit findings | Implemented | Expo 58 and React Native 0.88 dependency alignment, TypeScript and six web tests pass. npm audit passes the high gate. Three moderate findings remain in the Expo build fingerprint dependency chain. Production and local Chrome passed on the SDK 58 build. Native packaging and runtime evidence remain pending. |
| TEMPO-009 | 9 | High | Add optional X-Center ID settings sync, as requested | Implemented | Manual preference save, restore and delete are deployed with TEMPO-014. Provider-backed round trip, offline reconciliation and real passkey or FIDO2 completion remain. |
| TEMPO-010 | 10 | Normal | Assess optional running-session sync via X-Center ID | Queued | Depends on TEMPO-009’s integration assessment. Check whether the service supports authoritative versioned timer updates, idempotent commands, offline conflict recovery and a single history record across devices. Record the feasibility decision before implementing cross-device controls. |
| TEMPO-011 | 11 | High | Verify X-Center ID accounts API for Tempo | Verified | Live discovery advertises app data, account scopes and refresh grants. Signed-out UserInfo returned 401 and the three account administration routes returned 403. Authenticated checks remain under TEMPO-009. |
| TEMPO-012 | 12 | High | Deploy the verified Tempo web update to X-Center | Verified | Public commit `346bd53`, with HTTPS routes, Chrome onboarding, settings and offline reload verified. Rollback `ccb8fd3` retained. See [deployment evidence](reports/XCENTER_DEPLOYMENT.md). |
| TEMPO-013 | 13 | High | Add X-Center ID sign-in in web Settings | Implemented | User prioritized sign-in and confirmed /api/account/callback. Live at `b16f16c`. Production Chrome reached issuer passkey sign-in with S256 and offline_access. Callback completion with a real account, live renewal and real FIDO2 remain unverified. See [deployment evidence](reports/XCENTER_DEPLOYMENT.md). |
| TEMPO-014 | 14 | High | Replace the web sign-in panel with the official Account Overview and open sync settings there | Implemented | Web and API deployed at `46bf854` together. Signed-out production Chrome reached passkey login and verified offline reload. Synthetic signed-in Chrome verified profile, avatar, nested sync controls, restore and save. Live provider-backed sign-in and sync still need account-holder verification. |


Production serves the Expo 58 web build documented in [deployment evidence](reports/XCENTER_DEPLOYMENT.md).

Resumed on 2026-12-01. The user asked to ignore weekly usage for this assignment. Under §8, independently runnable SDK, account API and host checks precede the smallest web export needed for browser and deployment validation. Native packaging and physical-device validation are separate, and sign-in remains pending TEMPO-009.


On 2026-12-04 the five-hour usage window reached 0% remaining (reset 18:13 CET). Checkpointed TEMPO-014 before building or changing production. Next run dedicated sync/consent tests with a mock record store and browser-test the signed-in SDK component, including profile and avatar. Then build and stage the web export and account service together. Verify the production account entry, sync controls and offline timer with rollback retained. A real passkey completion and provider-backed sync round trip still need verification.


On 2026-12-04 the five-hour usage allowance became available and TEMPO-014
resumed. Production and rollback targets are recorded in the deployment report.
Next verify with an account holder: complete X-Center ID sign-in, confirm
the live profile, grant private app data from Sync settings, and save and
restore a test settings record. Full workspace backup or sync remains separate
from the deployed timer preferences.
