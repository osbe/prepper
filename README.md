# prepper

Tracks a household emergency supply: what you stock, how much you want on hand, and what is about to expire.

| Directory | What it is |
|---|---|
| [`backend/`](backend/README.md) | REST API: Quarkus, Java 21, PostgreSQL |
| [`frontend/`](frontend/README.md) | React web app |
| [`mobile/`](mobile/README.md) | Offline-first PWA that syncs with the same API. Built in CI, not published or deployed |

`backend/API_CLIENT.md` describes what a client needs to know about the API.

[ROADMAP.md](ROADMAP.md) says what comes next, and which app leads.

## Local development

```bash
(cd backend && ./mvnw quarkus:dev)               # http://localhost:8080, starts its own PostgreSQL
(cd frontend && npm install && npm run dev)      # http://localhost:5173, proxies /api to the backend
(cd mobile && npm install && npm run dev)        # also 5173, so run one client at a time
```

## Releases and deployment

All components share one version. A `v*.*.*` tag publishes the backend and frontend images and Helm charts; see [RELEASING.md](RELEASING.md). Cluster configuration lives in the separate `infrastructure` repo, where Flux deploys new chart versions automatically.

## History

Backend and frontend were imported from `osbe/prepper-backend` and `osbe/prepper-frontend` with their history. Their old tags are prefixed, for example `backend-v0.12.0` and `frontend-v0.26.3`.
