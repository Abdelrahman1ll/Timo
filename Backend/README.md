# Timo Backend

NestJS 12 REST API with TypeORM on MySQL. It is the source of truth for accounts, devices,
app-limit rules, tasks, reminders, routines, habits, focus history, usage reports and settings.

It **cannot** restrict anything on a phone. Devices pull the configuration and enforce it themselves.

## Requirements

Node.js 22.12+ and MySQL 8.0+ (MariaDB lacks the collation the schema uses).

## Setup

```powershell
npm install
Copy-Item .env.example .env   # then fill DB_PASSWORD
npm run db:create             # creates the database named by DB_DATABASE, if missing
npm run migration:run         # builds, then creates the tables
npm run start:dev
```

- API: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/docs` (when `SWAGGER_ENABLED=true`), JSON at `/docs/openapi.json`

### MySQL on this machine

A portable MySQL 8.4 lives in `.local/mysql` (not in git). It listens on 127.0.0.1:3306 only and is not
a Windows service, so start it after each reboot:

```powershell
powershell -ExecutionPolicy Bypass -File .local\start-mysql.ps1
```

Its development account is the one in `.env.example`. Never use that account on a real server.

## Environment

| Variable | Purpose |
| --- | --- |
| `DB_TYPE` | Always `mysql` |
| `DB_HOST`, `DB_PORT` | MySQL server (`localhost`, 3306) |
| `DB_USERNAME`, `DB_PASSWORD` | MySQL account (`root`, empty) |
| `DB_DATABASE` | Database name (required) |
| `DB_SSL` | `true` connects over TLS; needed for most remote servers (`false`) |
| `DB_SYNCHRONIZE` | `false`; refused when `true` in production |
| `DB_MIGRATIONS_RUN` | `true` applies pending migrations at startup (`false`) |
| `JWT_ACCESS_SECRET` | HS256 key, 32+ characters; empty makes a new one at each start. Set it when several instances run |
| `JWT_ACCESS_TTL` | Access token lifetime, seconds (900) |
| `REFRESH_TOKEN_DAYS` | Refresh token lifetime (30) |
| `PORT` | HTTP port (3000) |
| `CORS_ORIGINS` | Browser origins; the native app needs none |
| `SWAGGER_ENABLED` | Serve `/docs` |
| `ADMIN_API_KEY` | Enables `POST /notifications/announcements` and publishing app updates (`/updates` for `npm run update`, `/apk-releases` for `npm run release` in the mobile app); header `x-admin-key` |
| `FIREBASE_SERVICE_ACCOUNT_FILE` | FCM for Android push |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | The same account as base64, when the file cannot be on the server |
| `APNS_KEY_FILE`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID`, `APNS_PRODUCTION` | APNs for iOS push |
| `LIVE_ICE_SERVERS` | Optional JSON array of STUN servers only; defaults to Google's public STUN server |
| `TURN_URLS` | Comma-separated TURN/TURNS URLs; required for reliable viewing across restrictive networks |
| `TURN_SHARED_SECRET` | Coturn REST shared secret (32+ characters); server-only, never put in the mobile app |
| `TURN_CREDENTIAL_TTL_SECONDS` | Lifetime of generated TURN credentials (default 3600; minimum 1800) |

Without push credentials everything else works; push deliveries are recorded as `FAILED` and devices
sync on launch, reconnect and periodically instead. The backend does not relay live media: it only
authorizes sessions and exchanges SDP/ICE signaling. Without TURN credentials and a reachable TURN
server, live viewing falls back to STUN-only direct connections and may fail between different networks.

For production, run Coturn on a public VPS with a stable public address, `use-auth-secret`,
`static-auth-secret` set to the same value as `TURN_SHARED_SECRET`, and `realm` set to its DNS name.
Open UDP/TCP 3478, TLS TCP 5349 if configured, and the UDP relay range configured in Coturn at both
the host firewall and cloud firewall. Install a valid certificate for `turns:` endpoints. Hostinger
shared web hosting does not provide the UDP relay ports a TURN server needs; use a VPS or managed TURN
provider if those ports cannot be opened. Keep `TURN_SHARED_SECRET` only in the backend environment.

## Layout

```
src/modules/<api>/              one folder per API, holding only what belongs to it
  entities/                     its database tables
  dto/                          request validation
  <api>.module.ts
  <api>.controller.ts           routes
  <api>.service.ts              logic and queries
  <api>.controller.spec.ts
  <api>.service.spec.ts
  helpers/                      anything else of this API, each file with its spec
src/database/                   connection, shared column and query helpers, migrations
src/common/  src/config/        code no single API owns
test/                           end-to-end test and shared test mocks
```

APIs: `auth` `users` `families` `pairing` `restrictions` `child-tasks` `alarms` `child-reports` `monitoring` `devices` `applications` `app-limits` `usage-tracking` `tasks` `reminders`
`notifications` `focus` `routines` `habits` `analytics` `settings` `sync` `health`.
`analytics`, `child-tasks`, `child-reports`, `monitoring` and `health` own no tables.

## Database changes

Edit the entity, then:

