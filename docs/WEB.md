# Tempo Web and mobile

The root route renders the product introduction. Entering explicitly remembers the preference locally. On later visits the workspace opens directly. The logo opens the introduction with `/?about=1`. The workspace remains mounted when navigating between these two views, so drafts, the selected section, and the timer remain available. `/focus` is a direct entry point. Native mobile starts on its React Native focus screen.

Run `npm ci` and `npm run build:web`. Run `node scripts/serve-web.mjs` and open `http://127.0.0.1:4173/` for local production preview. X-Center is the planned hosting target. Its HTTPS static host must resolve extensionless paths such as `/focus` to exported HTML. Development uses `npm run web`. Use `/?qa=1` for simulated browser testing. The QA namespace and its first-entry preference are separate from real browser data.

The browser stores focus, breaks, projects, tasks, reflections, history and ideas in IndexedDB. Expo mobile uses the shared TypeScript timer and a SQLite storage adapter. The Swift desktop app retains its own storage format. There is no cross-device synchronization. Browser backup import accepts Tempo Web archives and preserves existing IDs. A browser clock discontinuity can produce an estimated recovery.

The production build generates a content-versioned service worker. On the first successful online load it prepares the offline shell. An update waits for the user before activation and reload. The landing page offers the browser's install prompt when supported, with manual browser and Add to Home Screen instructions otherwise. It looks up the latest stable Tempo release on GitHub and only lists recognized packages from that release. An unsigned Android APK, an Android App Bundle and an iOS simulator package never appear as installable downloads. The production origin requires HTTPS. Localhost can be used for testing.

The web introduction opens after the local workspace is ready and no timer is active. Finish it or choose Skip to remember your choice in the browser. Replay it from Settings. QA has its own acknowledgment and never writes ordinary onboarding state. The introduction currently uses text and icons. Platform-specific captures, screenshot rendering, native introductions and release acknowledgment are tracked in the active queue.

Mobile currently exposes timer, break, pause/resume, finish and recent sessions. The web-only project, task, analytics and Ideas screens are absent from the mobile UI. Native package and device verification are separate from browser verification.

Official references: [Expo Router SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/router/), [Expo SQLite SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/), [Expo PWA guide](https://docs.expo.dev/guides/progressive-web-apps/).

The custom Expo HTML document renders the SDK 58 server document's head and body nodes so the exported pages include their scripts and styles. The export script rejects a landing or focus page missing either. Service-worker precache excludes dot-prefixed build metadata because X-Center denies those paths.
