# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server (proxies /api → http://localhost:8080)
npm run build    # Type-check + Vite production build
npm run lint     # ESLint (TypeScript + React hooks + React Refresh rules)
npm run preview  # Serve the production build locally
npm test         # Run Vitest in watch mode
npm test -- --run  # Run Vitest once (used in CI)
```

## Architecture

### Data flow
Pages fetch data via **TanStack Query hooks** (`src/hooks/`) → hooks call **API functions** (`src/api/`) → API functions use the **Axios client** (`src/api/client.ts`, whose base URL is `api` under the page's `<base href>`). Mutations call `queryClient.invalidateQueries` to refresh affected queries on success.

API functions:
- `src/api/auth.ts` — `/login`, `/logout`, `/me`, invites
- `src/api/products.ts` — CRUD and checklist answers for products + stock entries scoped to a product (`/products/:id/stock`)
- `src/api/stock.ts` — cross-product stock queries (`/stock/expired`, `/stock/expiring`) and stock entry mutations
- `src/api/places.ts` — places and boxes
- `src/api/people.ts` — the people who may use the app (`/accounts`)
- `src/api/household.ts` — people and days (`null` until set up)

Query-key namespaces: `['products', ...]`, `['stock', ...]`, `['places']` and `['household']`. Saving the household changes targets, so it invalidates the other two. Mutations that affect both namespaces (e.g. adding/deleting a stock entry) must invalidate both.

### Checklist
`src/components/checklist/checklist.ts` decides a need's status and the progress; use it rather than comparing amounts in components. `starterNeeds.ts` holds the official advice that a new household starts from. The fields `area`, `tracking`, `answer` and `followsHousehold` can be missing in data cached by version 0.29 or older.

### Items and places
An entry is `count` packages of `quantity` each. `count` can be missing in data cached by version 0.30 or older, which means one. Format amounts with `components/stock/amounts.ts`. `ItemForm` both adds and edits; `ItemList` shows items one can take from; the page renders `useItemActions().overlay` outside the lists, since a list can disappear when its last item is taken.

Places are referred to by **name**, so that a place added offline works before it has an ID. That is also why renaming and deleting need the server.

### Copy on the device
`offline/queryPersister.ts` saves the query cache, and it never gets too old to show: in a crisis it may be the only answer there is. `gcTime` is infinite in `queryClient.ts`, since a query that is dropped from memory is also missing from the next copy. Do not rely on `expiryStatus` in the crisis view; the server set it when there last was contact.

### Reminders
`src/push/push.ts` turns notifications on and off for the device. `public/push-sw.js` is loaded into the generated service worker and shows them. It cannot use i18next, so it has its own texts in both languages. Its messages are defined by `PushMessage` in the backend.

### Login
`AuthProvider` asks `/me` who is logged in and shows `LoginPage` when nobody is. The session is an HttpOnly cookie, so code never sees it. Only the last known user (no password) is in `localStorage`, so that the app opens offline. A `401` on any request shows the login page over the mounted app, so forms keep their content.

Hide controls that change data behind `useCanWrite()`, and put routes for such pages under `RequireWrite` in `App.tsx`. For managing people it is `useCanManage()` and `RequireManage`.

`InvitePage`, where an invited person chooses a password, is rendered outside `AuthProvider` and the router. The token is after the `#` in the address. Logging out turns off the device's notifications, and `Layout` signs a device up again after a login.

### Offline
- `src/offline/db.ts` — Dexie database: `pendingOps` (queued changes) and `queryCache` (saved query data).
- The mutation hooks queue a change when the backend cannot be reached and update the cache themselves. Entries created offline have negative temporary IDs.
- `SyncProvider` sends the queue in order: when the backend is back, after a login, and at startup. It removes a change only when the server has accepted it or rejected it as invalid (`400`, `404`). Every other failure keeps the queue and stops. `SyncProvider.test.tsx` covers this; losing or doubling changes here is the worst bug the app can have.
- Send relative changes where people may act at the same time (`CHANGE_COUNT`), with an `operationId` made **before** the first attempt and reused in the queue. Otherwise an answer lost on the way counts twice. `serverCount` in a cached entry is what the queued changes are added to.
- `client.ts` turns statuses into error classes. `408` and `429` deliberately do not become `ClientError`.
- `BackendStatusProvider` polls `/q/health/ready`.

### Routing
All pages render inside `<Layout>` (Navbar + `<Outlet>`). Routes are defined in `src/App.tsx`. Needs are added and edited in `NeedSheet`, items in `ItemForm`.

### i18n
Swedish (`sv`) is the default language; English (`en`) is available. Language is persisted in `localStorage` under `prepper-lang`.

- Use `useTranslation()` from `react-i18next` and call `t('key')` for all user-visible strings.
- Category and unit labels must come from translation keys (`t('categories.X')`, `t('units.X')`), **not** from constants in `types/index.ts`.
- For date formatting, use the `useFormatDate()` hook (`src/i18n/useFormatDate.ts`) rather than calling `formatDate` directly — it picks up the current language automatically.
- When adding new translation keys, add them to **both** `src/i18n/locales/sv.ts` and `src/i18n/locales/en.ts`. Types are enforced via `src/i18n/i18next.d.ts`.

### Styling
Tailwind CSS v4 via the `@tailwindcss/vite` plugin (no separate config file needed). No component library — UI is built with utility classes directly in TSX. Shared UI primitives live in `src/components/ui/`.

### Deployment
- Dev proxy: Vite strips `/api` prefix and forwards to `http://localhost:8080`.
- Production: Nginx (configured via Helm ConfigMap at `helm/prepper-frontend/templates/configmap.yaml`) proxies `/api/` to `backend.url` (also strips `/api` prefix), passes on the original `Host` for the backend's origin check, and limits the login cookie to `basePath`.
- Container: multi-stage Dockerfile — `node:22-alpine` build stage, `nginx:1.27-alpine` serve stage.
