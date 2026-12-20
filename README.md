# Pocket Money Flow

A local-first Progressive Web App for personal finances and ride-hailing driver finances. The application UI is written in Brazilian Portuguese; source code, identifiers, tests, and project documentation are written in English.

## Current release: 0.1.0 (development MVP)

- Login-first entry screen for new or signed-out browsers, local encrypted profiles, and persistent local sessions with explicit sign-out.
- Personal income and expense tracking, search, categories, payment status, installment schedules, and finite monthly recurrence schedules.
- Credit cards, invoice dates, outstanding limits, and invoice settlement without duplicate expense records.
- Weekly/monthly/yearly reports, category breakdowns, financial calendar, and period notes.
- Optional driver module: weekly income, operating expenses, hours, kilometers, rides, goals, and unit economics.
- Encrypted daily local snapshots (seven most recent days of use), encrypted JSON export, and restore.
- In-app Portuguese help guide for PWA installation, encrypted backup export and restore, and local data protection; accessible before login as well as from Settings.
- Optional access statistics with explicit opt-in, a separate localhost administrator dashboard, and Portuguese privacy/terms screens. Supabase configuration and live integration validation are required before enabling the feature.
- Mobile-first responsive light/dark UI, web app manifest, offline asset cache, and a GitHub Pages deployment workflow.
- Optional Google Drive backup upload adapter, disabled until an OAuth web client ID is configured. Cloud authorization and upload require integration testing with a real Google account.

## Mobile-first layout

Phones use the default layout, bottom navigation, and bottom-sheet forms. At 701px, the interface progressively gains space and additional columns while retaining touch navigation. At 1024px, the desktop sidebar replaces the bottom navigation; at 1200px, the dashboard expands into two columns. Safe-area insets and 16px form fields support mobile PWA use.

## Voluntary project support

The mobile header and desktop sidebar include an optional support dialog with a public Pix key and a copy button. Contributions are made directly in the donor's banking app, for any amount. The app does not process payments, track donations, collect banking details, or restrict features. The default public address is defined in `src/components/Support.tsx`; override it using `VITE_SUPPORT_PIX_KEY` in a local environment file or GitHub Actions repository variable. Only use a key that is intended to be publicly visible.

## In-app help

The **Como usar** screen can be opened from the login page or the **Mais** settings page without modifying financial records. It explains Android and iPhone installation, recommends installing before creating a profile, and links to the official Chrome and Apple installation documentation. The guide distinguishes daily on-device snapshots from independent encrypted exports, explains how to store an export in Google Drive or iCloud Drive manually, and covers restore on a new device or in an existing profile. It warns against clearing site storage and explains the password and browser-isolation requirements. The signed-in guide provides a shortcut to backup settings, and the signed-out guide provides a shortcut to the restore form. The guide itself is bundled in the PWA and is available offline once the app shell has been cached.

## Optional access statistics and local administration

See [Access analytics setup](docs/ACCESS-ANALYTICS.md) for the dedicated Supabase configuration, consent behavior, 90-day retention policy, security boundaries, and private administrator dashboard (`npm run admin`). All financial data stays in the existing local vault. No counts are fabricated when the service is disabled or unavailable.

## Local login and browser isolation

The app opens on the login screen on a first visit or after sign-out. Select an existing local profile to unlock it, create a new profile, or restore an encrypted backup. After successful authentication, it remembers one active profile in that browser and restores the latest encrypted vault on reopening, even offline. Sign-out removes the remembered key and returns to login without deleting any financial data. Other open tabs receive a sign-out signal when BroadcastChannel is supported. Profiles and financial records are stored in the browser's IndexedDB; a different browser, browser profile, private session, or storage partition does not automatically share these records. Opening the app elsewhere does not delete the source profile.

The home and driver dashboards have an accessible mode switch, and driver mode uses its own dark palette without changing the user's personal theme preference. Monetary fields use a shared Brazilian currency mask, treating typed digits as integer cents. Forms open in a fixed modal sheet with vertical scrolling and the background page locked.

To transfer a copy, export an encrypted backup from Settings, open the app in the target browser, select Restore backup on the login screen, and enter the backup password. The restored profile is an independent copy, not a synchronized account. Keep external backups and use a consistent browser/site origin for everyday access. Automatic cross-browser synchronization requires an additional shared storage service and is outside the current local-only scope.

## Prerequisites and local development

Use Node.js 22.18+ or a newer supported LTS version and npm. From the project directory:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use a new test profile and a password of at least eight characters. The application requires a secure context for Web Crypto (localhost qualifies; other hosts must use HTTPS).

```sh
npm test
npm run build
npm run preview
```

With Google Chrome installed, run `npm run test:e2e` after building for browser regression coverage (including offline reload, encrypted storage, and mobile navigation).

The production build generates `dist/`, including a versioned service worker and asset precache. Test installation/offline behavior against `npm run preview`, not the development server. On Android, install from the browser menu. On iOS, use Safari's Share menu and Add to Home Screen.

