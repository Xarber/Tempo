# Active task queue

Scope comes from the request to verify builds, repair discovered failures and apply the new UADS. Process in creation order, except when a dependency or security issue needs priority.

| ID | Order | Priority | Task and dependencies | Status | Evidence and next action |
|---|---:|---|---|---|---|
| TEMPO-001 | 1 | High | Verify native CI outputs from `ccb8fd3` | Verified | Mobile run 43507029286 and macOS run 43507029311. All five archive checks and four mobile checksums passed. |
| TEMPO-002 | 2 | High | Bootstrap schema, registry, quality checks and evidence tracking | Implemented | Structural validator and local tests passed. Remote workflow execution and finer-grained requirement mapping remain open. |
| TEMPO-003 | 3 | High | Enforce persistent task reconciliation under sections 51–52 | Verified | This queue and the AGENTS.md discovery instruction are checked by the validator. |
| TEMPO-004 | 4 | High | Finish onboarding, genuine screenshot tooling and isolated sample mode | In Progress | First-run web tour, skip, persistence and Settings replay implemented. Type check passed. Browser checks, real captures, screenshot tooling, release acknowledgment and native counterparts remain. |
| TEMPO-005 | 5 | High | Finish landing downloads and PWA installation | In Progress | Added GitHub source link, PWA install prompt with manual fallback, and filtered stable downloads. Two new package-filter tests pass. GitHub latest-release endpoint returned 404. Verify browser behavior and defer installation badges until compatible releases exist. |
| TEMPO-006 | 6 | High | Finish release validation and operations compliance | Queued | Sections 40–50. Add measurable runtime gates, screenshot review and evidence automation. Publication requires authorized channels and eligible artifacts. |
| TEMPO-007 | 7 | High | Verify simulator and physical-device runtime | Blocked | This Mac lacks a working Xcode Simulator installation. Device tests require suitable hardware and signed packages. |
| TEMPO-008 | 8 | High | Remediate the dependency audit findings | Implemented | Expo 58 and React Native 0.88 dependency alignment, TypeScript and six web tests pass. npm audit passes the high gate. Three moderate findings remain in the Expo build fingerprint dependency chain. Verify the candidate in a browser and validate native packaging separately. |
| TEMPO-009 | 9 | High | Add optional X-Center ID settings sync, as requested | Queued | Use private `app_data` and request `offline_access` (Stay signed in). Live discovery and signed-out checks passed. Implement the authenticated settings flow after confirming Tempo’s exact HTTPS callback and supported renewal and revocation path. Verify consent, a settings round trip, offline reconciliation and sign-out, including a real FIDO2 key. |
| TEMPO-010 | 10 | Normal | Assess optional running-session sync via X-Center ID | Queued | Depends on TEMPO-009’s integration assessment. Check whether the service supports authoritative versioned timer updates, idempotent commands, offline conflict recovery and a single history record across devices. Record the feasibility decision before implementing cross-device controls. |
| TEMPO-011 | 11 | High | Verify X-Center ID accounts API for Tempo | Verified | Live discovery advertises app data, account scopes and refresh grants. Signed-out UserInfo returned 401 and the three account administration routes returned 403. Authenticated checks remain under TEMPO-009. |
| TEMPO-012 | 12 | High | Deploy the verified Tempo web update to X-Center | In Progress | Current deployment confirmed at `ccb8fd3`. Next verify the Expo 58 static export in Chrome, then stage it, verify upload integrity and switch the current link with rollback available. |

Production remains the X-Center release documented in reports/XCENTER_DEPLOYMENT.md. The current work adds repository infrastructure.

Resumed on 2026-12-01. The user asked to ignore weekly usage for this assignment. Under §8, independently runnable SDK, account API and host checks precede the smallest web export needed for browser and deployment validation. Native packaging and physical-device validation are separate, and sign-in remains pending TEMPO-009.
