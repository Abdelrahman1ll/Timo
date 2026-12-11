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
| `TIMO_CXX_DIR` | Windows only: short folder for native build files, to stay under the 260-character path limit. Default `<drive>\tcxx`; applied at prebuild. |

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

## Parents and children

The account type is chosen when registering. A parent opens **You → My family**, creates a code and
shows its QR; a child opens **You → Connect to a parent**, scans or types it, and waits for approval.
Scanning needs the camera, so rebuild the development build after pulling this change
(`npx expo run:android`). The camera is on only while the scanner is open.

### App control (Android children)

In **My family**, tapping a child shows their apps with today's use. The parent can block an app, give it
minutes per day (different per weekday if wanted) and blocked hours, or set a daily total and hours for
the whole phone. The Parent dashboard shows the whole-phone allowance, reported use, remaining time,
expiry and the device's last app check-in. It refreshes while open and retains the last report when the
child's device is offline. A configured rule is not proof that every app is restricted: the dashboard
shows the enforcement state reported by the child device.

**What the child's phone needs:** *Usage access* and *Display over other apps*, granted in system
settings. The parent is warned when the phone last reported it cannot enforce.

**Whole-phone enforcement and uninstall protection:** on Android, the foreground monitor can enforce
limits offline. On a fully managed Device Owner device, a reached whole-phone limit also suspends
launchable apps through Android's device-policy API; the home screen, phone, settings and Timo stay
available. If Timo is not Device Owner, its overlay is only partial enforcement and can be bypassed
through system navigation or revoked permissions. A normal install or basic Device Administrator
permission cannot prevent removal. Timo reports uninstall protection as active only when Android
confirms Device Owner and `setUninstallBlocked`.

On iOS, Family Controls authorization, DeviceActivity and Managed Settings can enforce selected
app/category shields offline. Timo's `*` whole-phone rule does not select every iOS app, so the app
cannot enforce a device-wide daily limit or block all apps. Apple does not let an ordinary app prevent
its own deletion. Preventing removal requires an Apple-supervised device and an MDM removal restriction.

For development/testing, use a factory-reset or otherwise eligible, unprovisioned test device,
install the release APK, and run:

```text
adb shell dpm set-device-owner com.timo.app/expo.modules.timowellbeing.GuardAdminReceiver
```

Verify the result with `adb shell dpm list owners`, then open Timo and sign in as the child. Do not
run this on a personal device: provisioning as Device Owner is an organization-level enrollment and
may require a factory reset to undo. For deployment, an Android Enterprise EMM/MDM administrator
must provision this receiver as the Device Owner during setup. The app implements Android's
`GET_PROVISIONING_MODE` and `ADMIN_POLICY_COMPLIANCE` DPC callbacks for fully managed provisioning.
Configure the EMM to install the signed Timo package with the admin component
`com.timo.app/expo.modules.timowellbeing.GuardAdminReceiver` and select fully managed/device-owner
mode. If using Android's setup-wizard QR enrollment, the EMM must generate the provisioning QR
with its supported package download URL and checksum; do not use a QR created for ordinary app
installation. The ordinary `ACTION_ADD_DEVICE_ADMIN` prompt is not Device Owner enrollment. Timo
cannot self-enroll, reset a phone, or substitute for an EMM's managed setup. Android Enterprise's
current DPC approval rules restrict new custom DPC registrations; confirm that the selected EMM
accepts and can provision Timo before deployment.

When Device Owner is granted, Timo's admin receiver immediately applies uninstall blocking and
management restrictions, including app management, safe boot, debugging, and factory reset. At a
whole-phone limit, it asks Android to suspend launchable apps; system-essential packages may be
excluded or rejected by Android policy. The app records the packages it successfully suspended and
restores only those when the period resets or the parent changes the rule. A
parent can authorize a device-bound, five-minute release from the dashboard by entering the parent's
password; the backend verifies the password and sends the one-time grant only to that child's device.
Android requires Timo to relinquish Device Owner before the package can be removed. That release
cannot be rolled back by the app: if the child cancels Android's uninstall confirmation, protection
remains off until the device is reset and enrolled again. A recovery-level wipe can also remove
management. Android does not notify Timo when a blocked uninstall is attempted; a later protection
status report can notify the parent if management is disabled or lost.

