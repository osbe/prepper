# prepper-mobile

Offline-first PWA for the prepper inventory. Data is kept in IndexedDB (Dexie) and synced with the backend API; the server address and login are set in the app's settings.

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api to http://127.0.0.1:8080
npm run lint
npm run build
```

`src/services/syncService.ts` holds the sync logic and `src/api/prepperApi.ts` the API client. See [`../backend/API_CLIENT.md`](../backend/API_CLIENT.md) for the API's rules.

The `Dockerfile` serves the build with nginx, but nothing publishes or deploys it yet.
