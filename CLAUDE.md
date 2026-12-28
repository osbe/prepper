# CLAUDE.md

Monorepo with `backend/` (Quarkus), `frontend/` (React SPA) and `mobile/` (React PWA). Run each component's commands from its own directory; `backend/CLAUDE.md` and `frontend/CLAUDE.md` hold the details.

- Both clients call the backend API. When the API changes, update `backend/rest/src/main/resources/openapi.yaml`, `backend/API_CLIENT.md` and both clients in the same change.
- All components share one version. Never edit versions by hand; `release-hooks` owns them (see `RELEASING.md`).
- Pushing a `v*.*.*` tag deploys to production: Flux installs new charts automatically.
- Image and chart names (`prepper-backend`, `prepper-frontend`) are referenced by the separate `infrastructure` repo. Do not rename them.
