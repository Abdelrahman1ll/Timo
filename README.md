<div align="center">
  <img src="docs/images/timo-banner.jpg" alt="Timo — Productivity, Focus & Digital Wellbeing" width="100%" />

  <h1>Timo</h1>
  <p>
    <strong>Personal Productivity, Focus &amp; Digital Wellbeing Platform</strong><br />
    Screen-time control, focus sessions, tasks, routines, habits, and family parental controls — built with NestJS 12 and Expo (React Native).
  </p>

  <p>
    <img src="https://img.shields.io/badge/Backend-NestJS%2012-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS 12" />
    <img src="https://img.shields.io/badge/Database-MySQL%208.0%2B-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL 8.0+" />
    <img src="https://img.shields.io/badge/Mobile-Expo%20SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" />
    <img src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React Native" />
    <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  </p>
</div>

---

## Overview

**Timo** is a full-stack productivity and digital wellbeing ecosystem designed for both individual users and families:

- **Mobile App (`Mobile/`)**: Built with **Expo SDK 58** (Development Build), **React Native**, **Expo Router**, **Redux Toolkit / RTK Query**, and a custom native module (`modules/timo-wellbeing` in Kotlin & Swift) for device usage monitoring and app restriction enforcement. Supports **English & Arabic (RTL)** with **Light & Dark** themes.
- **Backend API (`Backend/`)**: Built with **NestJS 12**, **TypeORM**, and **MySQL 8.0+**. Acts as the source of truth for accounts, devices, app-limit rules, tasks, reminders, routines, habits, focus history, usage reports, real-time WebSocket/WebRTC signaling, and push notifications (FCM / APNs).

> **Note:** The backend does not enforce restrictions directly on a device — mobile devices pull rules and enforce them locally via the native `timo-wellbeing` module, syncing online and enforcing offline.

---

## Visual Preview

<div align="center">
  <img src="docs/images/timo-showcase.jpg" alt="Timo App Showcase" width="100%" />
</div>

> *To replace or add real device screenshots, place your `.png` / `.jpg` captures inside [`docs/images/`](docs/images/) and reference them here.*

---

## Key Features

### Personal Productivity & Wellbeing
- **Focus Sessions**: Timed focus sessions & history tracking (`focus`).
- **Screen Time & App Limits**: Monitor per-app daily usage, set daily minute limits (with per-weekday schedules), blocked hours, or whole-phone daily limits (`app-limits`, `usage-tracking`, `restrictions`).
- **Tasks, Calendar & Reminders**: Organize tasks, schedules, and reminders (`tasks`, `reminders`).
- **Routines & Habits**: Build daily routines and track recurring habits (`routines`, `habits`).
- **Analytics & Reports**: Usage insights and daily/weekly statistics (`analytics`).

### Family & Parental Controls
- **QR Code Pairing**: Parents generate a pairing code/QR under **You → My family**; children scan or enter the code to link devices (`families`, `pairing`).
- **App Control (Android Children)**: Parents can block specific apps, assign per-day/per-weekday minute limits, set blocked hours, or limit total phone screen time.
- **Child Tasks, Alarms & Reports**: Assign tasks, manage alarms, and review child activity reports (`child-tasks`, `alarms`, `child-reports`).
- **Live Viewing**: WebRTC-based live screen viewing/sharing (`monitoring`, configurable via `LIVE_ICE_SERVERS`).

---

## Repository Structure

```text
Timo/
├── Backend/                  # NestJS 12 REST API + WebSockets + TypeORM (MySQL)
│   ├── src/modules/          # 23 domain modules (auth, users, families, pairing, restrictions, ...)
│   ├── src/database/         # Data source, shared helpers, and TypeORM migrations
│   ├── src/landing/          # Built-in Arabic landing page & assets
│   └── test/                 # End-to-end tests and shared test mocks
├── Mobile/                   # Expo SDK 58 React Native app (Android & iOS)
│   ├── src/app/              # Expo Router file-based routes
│   ├── src/screens/          # Page modules with en/ar locales, logic, design, and tests
│   ├── src/shared/           # RTK Query API, offline sync, Redux store, theme, i18n
│   ├── modules/timo-wellbeing/ # Native Kotlin (Android) & Swift (iOS) usage & restriction module
│   ├── targets/              # iOS Screen Time extensions
│   └── e2e/                  # Maestro end-to-end flows
└── docs/images/              # README visual assets
```

---

## Getting Started

### Prerequisites
- **Node.js** `22.12+`
- **MySQL** `8.0+` *(MariaDB is not supported due to schema collation)*
- **Android Studio** (SDK & JDK) for Android development builds, or **macOS + Xcode** for iOS

### 1. Run the Backend (`Backend/`)

```bash
cd Backend
npm install
cp .env.example .env          # Set DB_PASSWORD and your environment variables
npm run db:create             # Creates the database defined in DB_DATABASE
npm run migration:run         # Builds the app and runs TypeORM migrations
npm run start:dev             # Starts the dev server
```

- **API Base URL**: `http://localhost:3000/api/v1`
- **Swagger Docs**: `http://localhost:3000/docs` *(when `SWAGGER_ENABLED=true`)*

See [Backend/README.md](Backend/README.md) for the full list of environment variables, migrations, and API conventions.

### 2. Run the Mobile App (`Mobile/`)

> Expo Go is **not** supported because device usage monitoring and restrictions require the native `modules/timo-wellbeing` module.

```bash
cd Mobile
npm install
cp .env.example .env          # Set EXPO_PUBLIC_API_URL if needed
npx expo run:android          # Builds and installs the Android development build
npm start                     # Starts Metro for subsequent runs
```

See [Mobile/README.md](Mobile/README.md) for Android/iOS permissions, native build notes, and Maestro E2E flows.

---

## Architecture & API Modules

The backend exposes 23 modular APIs under `/api/v1`:

| Domain | Modules |
| --- | --- |
| **Accounts & Pairing** | `auth`, `users`, `families`, `pairing`, `devices` |
| **Screen Time & Control** | `applications`, `app-limits`, `usage-tracking`, `restrictions`, `monitoring` |
| **Productivity** | `tasks`, `reminders`, `focus`, `routines`, `habits`, `alarms` |
| **Insights & Sync** | `analytics`, `child-tasks`, `child-reports`, `notifications`, `settings`, `sync`, `health` |
