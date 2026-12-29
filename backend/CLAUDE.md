# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Dev mode (live reload, Dev UI at http://localhost:8080/q/dev/)
./mvnw quarkus:dev

# Run tests
./mvnw test

# Run a single test class (-Dsurefire.failIfNoSpecifiedTests=false is required:
# -am also builds core, which has no tests, and surefire fails there without it)
./mvnw test -pl rest -am -Dtest=ProductResourceTest -Dsurefire.failIfNoSpecifiedTests=false

# Run integration tests (requires packaged app)
./mvnw verify -Dquarkus.package.jar.type=uber-jar

# Build
./mvnw package

# Format code (Spotless / Google Java Format)
./mvnw spotless:apply

# Check formatting without applying
./mvnw spotless:check
```

## Architecture

Multi-module Maven project with a strict layered separation:

- **`core/`** — Domain logic and data access, split into two sub-packages:
  - `se.oskr.core.domain` — JPA entities (`Product`, `StockEntry`, `Household`, `Place`, `User`) and enums (`Access`, `Category`, `Unit`, `Area`, `Tracking`, `Answer`)
  - `se.oskr.core.service` — Application-scoped services (`ProductService`, `StockService`, `PlaceService`, `HouseholdService`, `BackupService`, `ReminderService`, `PushService`, `SupplyMetrics`, `UserService`) with transactional methods
- **`rest/`** — HTTP layer only. The OpenAPI spec (`rest/src/main/resources/openapi.yaml`) is the source of truth; JAX-RS interfaces are **generated** by the OpenAPI Generator Maven plugin during build. `ProductResource` and `StockResource` implement the generated interfaces.
- **`app/`** — Aggregator module. Brings together `core` and `rest`, holds `application.properties` and `import.sql`.

**Key pattern:** Add an endpoint by updating `openapi.yaml` first, then implement the generated interface in `rest/`. Business logic goes in a service in `core/`.

## Database

PostgreSQL, accessed via Hibernate ORM Panache. In dev/test mode, Quarkus Dev Services automatically starts a PostgreSQL container — no local database setup needed.

Flyway owns the schema: `core/src/main/resources/db/migration/`, run at startup in dev, test and prod alike. Hibernate is set to `validate`, which catches missing tables and columns but **not** check constraints or nullability. So any new enum value or changed `@Column(nullable)` needs a migration, and `SchemaTest` and `HouseholdResourceTest` cover the enums. Never edit a released migration.

A `Product` is a need on the checklist: an amount, or something one has or lacks (`tracking`). `targetPerPersonDay` is set when its target follows the household; `targetQuantity` is worked out from it, so change them together, through `ProductService` or `HouseholdService`.

A `StockEntry` is `packageCount` packages of `quantity` each, so amounts are always the product of the two. Change the count through `StockService.changeCount`: it is relative, and the `operation` table makes a repeated request harmless. `PlaceService` locks the `place` table while it changes it, so that boxes cannot end up inside boxes.

`ReminderService` runs daily and decides what to send; `PushService` encrypts and sends it. The key pair for push is made on first use and kept in the `pushkey` table. Replacing it silences every phone until notifications are turned on again there. `app.push.endpoints` limits which addresses the server will call; do not loosen it. The scheduler is off in tests, which call `remind(date)` instead.

The backup job, which lives in the `infrastructure` repo, sets `backup.finishedat` directly in the database. Renaming that table or column needs a change there too, or the app will warn that backups have stopped.

`SupplyMetrics` holds the numbers that Grafana shows, on the management port (9000), never on 8080, which the web app's proxy opens to the internet. Keep names out of them. It repeats sums that the web app does itself to work offline (`needStatus`, `waterSupply`, `foodSupply`), so change them together. The dashboard is in the `infrastructure` repo (`tools/dashboards.py`) and uses the metrics by name.

There is no seed data: `app/src/main/resources/import.sql` is intentionally empty, and stock is added through the API.

Production configuration is supplied via environment variables: `DB_URL`, `DB_USER`, `DB_PASSWORD` for the datasource, and `APP_ADMIN_PASSWORD` for the built-in `admin` (defaulting to `admin` in dev), applied by `Startup.java` at every start. Other people are rows in `users`, added through `/accounts`.

A login cookie holds `User.sessionKey`, not the username. Anything that should log a person out must go through `UserService.endLogins`, which also ends the reminders. Only a hash of an invite's token is stored; never log the token.

## OpenAPI Code Generation

The `rest` module runs `openapi-generator-maven-plugin` (jaxrs-spec, interface-only) targeting packages `se.oskr.api` (interfaces) and `se.oskr.model` (models). Generated sources are produced during `generate-sources` phase and should not be edited manually.

`useBeanValidation=true`, so the `required:` lists in the spec become `@NotNull` on the generated models and `@Valid @NotNull` on the body parameters — the spec is what actually enforces required fields at runtime (via `quarkus-hibernate-validator`). Do not hand-write null checks in the resources for fields the spec already marks required; mark them required in the spec instead.

The generator groups operations by the **first path segment**, not by tag (`useTags` is not enabled): `/products/...` → `ProductsApi`, `/stock/...` → `StockApi`, `/household` → `HouseholdApi`, `/places` → `PlacesApi`, `/push/...` → `PushApi`, `/me` → `MeApi`, `/accounts` → `AccountsApi`, `/backup` → `BackupApi`, `/invites/...` → `InvitesApi`. `ProductResource`, `StockResource`, `HouseholdResource`, `MeResource` and `LogoutResource` implement these. `POST /login` is handled by Quarkus form authentication, not by a resource. Tags are still worth setting correctly — client generators and doc tools group by tag, so `/me` carries tag `Auth` to land in an `AuthApi` client class. `dateLibrary: java8` is set so date fields use `java.time.LocalDate`.

HTTP settings (Basic auth, the web app's session cookie, CORS, proxy headers) live in `rest/src/main/resources/META-INF/microprofile-config.properties`, shared by tests and production. Do not move them to `app/`, where the tests would not see them.

`@QuarkusTest` tests live in the `rest` module and use `.auth().preemptive().basic(...)`, since a `401` carries no challenge. Auth uses a custom `UserIdentityProvider` (in `rest`) that delegates to `UserService` (in `core`) — this avoids `quarkus-security-jpa`'s `ApplicationIndexBuildItem` scanning limitation. The `rest` test classpath needs `rest/src/test/resources/application.properties`, which sets `quarkus.datasource.db-kind=postgresql` and `app.auth.admin-password`; `ReadOnlyUser` adds `user` / `user`, who may only read. The schema comes from the same migrations as in production.

## Releases

All components of the monorepo share one version, bumped by `release-hooks` in the repo root. See `../RELEASING.md`.

## Documentation

`README.md` (overview, API, dev workflow), `API_CLIENT.md` (client/mobile integration guide), `DEPLOY.md` (Kubernetes), `../RELEASING.md` (release flow). Keep them in sync when changing config, env vars, or endpoints — the API table in `README.md` and the Helm value table in `DEPLOY.md` are the two that drift most easily. `API_CLIENT.md` documents server-side business rules (the 25% low-stock threshold, the 30-day expiry window, PUT's replace-all semantics) that clients are told not to reimplement — if you change any of those, update it.