On iOS, Family Controls and Managed Settings can shield selected apps but cannot prevent Timo itself
from being deleted. That requires supervised-device management and an MDM removal restriction.
Neither platform reports a reliable self-uninstall event to an ordinary app after it has been removed.
The backend sends a saved **device unreachable** alert after an hour without a check-in; this is not an
uninstall alert. Protection loss is reported when the app reconnects and reports changed capabilities.

### Tasks and alarms

From a child's app page, **Tasks and alarms** lets the parent assign tasks (due date and time, priority,
repeat, reminders), follow completed, pending and overdue ones, and ring an alarm now or later, with a
message and optionally repeating until a task is done. The child sees assigned tasks among their own,
marked *From your parent*, and can only complete or snooze them. Parent alarms sound even if the child
turned Timo's own notifications or sound off.

**Limits:** the phone's volume, Do Not Disturb and notification permission still apply, and an alarm is a
high priority notification, not a full screen alarm clock. An immediate alarm reaches a phone with Timo
closed only when Firebase push is configured; otherwise it shows at the next sync. *Received* means the
child's app got it, so an alarm that rang while the app stayed closed is confirmed when it next opens.

### Dashboard and reports

**You → Parent dashboard** shows each child: whether the phone is connected now, today's screen time and
most used apps, whole-phone daily allowance/used/remaining/expiry, time left under each app rule,
protection state, last app check-in, tasks and alarms, with links to their pages. Limit-reached,
protection-loss and extended-unreachable alerts are persisted in Backend notifications and pushed when
possible. **Reports** covers
a day, a week or 30 days: screen time per day, apps by time or openings with a history for each, limits
passed, assigned tasks done and alarms received.

**What the figures are:** only what the connected Android phone uploaded, from the day it connected; a
day it sent nothing is not shown as zero use. The last app check-in is evidence of a recent request,
not proof that the app is still installed. A stale heartbeat cannot distinguish an offline phone from
an app that stopped responding, so it is never labelled as a confirmed uninstall. Rules keep no history, so a passed limit is only reported
for days after the rule was last changed, and blocked hours are not checked. The app in use at this
moment is not shown.

### The child's dashboard

A child account's first tab is its own dashboard: phone time left and the parent's rules, a warning when
a missing permission stops them from working, today's schedule (tasks and routine steps), progress on the
parent's tasks, overdue and upcoming ones, waiting and recent parent alarms, and the connection with the
parent, including what the parent can see. Everything but the connection status and recent alarms comes
from the phone's own copy, so it works offline.

### Live viewing (Android children)

From a child's app page, **Live view** asks to view the child's screen or camera. The child must
explicitly allow every request in Timo before capture begins. Android then shows its screen-capture
consent dialog, or requests camera and microphone permission as needed. Screen sharing currently sends
video only; camera viewing has microphone audio in both directions, with a mute control on the parent's
phone. While capture is on, the child sees a banner in Timo and a standing notification with a stop
button, besides Android's own capture indicators, which Timo cannot hide or suppress. Media is sent
directly between phones over WebRTC and is not recorded by Timo.

- The child needs Timo open (or must open it from the request) within two minutes. A request reaches a
  closed app only when Firebase push is configured.
- Notifications must be allowed on the child's phone, otherwise nothing is shared.
- Leaving the live page, or the parent's app, ends the viewing. One viewing lasts at most 30 minutes.
- Apps that forbid screen capture (many banking and video apps) show as black.
- Timo cannot stop the parent's phone from using its own screenshot or screen recording features.
- Different networks usually need a TURN server (`LIVE_ICE_SERVERS` on the backend).
- Requires a new development or release build (`npx expo prebuild -p android`, then build).

