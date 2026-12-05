# Timo

Two independent applications: `Backend/` (NestJS + Prisma + PostgreSQL) and `Mobile/` (Expo development build).
All Claude Code files for both apps live here in `.claude/`; do not add `.claude/`, `CLAUDE.md` or `AGENTS.md` inside the apps.

- Backend guidance: @docs/backend-agents.md
- Mobile guidance: @docs/mobile-agents.md

Run commands from inside the app folder. Mobile packages are added with `npx expo install`.

## Mobile layout (mandatory)

- `Mobile/src/screens/<Page>/` holds `locales/{en,ar}.ts`, `logic/`, `design/`, `tests/`, plus one file per extracted component, named after it.
- A design file never passes 1000 lines: extract components.
- Every file in a page folder has a test file in that page's `tests/`.
- `Mobile/e2e/<n>-<page>.yaml`: one numbered Maestro flow per page.
- Shared folders under `Mobile/src/shared/` hold at most 3-4 files each.
- Route files in `Mobile/src/app/` only re-export a page.

The backend follows NestJS conventions.
