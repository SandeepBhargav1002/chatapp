# ChatApp

A WhatsApp-like Android messaging app with text chat, voice/video calling, and group chats — plus a web-based admin dashboard for trust & safety operations.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Seeding

Seed the admin account (dev only, one-time):
```
curl -X POST localhost:80/api/admin/setup
```
Default credentials: `admin` / `admin123`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Mobile: Expo (React Native) with expo-router
- Admin: React + Vite + shadcn/ui

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth for all endpoints)
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas for server routes
- `lib/db/src/schema/` — Drizzle table definitions (users, conversations, messages, calls, activity, admins)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/admin-dashboard/src/` — Admin web app
- `artifacts/mobile/app/` — Expo mobile app screens

## Architecture decisions

- Contract-first API: OpenAPI spec drives both Zod server validation and React Query client hooks via Orval codegen
- JWT auth: hand-rolled HMAC-SHA256 tokens (no external library) — single SECRET from SESSION_SECRET env var
- Separate admin auth: admins table with separate login endpoint; admin tokens carry `isAdmin: true`
- No real-time (WebSocket) in v1 — polling via React Query stale time; real-time can be added later
- Expo talks to Express via absolute URL (`EXPO_PUBLIC_DOMAIN`) since it runs outside the web proxy

## Product

- **Mobile app** (`/mobile/`): Register/login with phone+password, chat list, direct messages, group chats (create, add/remove members), voice & video calls (initiate/accept/end), call history, user profile
- **Admin dashboard** (`/admin/`): Login as admin, platform stats (users, messages, calls, flags), user management (search, ban/unban), conversation monitoring (view all messages, flag, delete messages), activity feed

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Orval zod config uses `mode: "single"` — do NOT add `schemas: { path: "generated/types" }` or you get TS2308 re-export collisions
- `lib/api-zod/src/index.ts` only exports `export * from "./generated/api"` — the types/ folder exists but is intentionally NOT re-exported
- After any DB schema change: run `pnpm --filter @workspace/db run push` then `pnpm run typecheck:libs`
- Admin dashboard base path is `/admin/` — wouter router uses `import.meta.env.BASE_URL`
- Expo must use absolute URLs via `setBaseUrl()` — it runs outside the shared proxy

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
