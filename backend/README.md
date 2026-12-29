# prepper-backend

REST API for tracking a household emergency supply — what you stock, how much of it you want on hand, and what is about to expire.

You define **products** (e.g. "Canned tomatoes", target 20 cans) and record **stock entries** against them (12 cans, bought 2026-01-04, expires 2027-06-01, stored in the basement). The API then answers the questions that actually matter: what has expired, what expires soon, and what has run low against its target.

Built with [Quarkus](https://quarkus.io/) 3.31 on Java 21, backed by PostgreSQL.

## Quickstart

```bash
./mvnw quarkus:dev
```

That's it — no local database setup. In dev and test mode Quarkus Dev Services starts a PostgreSQL container automatically.

The API is on <http://localhost:8080>, the Dev UI on <http://localhost:8080/q/dev/>.

Every endpoint requires a login, HTTP Basic Auth being the simplest. The built-in user is `admin`, with the password `admin` in dev:

```bash
curl -u admin:admin http://localhost:8080/products
```

Create a product and add stock to it:

```bash
curl -u admin:admin -X POST http://localhost:8080/products \
  -H 'Content-Type: application/json' \
  -d '{"name":"Canned tomatoes","category":"PRESERVED_FOOD","unit":"CANS","targetQuantity":20}'

curl -u admin:admin -X POST http://localhost:8080/products/1/stock \
  -H 'Content-Type: application/json' \
  -d '{"count":12,"quantity":1,"expiryDate":"2027-06-01","location":"Basement"}'
```

## API

The full contract is in [`rest/src/main/resources/openapi.yaml`](rest/src/main/resources/openapi.yaml) — that file is the source of truth, not the Java code. There is no Swagger UI: `quarkus-smallrye-openapi` is deliberately not a dependency, since the spec is hand-written input to code generation rather than something derived from the code. Read it directly or point any OpenAPI viewer at it.

| Method | Path | Description |
|---|---|---|
| `POST` | `/login` | Start a session, for the web app. Handled by Quarkus, so not in the spec's paths |
| `POST` | `/logout` | End the session |
| `GET` | `/me` | The authenticated user, their roles, and whether they may write |
| `PUT` | `/me/password` | Change one's own password |
| `POST` | `/me/logout-everywhere` | End all one's own sessions |
| `POST` | `/invites/find`, `/invites/accept` | See who an invite is for, and choose a password with it. No login needed |
| `GET` | `/accounts` | People who may use the app |
| `POST` | `/accounts` | Add a person. Answers with an invite |
| `PUT` | `/accounts/{id}/access` | Change what a person may do |
| `POST` | `/accounts/{id}/invite` | New invite, for a forgotten password |
| `DELETE` | `/accounts/{id}` | Remove a person and end their sessions |
| `GET` | `/household` | The household (people and days), or `404` before it is set up |
| `PUT` | `/household` | Set up or change the household. Recalculates the targets that follow it |
| `GET` | `/products` | List products (optional `?category=`), each with its `currentStock` |
| `POST` | `/products` | Create a product |
| `GET` | `/products/{id}` | Get one product with current stock |
| `PUT` | `/products/{id}` | Update a product |
| `PUT` | `/products/{id}/answer` | Have it, missing it, or not needed |
| `DELETE` | `/products/{id}` | Delete a product **and all its stock entries** |
| `GET` | `/products/{id}/stock` | Stock entries for a product, oldest expiry first |
| `POST` | `/products/{id}/stock` | Add a stock entry |
| `PUT` | `/stock/{id}` | Replace all fields of a stock entry |
| `POST` | `/stock/{id}/count-changes` | Take packages or put them back. Safe to repeat |
| `PUT` | `/products/{id}/place` | Say where a thing on the checklist is kept |
| `PUT` | `/stock/{id}/place` | Move a stock entry |
| `PUT` | `/stock/{id}/check` | Note that a stock entry is still there |
| `PATCH` | `/stock/{id}` | Update only the quantity per package |
| `DELETE` | `/stock/{id}` | Delete a stock entry (fully consumed) |
| `GET` | `/stock/expired` | Entries whose expiry date has passed |
| `GET` | `/stock/expiring?days=N` | Entries expiring within N days (`days` defaults to 30) |
| `GET` | `/stock/low` | Products running low against their target |
| `GET` | `/stock/known` | Everything bought so far, as suggestions |
| `GET` | `/places` | Places, and boxes that stand in them |
| `PUT` | `/places` | Add a place, or move a box with everything in it |
| `PUT` | `/places/{id}` | Rename a place |
| `DELETE` | `/places/{id}` | Delete an empty place |
| `GET` | `/backup` | When the database was last backed up |
| `GET` | `/push/key` | Key that a browser needs to subscribe to notifications |
| `POST` | `/push/subscribe`, `/push/unsubscribe` | Turn reminders on or off for a phone or browser |
| `POST` | `/push/test` | Send a test notification |

Health checks are exposed separately at `/q/health` (plus `/q/health/live` and `/q/health/ready`, which the Helm chart's probes use). They require no authentication.

`/q/metrics`, on port **9000**, has numbers for Prometheus or VictoriaMetrics: how long water and food last, the checklist by area, packages by date, what is put in and taken out, and the age of the last backup (`SupplyMetrics`). They hold no names of things or people, and are worked out once a minute. The port has no login, so do not expose it. It is separate because the web app's proxy passes on everything under `/api/` to port 8080.

### Authentication and roles

HTTP Basic Auth for apps and scripts, or a session cookie for the web app, backed by users in the database. Three roles:

- **`user`** — read-only. All `GET` endpoints except `/accounts` and `/backup`.
- **`admin`** — also all writes to the supplies.
- **`manager`** — also `/accounts` and `/backup`.

People are added in the app and choose their own password with an invite. The user `admin` is built in, has all three roles and cannot be changed through the API. It is the way in for the first login, and if everyone has forgotten their password. Its password comes from `APP_ADMIN_PASSWORD` (`admin` in dev) and is applied at every start.

Unauthenticated requests get `401`, and requests without the needed role `403`. After 10 wrong passwords in 15 minutes from one address, more get `429` (`LoginLimiter`). The count is in memory, so it assumes one replica, and it relies on the proxy to set `X-Forwarded-For` itself.

Basic clients send the header on every request. The web app instead sends the password once, to `POST /login`, and gets an encrypted, HttpOnly cookie; see [API_CLIENT.md](API_CLIENT.md#session-cookie-web-app). `GET /me` is the credential check: `200` returns the username, roles, `canWrite` and `canManage`, `401` means the credentials are wrong. Clients should gate write UI on `canWrite` rather than on the username.

```bash
curl -u admin:admin http://localhost:8080/me
# {"username":"admin","roles":["admin","manager","user"],"canWrite":true,"canManage":true,"isBuiltIn":true}
```

### Business rules worth knowing

These are computed by the backend and are not configurable:

- **Low stock** (`GET /stock/low`) means current stock is **below 25% of the product's target quantity**. Results are sorted by fill ratio, emptiest first. A product with a target quantity of `0` is never low — nothing is below zero — so it never appears here even with no stock at all. Neither does a product marked as not needed, or one that is not counted by amount.
- **`expiryStatus`** on a stock entry is `EXPIRED` once the expiry date has passed, `APPROACHING` when it falls within the next **30 days**, and `null` otherwise. It is intended to be combined with the product category as an i18n key by the frontend, e.g. `action.WATER.APPROACHING`.
- `expiryDate` is **required** when creating or replacing a stock entry, so entries made through the API always have one. The database requires it too.
- `/stock/expired` and `/stock/expiring` never overlap: an entry expiring **today** counts as expiring, not expired. Both are ordered oldest expiry first.
- **Targets can follow the household.** They are kept as an amount per person and day, and recalculated when the household changes. At the first setup every existing amount starts to follow, taken to be for 7 days.
- **Boxes** are places that stand in another place, one level deep. Entries name their place in `location`; an unknown name creates it, and case does not matter.
- **Reminders** go out as push notifications at 17:00 Swedish time: when an item has not been checked for `checkEveryMonths`, at most once a month, and when items expire within 30 days, once per item and at most once a week. The time and time zone are `app.reminder.cron` and `app.reminder.time-zone`.
- **Late backups** give those who manage people a notification at the same time every day, when the last good one is more than two days old. The backup job has to report each one; see [DEPLOY.md](DEPLOY.md#backups).
- Deleting a product cascades to every stock entry belonging to it.

### Validation

Field constraints are declared in the OpenAPI spec and enforced by Bean Validation — the generator emits `@NotNull`, `@Size` and `@DecimalMin` from the `required:`, `maxLength:` and `minimum:` entries, so the spec is what the code checks. Quantities and target quantities must be `>= 0`, and the string fields are capped at 255 characters to match their `varchar(255)` columns. Two shapes of `400` come back:

- **A missing required field** returns JSON: `{"title": "Constraint Violation", "status": 400, "violations": [{"field": "createProduct.productRequest.name", "message": "must not be null"}]}`
- **A value that is not accepted** — an unknown category or unit, say — returns a plain-text message.

## Architecture

Three Maven modules, layered strictly:

```
core/   domain entities (Product, StockEntry, Household, Place, User) + services — no HTTP
rest/   JAX-RS resources, auth, OpenAPI spec — no business logic
app/    aggregator: runnable app, configuration, Helm chart, Dockerfiles
```

**The OpenAPI spec drives the HTTP layer.** `openapi-generator-maven-plugin` generates the JAX-RS interfaces (`se.oskr.api`) and DTOs (`se.oskr.model`) into `rest/target/generated-sources/` at build time; `ProductResource`, `StockResource`, `HouseholdResource`, `MeResource` and `LogoutResource` implement those interfaces. Generated sources are never edited by hand.

To add an endpoint: edit `openapi.yaml`, rebuild so the interface regenerates, implement the new method in the matching resource, and put the logic in a service in `core/`. The `jaxrs-spec` generator groups operations by the **first path segment**, not by tag — `/products/...` → `ProductsApi`, `/stock/...` → `StockApi`, `/household` → `HouseholdApi`, `/me` → `MeApi`. Tags still matter for client generators and documentation, which do group by tag.

Authentication uses a custom `UserIdentityProvider` rather than `quarkus-security-jpa`, because that extension only scans entities in the application's own module and would not see `User` in `core/`. `SessionIdentityProvider` looks up the session cookie, which holds the user's `sessionKey`. A new key ends all of that user's sessions.

HTTP settings (login, CORS, proxy headers) are in `rest/src/main/resources/META-INF/microprofile-config.properties`, so the tests in `rest/` run with the same ones as production. The rest is in `app/`'s `application.properties`.

### Database

PostgreSQL via Hibernate ORM Panache. Flyway owns the schema: the files in `core/src/main/resources/db/migration/` run in order at startup. Hibernate only checks that the result fits the entities and refuses to start otherwise. To change an entity or an enum, add a new `V<n>__<what>.sql`; never edit one that has been released. There is no seed data — `import.sql` is intentionally empty, and stock is added through the API.

## Development

```bash
./mvnw quarkus:dev                                  # dev mode, live reload
./mvnw test -pl rest -am                            # tests (-am builds core first)
./mvnw verify -Dquarkus.package.jar.type=uber-jar   # integration tests, against the packaged app
./mvnw spotless:apply                               # format (Google Java Format)
./mvnw package                                      # build

# A single test class. -Dsurefire.failIfNoSpecifiedTests=false is required: -am also
# builds core, which has no tests, and surefire fails there without it.
./mvnw test -pl rest -am -Dtest=ProductResourceTest -Dsurefire.failIfNoSpecifiedTests=false
```

`@QuarkusTest` tests live in `rest/`; they authenticate with `.auth().preemptive().basic("admin", "admin")`, or `"user", "user"` for someone who may only read (`ReadOnlyUser`). CI runs `spotless:check`, the test suite, and a package build on every push and PR to `main` — formatting failures break the build, so run `spotless:apply` before pushing.

### Configuration

| Environment variable | Used in | Description |
|---|---|---|
| `DB_URL` | prod | JDBC URL, e.g. `jdbc:postgresql://host:5432/prepper` |
| `DB_USER` | prod | Database username |
| `DB_PASSWORD` | prod | Database password |
| `APP_ADMIN_PASSWORD` | all | Seeded admin password, defaults to `admin` |
| `APP_SESSION_KEY` | all | Encrypts the web app's session cookie, at least 16 characters. If it is not set, a new one is made at every start and everyone has to log in again. The chart generates it |
| `CORS_ORIGINS` | all | Comma-separated browser origins allowed to call the API. Defaults to the common localhost dev-server and Capacitor/Ionic origins. Never set it empty — Quarkus allows *every* origin when none are configured |

In dev and test none of these need to be set.

## Packaging

```bash
./mvnw package
java -jar app/target/quarkus-app/quarkus-run.jar
```

This produces `quarkus-run.jar` in `app/target/quarkus-app/` — not an über-jar, since dependencies are copied into `app/target/quarkus-app/lib/`. For a single self-contained jar, build with `-Dquarkus.package.jar.type=uber-jar` and run `java -jar app/target/*-runner.jar`.

A native executable can be built with `./mvnw package -Dnative`, or `-Dnative -Dquarkus.native.container-build=true` without a local GraalVM. See the [Quarkus Maven tooling guide](https://quarkus.io/guides/maven-tooling).

## Deployment and releases

- [API_CLIENT.md](API_CLIENT.md) — building a frontend or mobile app against this API: auth flow, write semantics, business rules, and what the API deliberately does not do.
- [DEPLOY.md](DEPLOY.md) — running it on Kubernetes, from a local cluster to the published Helm chart.
- [RELEASING.md](../RELEASING.md) — cutting a release, and what the tag triggers.

Docker images are published to `ghcr.io/osbe/prepper-backend` and Helm charts to `oci://ghcr.io/osbe/charts` on every tagged release.