```powershell
npm run migration:generate    # writes src/database/migrations/<time>-Change.ts; read it first
                              # then add its class to src/database/migrations/index.ts
npm run migration:run
npm run migration:revert      # undoes the last one
```

The schema is changed only by migrations (`DB_SYNCHRONIZE=false`). Times are stored in UTC, text
compares case- and accent-sensitively, and ids case-insensitively.

## API contract

All routes are under `/api/v1` and need `Authorization: Bearer <access token>` unless marked public.
Dates are local `YYYY-MM-DD`, times `HH:mm` (in the user's timezone), weekdays 1 = Monday … 7 = Sunday.
For tasks, `date` is the start/recurrence date and `dueDate` is the independent completion date;
`startTime` and `dueTime` are interpreted on their respective dates. Existing rows are migrated with
their due date set to their former task date. Older clients that omit `dueDate` retain same-day behavior.
Errors are `{ statusCode, message, error }`; validation messages come as an array. Unknown fields are
rejected. Another user's record answers 404.

| Area | Routes |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` (public) · `POST /auth/logout-all` · `GET /auth/sessions` · `DELETE /auth/sessions/:id` |
| Profile | `GET PATCH DELETE /users/me` · `POST /users/me/password` |
| Family (parent) | `GET PATCH /families/me` · `DELETE /families/me/children/:childId` |
| Pairing | parent: `POST /pairing/codes` · `GET /pairing/requests` · `POST /pairing/requests/:id/approve` `reject` — child: `POST /pairing/requests` · `GET /pairing/status` · `DELETE /pairing/requests/:id` |
| Restrictions | child: `PUT /restrictions/apps` — parent: `GET /restrictions/children/:childId` · `PUT /restrictions/children/:childId/rules` · `DELETE /restrictions/children/:childId/rules/:ruleId` |
| Child tasks (parent) | `GET POST /child-tasks/:childId` · `PATCH DELETE /child-tasks/:childId/:taskId` |
| Alarms | parent: `GET POST /alarms/children/:childId` · `POST /alarms/children/:childId/:alarmId/resend` · `DELETE /alarms/children/:childId/:alarmId` — child: `POST /alarms/:alarmId/received` |
| Child reports (parent) | `GET /child-reports/dashboard` · `GET /child-reports/:childId?from&to` (at most 62 days) |
| Live viewing | parent: `POST /monitoring/children/:childId` · `POST /monitoring/sessions/:id/camera` — child: `GET /monitoring/pending` · `POST /monitoring/sessions/:id/accept`, `/decline` — both: `GET /monitoring/sessions/:id?after=` · `POST /monitoring/sessions/:id/signals`, `/end` |
| Devices | `GET POST /devices` · `PATCH DELETE /devices/:id` |
| Sync | `GET /sync/snapshot?since=` · `POST /sync/ack` |
| Settings | `GET PATCH /settings` |
| Apps | `GET PUT /applications` · `PUT /applications/bulk` · `PATCH DELETE /applications/:id` · `GET POST /app-groups` · `PATCH DELETE /app-groups/:id` |
| Limits | `GET POST /limits` · `PATCH DELETE /limits/:id` · `POST /limits/:id/exceptions` |
| Usage | `POST /usage/batch` · `GET /usage/summary?from&to&deviceId` |
| Tasks | `GET POST /tasks` · `GET /tasks/agenda?date` · `GET /tasks/calendar?from&to` · `GET PATCH DELETE /tasks/:id` · `POST /tasks/:id/complete` `reopen` `postpone` · `GET POST /task-categories` · `PATCH DELETE /task-categories/:id` |
| Reminders | `GET /reminders/upcoming?from&to` · `POST DELETE /reminders/:id/snooze` |
| Notifications | `GET /notifications` · `POST /notifications/:id/read` `read-all` `deliveries` · `DELETE /notifications/:id` · `POST /notifications/announcements` (admin key) |
| Focus | `GET /focus/sessions?from&to` · `PUT DELETE /focus/sessions/:clientId` · `GET /focus/stats?date` |
| Routines | `GET /routines?date` · `POST /routines` · `PATCH DELETE /routines/:id` · `POST /routines/:id/items` · `PATCH DELETE /routines/items/:itemId` · `PUT DELETE /routines/items/:itemId/completions/:date` |
| Habits | `GET /habits?date` · `POST /habits` · `PATCH DELETE /habits/:id` · `PUT /habits/:id/records/:date` · `GET /habits/:id/stats?date` |
| Analytics | `GET /analytics/dashboard?date` · `GET /analytics/report?from&to` |
| Health | `GET /health` (public) |

## Families and pairing

An account is a `PARENT` (default) or a `CHILD`, chosen at registration with `role` and never changed.
Routes marked for one role answer 403 to the other.

A parent creates a code (8 characters, valid 10 minutes, single use, stored only as a hash; a new code
withdraws the previous one). A child sends it from the device they are signed in on, which leaves a
request. Nothing is connected until that parent approves it. A child belongs to one family, and the
parent can disconnect them. Both sides are told with a `{type:"FAMILY"}` message.

## Parental restrictions

A connected child's phone reports its installed apps. The parent sets one rule per app, or `*` for the
whole phone: blocked, minutes per day (with per-weekday values) and blocked hours. Rules live in their
own table, reach the child in `data.restrictions` of the sync snapshot, and no child route changes them.
Disconnecting the child deletes the rules and the app list.

## Tasks and alarms from a parent

A task a parent assigns is a row of the child's own `tasks`, marked with `assignedMemberId`. The child
may complete, reopen and snooze it; editing, deleting and postponing answer 403. Its first completion
in a day notifies the parent. The parent's view counts completed, pending and overdue tasks (open ones
and those finished in the last 30 days; a repeating task is judged by today). Disconnecting the child
leaves the tasks to them.

An alarm (`parent_alarms`) rings now or at a set time. One about a task can ring again every 5 to 1440
minutes, up to 10 more times, until the task is done; resending rings it regardless. Rings are pushed
as `{type:"ALARM"}` with the key `alarm:<id>:<index>` and are also listed in `data.alarms` of the sync
snapshot, so the phone schedules them itself. `received` is what the child's connected device
confirmed; it does not mean the child read it.

## Parent dashboard and reports

Computed on request from `usage_records` of the child's connected device, from the local date they
connected. The dashboard includes today's whole-phone allowance, reported use, remaining time, expiry
and enforcement capability. A day with no uploaded usage is unknown, not zero. A limit counts as passed
on a day after the rule's last change on which whole minutes of use exceeded that day's allowance (zero
for a blocked app); blocked hours cannot be judged from daily totals. `device.online` means an open
Socket.IO connection on this server instance. The last app check-in is retained while offline.

Usage uploads that reach a whole-phone daily allowance create a deduplicated, persisted parent alert.
Loss of a previously reported protection capability creates a persisted alert on the next device
check-in. Devices with no check-in for an hour create a persisted unreachable alert. An unreachable
device is not treated as an uninstall: neither Android nor iOS gives an ordinary app a reliable
post-uninstall callback. Confirmed uninstall reporting requires managed-device inventory from an MDM.

## Live viewing

A parent asks to view a connected Android child's screen or camera. Nothing starts until the child
explicitly accepts on their phone, every time, and Android grants the requested permissions. Screen
sharing sends video only. During camera viewing, both phones may send microphone audio; the parent can
never send video. The server only introduces the phones: it carries WebRTC offers, answers and
candidates, and never receives picture or sound.

Sessions are held in memory only; there is no table and no history. A request lapses after 2 minutes, a
viewing after 30. Either side ends it, as does disconnecting the child, or either phone not asking about
its session for 30 seconds. A restart of the server ends every session.

Phones on different networks (mobile data especially) usually cannot connect with STUN alone: set up a
TURN server and put it in `LIVE_ICE_SERVERS`. A TURN server relays the encrypted media without being able
to read it. Its credentials are handed to both apps, so use ones you can rotate.

## Synchronisation

Every change a device must schedule or enforce increments the user's `sync_states.version` and
sends a silent push (`{type:"SYNC", version}`) to the user's other devices. A device calls
`GET /sync/snapshot?since=<last version>`, applies it, then `POST /sync/ack`.

### Live messages (Socket.IO)

The same server accepts Socket.IO connections at its root (not under `/api/v1`), authenticated with
`auth: { token: <access token> }`. Every message pushed to a user is also emitted as `message`
(`{ title, body, data }`) to that user's connected devices, except the one that caused it. A socket whose
session has ended gets nothing and is disconnected. Connections are held in memory: running several
instances needs a Socket.IO adapter (such as Redis) and sticky sessions.

## Reminder delivery

Every minute the server looks for reminders that fell due (at most 10 minutes ago) for users with a
registered push token, honouring their timezone and notification settings, and skipping completed tasks,
routine items and habits. Each is pushed once (`notifications.pushedAt` is claimed atomically) and every
attempt is recorded. A failed push is not retried; the device's own local alarm covers it. Android gets
a data-only message that the app presents itself; iOS gets a visible alert. Both carry the identifier of
the local notification, so one replaces the other.

Usage warnings and limit blocking are raised on the device, as only it knows the usage. The end of a
focus session is also announced by the device alone.

Creates accept a client-generated id (tasks, routines, habits, focus sessions, limit exceptions), so
an offline queue can be replayed safely.

## Security notes

- Passwords: argon2id. Refresh tokens: random, stored as SHA-256, single use. Reusing a spent token
  revokes the whole session. A client that loses a refresh response must sign in again.
- Access tokens are checked against the live session on every request, so logout and device removal
  apply immediately.
- Rate limits: 300 requests/minute per IP, 10/minute for register and login. Behind a reverse proxy,
  enable Express `trust proxy` for your topology or all clients share one bucket.

## Tests

```powershell
npm test
npm run test:e2e   # needs the database from .env; creates and removes its own users
```

## Deployment

`npm ci`, `npm run db:create`, `npm run migration:run` (both build first), `npm run start:prod`.
Terminate TLS in front of the service. The scheduled clean-up jobs run in-process; with several
instances they run on each (idempotent deletes, and reminders are claimed so each is sent once).
