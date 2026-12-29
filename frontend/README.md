# Prepper Frontend

React web app for a household emergency supply: track food and water, see what is about to expire, and what is running low.

## Features

### Login
Log in as `admin` (can change things) or `user` (read-only, with the editing controls hidden). The server keeps you logged in with a cookie for 30 days from last use. The password is not stored.

### Dashboard
- A **preparedness rating**
- **Expired** — batches past their expiry date
- **Expiring soon** — batches that expire within 30 days
- **Low stock** — products with less than 25% of their target quantity

The server decides the last three; see [API_CLIENT.md](../backend/API_CLIENT.md).

### Food inventory
Products in four categories: preserved food, dry goods, freeze-dried and staples. Each has a unit and a **target quantity**.

The API also has medicine, fuel and other. The web app cannot add or list those yet.

### Stock batches
Every product holds individual stock entries — one per purchase batch. Each entry tracks:
- Quantity and unit
- Purchase date and expiry date
- Storage location
- Free-text notes

Add, edit, use and delete entries from the product detail page. A date is required unless you tick that there is none; month and year are enough. An entry without a date is saved as `9999-12-31`. Expiry status is color-coded inline.

### Water tracking
Water is a single product with its own page. The first visit asks for a target; after that, batches work the same as food. Days of supply are not calculated.

### Working offline
The app can be installed as a PWA, and opens without a connection once you have logged in on the device.

- Data from the last visit is shown from IndexedDB.
- Changes are queued on the device, marked as pending, and sent when the server is back.
- The queue is kept if your login has ended, if the account may not write, or if the server has a problem. The app says what is needed. Logging out keeps it too.
- A change that the server calls invalid, or whose product is gone, is removed, and the app tells you.
- If someone else changed the same entry meanwhile, your change wins and the app tells you.

### Theme
Light or dark, chosen in the menu.

### Localization
Swedish (default) and English, switchable at any time. The selected language persists in `localStorage` and affects date formatting throughout the app.

## Stack

| | |
|---|---|
| React 19 + TypeScript 5.9 | UI |
| Vite 7 | Dev server & build |
| React Router v7 | Client-side routing |
| TanStack Query v5 | Server-state & caching |
| Axios | HTTP client |
| Dexie | IndexedDB: cached data and queued changes |
| vite-plugin-pwa | Service worker and install support |
| Tailwind CSS v4 | Styling (via `@tailwindcss/vite`) |
| i18next + react-i18next | Translations |

## Development

Requires the backend running on `http://localhost:8080`. Vite proxies `/api` → `http://localhost:8080` (strips the prefix). Log in with `admin` / `admin` or `user` / `user`.

```bash
npm install
npm run dev       # dev server at http://localhost:5173
npm run build     # type-check + production build → dist/
npm run lint      # ESLint
npm test          # Vitest, watch mode (add -- --run for a single run)
npm run preview   # serve the production build locally
```

## Routes

| Path | Page |
|------|------|
| `/` | Dashboard |
| `/food` | Food product list with category filter |
| `/food/new` | Create food product (admin) |
| `/food/:id` | Product detail — stock batches, add/delete entries |
| `/food/:id/edit` | Edit food product (admin) |
| `/water` | Water detail page (singleton product) |
| `/water/edit` | Edit water product (admin) |

## Docker

The `Dockerfile` builds from source (suitable for local use):

```bash
docker build -t prepper-frontend .
docker run -p 8080:80 prepper-frontend
```

The `Dockerfile.serve` is used by CI — it copies the pre-built `dist/` from the runner into nginx, avoiding an npm install inside QEMU.

## Kubernetes / Helm

The Helm chart lives in `helm/prepper-frontend/`. The only required value is `backend.url`:

```bash
helm upgrade --install prepper-frontend ./helm/prepper-frontend \
  --set image.tag=0.1.0 \
  --set backend.url=http://prepper-backend:8080
```

nginx is configured via a Helm ConfigMap that templates `backend.url` into the reverse proxy. The fallback `nginx.conf` (used in plain Docker) proxies to `localhost:8080`.

If the app is served under a path, set `basePath` (for example `/prepper/`) and have the ingress strip it. The login cookie is limited to that path. The ingress must pass on `Host` and set `X-Forwarded-Proto`, or the backend rejects every change with a `403`.

Ingress is disabled by default:

```bash
--set ingress.enabled=true \
--set "ingress.hosts[0].host=prepper.example.com"
```

## CI/CD

CI and releases are shared by the whole monorepo; see [RELEASING.md](../RELEASING.md).
