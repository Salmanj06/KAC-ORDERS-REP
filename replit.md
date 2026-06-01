# Craft Order Manager

A mobile order management app for craft businesses — track products, customer orders, revenue, and download reports.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at /api)
- `pnpm --filter @workspace/mobile run dev` — run the Expo mobile app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: SQLite via better-sqlite3 (stored at `artifacts/api-server/craft_orders.db`)
- Auth: JWT (30-day tokens), bcryptjs for passwords
- Reports: xlsx (Excel), pdfkit (PDF)
- Mobile: Expo 54, React Native, expo-router, @tanstack/react-query
- API codegen: Orval (from OpenAPI spec in `lib/api-spec/`)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API contracts
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks (do not edit)
- `lib/api-zod/src/generated/` — generated Zod schemas
- `artifacts/api-server/src/db/database.ts` — SQLite schema and seed
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/mobile/app/` — Expo Router screens
- `artifacts/mobile/constants/colors.ts` — warm orange craft theme (#E8650A primary)

## Architecture decisions

- Backend uses better-sqlite3 (synchronous, no separate DB process needed for single-user mobile app)
- pdfkit is externalized from esbuild bundle (via `build.mjs`) because fontkit/@swc/helpers can't be bundled
- JWT tokens are accepted via Bearer header OR `?token=` query param (for report file downloads)
- Auth routing uses useSegments + useRouter pattern (expo-router best practice)
- API base URL is set from `EXPO_PUBLIC_DOMAIN` env var at runtime in AuthContext

## Product

- **Login**: username/password (default: admin/admin123), JWT-based sessions
- **Products**: CRUD master list with cost price, selling price, margin calculator
- **Orders**: Create orders with product dropdown, quantity, price; edit/delete; status tracking
- **Analytics**: Revenue/profit/cost stats by period (week/month/quarter/year), trend chart, top products
- **Reports**: Download Excel or PDF reports for any date range
- **Settings**: Update username and password (requires current password)

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `pdfkit` must stay in `build.mjs` externals — fontkit's CJS deps (`@swc/helpers`) cannot be bundled by esbuild
- `better-sqlite3` must be in `onlyBuiltDependencies` in `pnpm-workspace.yaml` to compile its native addon
- StyleSheet.create() cannot receive plain string values — color values must be used inline, not as named style properties
- When changing the API server, always restart the `artifacts/api-server: API Server` workflow

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
