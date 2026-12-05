# Timo mobile

Personal productivity and digital wellbeing app: Expo SDK 58 **development build**, TypeScript,
Expo Router, Redux Toolkit with RTK Query, English and Arabic (RTL), light and dark.

Expo Go cannot run it: device monitoring lives in the local native module `modules/timo-wellbeing`.

## Run

Requirements: Node.js 22+, a running [backend](../Backend/README.md), and for Android: Android Studio
(SDK and JDK). iOS needs macOS with Xcode.

```bash
npm install
cp .env.example .env      # set EXPO_PUBLIC_API_URL if the default does not suit you
npx expo run:android      # builds and installs the development build (first run is slow)
npm start                 # later runs: only the JavaScript server
```

| Variable | Meaning |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | API base including `/api/v1`. Empty in development means the Metro machine, port 3000. Android emulator: `http://10.0.2.2:3000/api/v1`. |
| `TIMO_ALLOW_HTTP` | Set to `1` only to test a **release** build against a plain-HTTP local API. |

## Layout

```
src/app/                 routes only; each file re-exports a page
src/screens/<Page>/      locales/{en,ar}.ts, logic/, design/, tests/, one file per extracted component
src/shared/              api, offline, store, services, notifications, domain, theme, ui, i18n, ...
modules/timo-wellbeing/  Kotlin and Swift: usage monitoring and restriction
targets/                 iOS Screen Time extensions (added to Xcode by @bacons/apple-targets)
plugins/                 config plugin that copies the shared Swift engine into the extensions
e2e/                     one numbered Maestro flow per page, shared steps in e2e/shared/
```

`android/` and `ios/` are generated (`npx expo prebuild`) and never edited by hand.

## How data moves

- The server snapshot is cached on the phone. Changes are queued as operations (`shared/offline`),
  shown at once, and sent in order when the server is reachable. Refused changes are reported to the user.
- Sync runs on launch, sign in, reconnect, return to foreground, a silent push, and periodically in
  the background (the OS decides when).
- The server also pushes each reminder when it falls due. Local alarms, planned up to 14 days ahead
  (at most 60 pending), are the offline backup. Both use one identifier, so they share one entry in the
  notification list; a phone may still sound twice.
- A push also wakes a closed app, which pulls the changes and re-applies alarms and device rules.
- Device rules (limits, schedules, focus blocking) are handed to the native module from the cached data.

## Checks

```bash
npm run typecheck
npm run lint
npm test
```

### End to end

Install [Maestro](https://maestro.mobile.dev), start the backend, then install a release build
(a development build opens the dev launcher after `clearState`):

```bash
TIMO_ALLOW_HTTP=1 EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api/v1 npx expo prebuild -p android --clean
TIMO_ALLOW_HTTP=1 EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api/v1 npx expo run:android --variant release
npm run e2e                      # or: maestro test e2e/6-tasks.yaml
```

The flows have **not been run yet**. The ones that open Android system settings (4 and 5) tap labels
that differ between Android versions and may need adjusting for your device.

## Device monitoring: what each platform allows

### Android

| Permission (granted by the user in system settings) | Used for |
| --- | --- |
| Usage access | measuring app time |
| Display over other apps | covering a blocked app |
| Alarms and reminders | exact reminder times |
| Ignore battery optimisation | keeping the monitor alive |
| Notifications | reminders and limit warnings |

A foreground service checks the app in front about once a second. When a limit, schedule or focus
session forbids it, a full-screen overlay covers it, optionally offering a limited number of extra minutes.
Without the overlay permission the user only gets a notification.
Limits and schedules apply while the user has protection switched on; focus blocking works with or
without it, and the service stops itself when nothing is left to watch.

Limits of this approach:

- It is self-control, not parental control: the user can revoke permissions, force stop or uninstall.
- Some manufacturers kill background services aggressively.
- Detailed usage events are kept only for a few days; longer reports use history uploaded to the server.
- Only apps with a launcher icon are listed (`QUERY_ALL_PACKAGES` is not requested).
- Google Play requires declarations for usage access, overlay and the `specialUse` foreground service,
  and may refuse them.

### iOS

Uses FamilyControls (individual authorisation), ManagedSettings shields and DeviceActivity, with three
extensions in `targets/`.

- **Never compiled or run**: this project was developed on Windows. Treat the Swift code as untested.
- Requires an Apple Developer team (`ios.appleTeamId` in `app.json`), the Family Controls capability, the
  app group `group.com.timo.app`, and, for distribution, Apple's approval of the Family Controls entitlement.
- Apps are chosen with Apple's picker. The app receives opaque tokens: no names, no icons.
- iOS does not give the app usage minutes, so screen time totals and "time left" are not shown there.
- Monitoring intervals must be at least 15 minutes and the number of activities is capped by the system,
  so many limits with many schedules may not all be registered.

## Push notifications

The server needs credentials to push; without them only the local alarms fire.

- Android: put your Firebase `google-services.json` in this folder, rebuild, and set
  `FIREBASE_SERVICE_ACCOUNT_FILE` on the server.
- iOS: configure the APNs key on the server (`APNS_*`).

What a closed app gets:

| State | Android | iOS |
| --- | --- | --- |
| Removed from recents | reminder pushes and sync pushes arrive | reminder pushes show; silent sync pushes are not delivered |
| Force stopped in system settings | nothing until reopened | not applicable |

Some manufacturers treat "removed from recents" as a force stop. Push delivery has not been tested, as it
needs your credentials.

## Deploy

1. `npx eas-cli@latest init` (creates the EAS project).
2. Set `EXPO_PUBLIC_API_URL` (HTTPS) in the EAS `preview` and `production` environments.
3. `npx eas-cli@latest build --profile preview --platform android` for an installable APK.
4. `npx eas-cli@latest build --profile production --platform all`, then `eas-cli submit`.

Before release: change the `com.timo.app` identifiers if they are not yours (also `appGroup` in
`modules/timo-wellbeing/ios/shield/ShieldEngine.swift`), replace the generated icons if you have a brand,
write a privacy policy covering app usage data, and complete the store declarations above.

## Not included

- Password reset and email verification.
- iOS usage charts (they would need a DeviceActivityReport extension).
- Home screen widgets.
