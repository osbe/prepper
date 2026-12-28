# prepper-mobile

Offline-first PWA for the prepper inventory. Data is kept in IndexedDB (Dexie) and synced with the backend API; the server address and login are set in the app's settings.

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api to http://127.0.0.1:8080
npm run lint
npm run build
```

`src/services/syncService.ts` holds the sync logic and `src/api/prepperApi.ts` the API client. See [`../backend/API_CLIENT.md`](../backend/API_CLIENT.md) for the API's rules.

Not finished, so do not rely on them:

- The barcode scanner is simulated. It does not use the camera.
- In the readiness history, January to May are fixed example numbers.
- It works out low stock and expiry itself, although the API guide says to use the server's answer, so the two can differ.
- The login is stored unencrypted in the browser, and starts as `admin` / `admin`.

The `Dockerfile` serves the build with nginx, but nothing publishes or deploys it yet.
