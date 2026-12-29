# Prepper Frontend

React web app for a household emergency supply: track food and water, see what is about to expire, and what is running low.

## Features

### Login
Log in as `admin` (can change things) or `user` (read-only, with the editing controls hidden). The server keeps you logged in with a cookie for 30 days from last use. The password is not stored.

### Checklist (start page)
Shows whether the household would manage the days it has chosen: water, food, heat, light, information, health, cash and papers.

- The first time, it asks how many people and days, and creates a list from the official Swedish advice. Water and food that are already there are kept.
- A need is either an **amount** with a target, or something you **have or lack**. Mark what does not concern you as "not for us". You can add your own, and edit or remove any of them.
- Targets can follow the number of people and days.
- **Do this next** points out what matters most.
- Items past their best-before date, or within 30 days of it, are listed below.

Answers can be given offline. Changing the household needs the server.

### Food inventory
Products in four categories: preserved food, dry goods, freeze-dried and staples. Each has a unit and a **target quantity**.

Everything else on the checklist opens from there.

### Adding items
"Lägg till" is made for standing at the shelf: name, count, size, best before and place, then straight on to the next item. Items bought before are suggested. A date is required unless you say that there is none; month and year are enough. An item without a date is saved as `9999-12-31`.

"Ta 1" takes one package and can be undone. Two people who each take one offline have taken two.

### Places
Every item can have a place. A box is a place that stands in another place, so moving the box moves everything in it. Several items can be moved at once. New places can be added wherever a place is chosen.

### Crisis
Everything the household has, where it is and how long water and food last. It is read-only, works offline and can be printed. Light comes first.

- **Water** is counted per person and day as in the checklist. Water past its date is left out.
- **Food** is weighed against the checklist, so the number of days is a rough estimate. Food past its best before counts.
- Things that are only ticked off, such as a torch, can have a place too. It is set on the checklist once the answer is "Have it", or on the Places page.

### Checking the supplies
A round goes place by place: still here, another count, or gone. One tap can confirm a whole place. It works offline and several people can share it, since what counts as this round is everything checked in the last 30 days.

The household chooses how often. The start page says when it is time, and each phone can turn on notifications under "Kolla förrådet". They also tell about items that expire within 30 days. An iPhone only allows them when the app is on the home screen.

### Supplies
Everything in one list: by date, with what to eat first at the top, or by need, with how much there is of each. Search finds items by name, note, need, kind of food, place or box.

Water works like any other need. When water is added, a date half a year ahead is suggested as a reminder to change it.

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
| `/` | Checklist |
| `/add` | Add items (admin). `?need=ID` chooses what they count towards |
| `/crisis` | What there is, where, and how long it lasts. Printable |
| `/check` | A round through the places, and reminder settings |
| `/places` | Places, boxes and what is in them |
| `/supplies` | Everything in store. `?by=need` groups by need, `?q=` searches |
| `/supplies/:id` | One need and its items |
| `/food`, `/water` | Lead to `/supplies`, for links saved before version 0.32 |

## Energy in food

How long the food lasts is worked out from kcal, in `src/components/energy/foodEnergy.ts`. The usual values come from [Livsmedelsverkets livsmedelsdatabas](https://www.livsmedelsverket.se/en/about-us/open-data/food-composition-data/) (CC BY 4.0). They are built in, so nothing is looked up while the app runs.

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
