# Timo Backend

NestJS 12 REST API with Prisma 7 on PostgreSQL. It is the source of truth for accounts, devices,
app-limit rules, tasks, reminders, routines, habits, focus history, usage reports and settings.

It **cannot** restrict anything on a phone. Devices pull the configuration and enforce it themselves.

## Requirements

Node.js 22.12+ and PostgreSQL 14+.

## Setup

```powershell
npm install
Copy-Item .env.example .env   # then fill DATABASE_URL and JWT_ACCESS_SECRET
npx prisma migrate deploy
npx prisma generate
npm run start:dev
```

- API: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/docs` (when `SWAGGER_ENABLED=true`), JSON at `/docs/openapi.json`

### Local development database on Windows

A private cluster lives in `.local/pgdata` on port 5433, separate from any system PostgreSQL.
Its generated password is in `.local/pgpass` and already in `.env`. It does not start with Windows:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D .local/pgdata -o "-p 5433 -c listen_addresses=127.0.0.1" -l .local/pg.log start
```

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (required) |
| `JWT_ACCESS_SECRET` | HS256 key, 32+ characters (required) |
| `JWT_ACCESS_TTL` | Access token lifetime, seconds (900) |
| `REFRESH_TOKEN_DAYS` | Refresh token lifetime (30) |
| `PORT` | HTTP port (3000) |
| `CORS_ORIGINS` | Browser origins; the native app needs none |
| `SWAGGER_ENABLED` | Serve `/docs` |
| `ADMIN_API_KEY` | Enables `POST /notifications/announcements` (header `x-admin-key`) |
| `FIREBASE_SERVICE_ACCOUNT_FILE` | FCM for Android push |
| `APNS_KEY_FILE`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID`, `APNS_PRODUCTION` | APNs for iOS push |

Without push credentials everything else works; push deliveries are recorded as `FAILED` and devices
sync on launch, reconnect and periodically instead.

## Modules

`auth` `users` `devices` `applications` `app-limits` `usage-tracking` `tasks` `reminders`
`notifications` `focus` `routines` `habits` `analytics` `settings`, plus `sync` and `health`.

## API contract

All routes are under `/api/v1` and need `Authorization: Bearer <access token>` unless marked public.
Dates are local `YYYY-MM-DD`, times `HH:mm` (in the user's timezone), weekdays 1 = Monday … 7 = Sunday.
Errors are `{ statusCode, message, error }`; validation messages come as an array. Unknown fields are
rejected. Another user's record answers 404.

| Area | Routes |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` (public) · `POST /auth/logout-all` · `GET /auth/sessions` · `DELETE /auth/sessions/:id` |
| Profile | `GET PATCH DELETE /users/me` · `POST /users/me/password` |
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

## Synchronisation

Every change a device must schedule or enforce increments the user's `SyncConfiguration.version` and
sends a silent push (`{type:"SYNC", version}`) to the user's other devices. A device calls
`GET /sync/snapshot?since=<last version>`, applies it, then `POST /sync/ack`.

## Reminder delivery

Every minute the server looks for reminders that fell due (at most 10 minutes ago) for users with a
registered push token, honouring their timezone and notification settings, and skipping completed tasks,
routine items and habits. Each is pushed once (`Notification.pushedAt` is claimed atomically) and every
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

`npm ci`, `npx prisma generate`, `npm run build`, `npx prisma migrate deploy`, `npm run start:prod`.
Terminate TLS in front of the service. The scheduled clean-up jobs run in-process; with several
instances they run on each (idempotent deletes, and reminders are claimed so each is sent once).