### PWA updates

The service worker precaches the complete release before taking control, prefers the live HTML for online launches, and falls back to the matching precached app shell offline. The app checks for service worker updates on launch, when returning to the foreground, and when the network reconnects. If a newer worker takes control while the app is open, an update notification allows the user to reload after finishing their edits. No automatic reload interrupts an active form. GitHub Pages releases include the short commit identifier in Settings to identify the installed build.

Updating the app replaces its asset caches, not the IndexedDB database. Do not clear site data to force an update. If an older release remains open, close all tabs or installed app windows for the same site, reconnect, and reopen it.

## Source organization

```text
src/
  domain/         Models, calendar arithmetic, monetary calculations
  data/           IndexedDB repository, encryption, backups, Drive adapter
  components/     Brazilian Portuguese UI, feature screens and forms
  App.tsx         Session controller, navigation, serialized persistence
  main.tsx        React entry point and service worker registration
  styles.css      Responsive design system
public/          PWA manifest and icons
scripts/         Icon and service worker generators
tests/           Financial and browser regression tests
.github/         GitHub Pages deployment workflow
docs/            Architecture, scope, and rollout notes
```

## GitHub Pages setup

Create a repository named `pocket-money-flow`. Push this project to its `main` branch. In **Settings → Pages**, select **GitHub Actions** as the deployment source. The included workflow installs dependencies, runs unit tests, builds the PWA, and publishes `dist/`.

The Vite base path is relative so it works at a GitHub project subpath. Use a dedicated origin for sensitive production data where practical: projects under the same `username.github.io` origin can access origin-level IndexedDB. Keep unrelated and untrusted scripts away from that origin. The encrypted vault provides an additional layer, but cannot protect an unlocked session against malicious same-origin JavaScript.

## Google Drive (optional, configuration required)

1. In Google Cloud Console, create a project, enable the Google Drive API, and configure the OAuth consent screen.
2. Create an OAuth **Web application** client, add `http://localhost:5173`, `http://127.0.0.1:5173`, and the deployed HTTPS origin as authorized JavaScript origins as applicable. For preview, authorize the actual preview origin as well.
3. Copy `.env.example` to `.env.local` and set `VITE_GOOGLE_CLIENT_ID`. For Pages, create the repository Actions variable `VITE_GOOGLE_CLIENT_ID`.
4. Never put a client secret or refresh token in the frontend, Git repository, or build variables.
5. Open Settings, prepare the connection, then explicitly authorize Google Drive. Only the `drive.file` scope is requested. The app writes an encrypted snapshot file to the selected Google account; it updates the same day's file for the current local profile.

The token stays in memory while the Settings component is mounted. The user must reconnect when it expires or the session ends. Guaranteed unattended cloud backup, cross-session Google sign-in, automatic cloud retention, and cloud restore discovery are not implemented in this release. Download a Drive backup and import it manually to restore. No Google app installation is required on compatible browsers. Consult Google's OAuth testing/publishing requirements before sharing the integration with other users.

## Security and data recovery

- IndexedDB stores an AES-256-GCM encrypted vault. The key is derived from the local password using PBKDF2-SHA-256 (600,000 iterations and a random 128-bit salt).
- Each write uses a fresh random 96-bit IV and compares the previous encrypted record to detect conflicting writes across tabs. A non-extractable Web Crypto key is stored in a separate IndexedDB session table after successful login; no password or raw key material is saved. The additive database migration preserves existing profiles and backups.
- Profile name and identifiers, vault salt/IV, backup date, and backup file metadata are not secret. Financial records and preferences are encrypted.
- Explicit sign-out deletes the remembered key. After sign-out (or if the browser clears storage or cannot persist CryptoKey objects), unlock requires the correct password. There is no server-side password recovery. Keep your password and encrypted backups securely outside the browser's local storage.
- Persistent login prioritizes convenience over password-at-launch protection: anyone who can open the app on the trusted device can access the active profile. Same-origin scripts can use the remembered key even though they cannot export its raw material. Always sign out on shared devices; encrypted exports remain password-protected and do not contain the remembered session.
- Daily local backups are retained for seven distinct dates of use and updated after successful writes; they share the same storage risk as the local database. Export external backups regularly.
- This is an early-stage development release, not a security-audited financial system. Device compromise, malicious scripts while unlocked, and browser storage eviction remain risks.

## Next milestones

1. Validate the PWA on actual Android and iOS devices and complete accessibility checks.
2. Configure the real Google OAuth client and verify Google account identity linking, consent, upload and restore.
3. Add opt-in daily cloud backup orchestration, automatic retention, and pending backup status, respecting browser token expiry and background execution restrictions.
4. Add migration fixtures, password change, stronger import schema validation, richer category administration, and extended browser tests.
5. Evaluate a future Java/Spring Boot API and PostgreSQL synchronization without changing the domain models.

See `docs/ARCHITECTURE.md` for the design decisions and business rules.