## How data moves

- The server snapshot is cached on the phone. Changes are queued as operations (`shared/offline`),
  shown at once, and sent in order when the server is reachable. Refused changes are reported to the user.
- Sync runs on launch, sign in, reconnect, return to foreground, a silent push, and periodically in
  the background (the OS decides when).
- The server also pushes each reminder when it falls due. Local alarms, planned up to 14 days ahead
  (at most 60 pending), are the offline backup. Both use one identifier, so they share one entry in the
  notification list; a phone may still sound twice.
- While signed in and on screen, a Socket.IO connection (`shared/realtime`) receives the server's messages
  at once and syncs, with or without push credentials.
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

Flows 17 to 20 and 22 need an existing parent with a connected child (`-e PARENT_EMAIL=… -e PARENT_PASSWORD=…`).
Flow 23 runs on that child's signed in phone while flow 22 asks from the parent's.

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
On fully managed Device Owner phones, whole-phone rules also suspend launchable apps through
`DevicePolicyManager.setPackagesSuspended`; the system launcher, phone, settings and Timo remain
available. Without Device Owner, a whole-phone rule is only partial overlay enforcement. Without the
overlay permission the user only gets a notification.
Limits and schedules apply while the user has protection switched on; focus blocking works with or
without it, and the service stops itself when nothing is left to watch.

Limits of this approach:

- It is self-control, not parental control: the user can revoke permissions, force stop or uninstall.
- Some manufacturers kill background services aggressively.
- Detailed usage events are kept only for a few days; longer reports use history uploaded to the server.
- Only apps with a launcher icon are listed (`QUERY_ALL_PACKAGES` is not requested).
- Google Play requires declarations for usage access, overlay and the camera, microphone, media
  projection and `specialUse` foreground services, and may refuse them.

### iOS

Uses FamilyControls (individual authorisation), ManagedSettings shields and DeviceActivity, with three
extensions in `targets/`. These APIs can shield selected applications/categories; they do not let an
ordinary app select and block the whole device, prevent its own deletion, or reliably report that it
was uninstalled. Supervised-device MDM is required for enforced removal restrictions.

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
write a privacy policy covering app usage data and live viewing, and complete the store declarations above.

## Updates from the backend

Two kinds, both handed out by the server a few phones at a time: the first at once, then one more every
5 minutes, faster when there are more than 288 phones so that all are reached within a day.

| | `npm run update` | `npm run release` |
| --- | --- | --- |
| Carries | JavaScript, images, fonts | a whole new APK, native code included |
| On the phone | downloads behind the loading screen, no taps | downloads by itself, then asks to install |

A phone asks when the app opens with internet, when the connection comes back, and in the periodic
background task.

One-time setup:

1. Set `ADMIN_API_KEY` (a long random string) in the server's environment and deploy the backend.
2. Put the same value in `Mobile/.env.local` as `TIMO_ADMIN_KEY=...`.
3. Install an APK that contains the updater on each phone by hand, once. If `android/` already exists,
   regenerate it before building:

   ```powershell
   npx expo prebuild --platform android
   ```

   ```powershell
   npm run build
   ```

For a change to JavaScript:

```powershell
npm run update -- "what changed"
```

For a change to native code, `app.json`, native packages or the `scripts` in `package.json` (all of which
change the app's fingerprint, so older apps no longer take JavaScript updates):

```powershell
npm run release -- "what changed"
```

It raises `android.versionCode`, rebuilds and uploads. The first time, Android asks the person to allow
Timo to install apps; a Device Owner phone installs without asking.

Both take `--every 2` (minutes between phones), `--all` (everyone at once) and `--list` (how far each has
reached). To undo a bad version, publish the fixed code again.

## Not included

- Password reset and email verification.
- iOS usage charts (they would need a DeviceActivityReport extension).
- Home screen widgets.
