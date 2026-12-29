# Building a client against prepper-backend

Everything a frontend or mobile app needs to talk to this API correctly. The machine-readable
contract is [`rest/src/main/resources/openapi.yaml`](rest/src/main/resources/openapi.yaml); this
document covers the parts a spec cannot express — write semantics, server-side business rules,
and what the API deliberately does not do.

---

## 1. Scope and constraints

Read this first. It rules out a lot of app designs.

- **Personal accounts, one shared household.** Someone who manages people adds a person and gets an
  invite, with which that person chooses a password. The built-in `admin` is a spare key whose
  password is set on the server. There is no open registration and no email.
- **Nothing in the inventory is scoped per person.** Every authenticated caller sees the same
  supplies, and the server does not store who changed what.
- This is a single-household tool. Expect tens to hundreds of products, not thousands.

## 2. Reaching the server

The spec's `servers:` block lists two entries:

| URL | When |
|---|---|
| `http://localhost:8080` | `./mvnw quarkus:dev`, or `kubectl port-forward -n prepper svc/prepper-backend 8080:8080` |
| `{scheme}://{host}` | A deployed instance — substitute your own host |

**There is no ingress in this repo.** `app/helm/values.yaml` sets `service.type: ClusterIP` and
`app/helm/templates/` contains no `ingress.yaml`, so a fresh `helm install` produces a service
reachable only from inside the cluster. Before a mobile app can reach it, someone must put an
Ingress, LoadBalancer, or tunnel in front of it — that happens outside this repo (in the
`infrastructure` repo, see [DEPLOY.md](DEPLOY.md)).

Make the base URL a build-time or settings-screen configuration value. Do not hardcode
`localhost`: it works in the simulator and fails on a physical device, which is a confusing
failure to debug. On Android, note that an emulator reaches the host machine at `10.0.2.2`,
not `localhost`.

Use HTTPS in production. Basic Auth sends the password in a trivially reversible base64 header
on every single request; over plain HTTP it is exposed on the wire.

## 3. Authentication

There are two ways in. Apps and scripts use HTTP Basic, described first. The web app uses a
[session cookie](#session-cookie-web-app).

HTTP Basic works on every endpoint except the health checks, which need no login. Send the
header on every request, without waiting for a `401`:

```
Authorization: Basic base64(username + ":" + password)
```

### Login flow

With HTTP Basic there is no token and no session. "Logging in" means: collect credentials, verify them
once against `GET /me`, and store them for reuse.

```
GET /me
Authorization: Basic ...

200 → {"username": "Anna", "roles": ["admin", "user"], "canWrite": true, "canManage": false, "isBuiltIn": false}
401 → credentials are wrong
```

`GET /me` is the only endpoint whose purpose is credential checking; it is cheap and touches no
inventory data. Use it for the login screen and for a "test connection" action in settings.

### Role gating

| A person's `access` | `roles` | May |
|---|---|---|
| `READ` | `user` | Read |
| `WRITE` | `user`, `admin` | Also change the supplies |
| `MANAGE` | `user`, `admin`, `manager` | Also add and remove people |

**Gate write UI on `canWrite` from `GET /me`, and people on `canManage`, never on the username.**

A caller that lacks the role gets `403` with an empty body. Changed access applies at once, so
this can also happen to a client that gated its UI correctly. Fetch `/me` again then.

### Invites

`POST /accounts` and `POST /accounts/{id}/invite` answer with a token that is shown only once. It
works once, for 3 days, and a new one replaces it. `POST /invites/find` says who it is for, and
`POST /invites/accept` sets the password (10 characters to 72 bytes). Neither needs a login. The
web app puts the token after the `#` in a link, so that it does not end up in access logs.

Usernames are compared without regard to case, and cannot contain a colon.

### Too many wrong passwords

After 10 wrong passwords in 15 minutes from one address, every request with a password from there
gets `429`, also with the right one. `Retry-After` says how many seconds to wait. Sessions are not
affected. **Never resend credentials that got a `401`**, or a client locks out everyone behind the
same router.

### Storing credentials

Store them in the platform secure store: **Keychain** on iOS, **EncryptedSharedPreferences** or
the Keystore on Android, `expo-secure-store` under Expo, `flutter_secure_storage` under Flutter.
Not `UserDefaults`, not `SharedPreferences`, not `AsyncStorage`, not a plain file.

A `401` carries no `WWW-Authenticate` header, so browsers and WebViews do not open their own
login dialog. It also means that HTTP clients which only send credentials when challenged must be
told to send them up front ("preemptive" authentication).

### Session cookie (web app)

A web page has no secure store, so the web app does not keep the password. It logs in once and
the browser holds an encrypted cookie that scripts cannot read:

```
POST /login     Content-Type: application/x-www-form-urlencoded
j_username=admin&j_password=...

200 → Set-Cookie: prepper-session=...; HttpOnly; SameSite=Strict; Secure
401 → credentials are wrong
429 → too many wrong passwords

POST /logout
204 → the cookie is expired
```

- The session lasts 30 days from its last use. `Secure` is set when the request came over HTTPS.
- The user is looked up on every request, so changed access applies at once.
- Logging out removes the cookie from that browser. `POST /me/logout-everywhere`, a new password,
  and removing the person end all of that person's sessions on the server, and the reminders to
  their phones. Changing the admin or database password under Helm logs everyone out.
- `SameSite=Strict` means the page and the API must share a site. The web app reaches the API
  through its own origin, at `/api`.

## 4. Data model

### Product

What you want to stock, and how much of it.

| Field | Type | Notes |
|---|---|---|
| `id` | int64 | |
| `name` | string | 1–255 chars |
| `category` | enum | see below |
| `unit` | enum | see below |
| `targetQuantity` | double | ≥ 0. How much you want on hand |
| `currentStock` | double | **read-only, server-computed** — the sum of `count × quantity` over its stock entries |
| `notes` | string | ≤ 255 chars |
| `area` | enum | Part of the checklist. From the category if left out on create |
| `tracking` | enum | `AMOUNT` (default) or `CHECK`: something one has or lacks. A `CHECK` has target `0` |
| `answer` | enum\|absent | Set through `/products/{id}/answer`. `NOT_NEEDED` works for any product |
| `kcalPer100` | int\|absent | 0–900. Usual energy of 100 g, or of 100 ml for `LITERS` |
| `followsHousehold` | boolean | Whether the target changes with the household. `false` until there is one |

`currentStock` is derived, never sent. It appears on `Product` responses but not on
`ProductRequest`.

### StockEntry

A specific batch you actually own, belonging to one product.

| Field | Type | Notes |
|---|---|---|
| `id` | int64 | |
| `productId` | int64 | read-only; set by the route you POST to |
| `quantity` | double | ≥ 0. The amount in **one** package |
| `count` | int | ≥ 1. Number of packages. Left out: `1` on create, unchanged on PUT |
| `subType` | string | ≤ 255 chars. Variant, e.g. `"Spaghetti"` for a Pasta product |
| `purchasedDate` | date | `YYYY-MM-DD`, optional |
| `expiryDate` | date | `YYYY-MM-DD`, **required on create and on PUT** |
| `location` | string | ≤ 255 chars. The name of a place. An unknown name creates it |
| `operationId` | uuid | Only in requests. Send the same one when repeating a create, see section 6 |
| `notes` | string | ≤ 255 chars |
| `kcalPer100` | int\|absent | 0–900. From the package. Absent: use the product's |
| `checkedOn` | date\|absent | **read-only**. When someone last saw that it is still there. Today when created |
| `expiryStatus` | enum\|null | **read-only, server-computed** — `EXPIRED`, `APPROACHING`, or absent |

One product has many stock entries. There is no nesting beyond it.

### Place

`id`, `name` and `inside`. A box is a place with `inside` set to the name of the place it stands in,
one level deep. Names are unique, regardless of case.

`PUT /places` with `{"name": "Box 1", "inside": "Garage"}` creates what is missing, and otherwise
moves the box. Its contents follow, since entries only refer to the box.

### KnownItem

`productId`, `name`, `quantity` and maybe `kcalPer100` of everything bought so far, also what is used up. For suggestions.

### Household

`people`, `days`, `checkEveryMonths`, how often the supplies are to be checked, and `kcalPerPersonDay`,
for working out how long the food lasts. The last two can be left out of a PUT and then stay as they are. There is one household, and `GET /household` answers `404` until someone has set it up.

`PUT /household` recalculates every target with `followsHousehold`. The first time, it also:

- makes every existing amount follow the household. Targets are taken to be for the given number of
  people for 7 days, so they are unchanged when `days` is 7
- creates the products in `starterNeeds`, in the same transaction. Later they are ignored, so the
  request is safe to repeat. The server has no list of its own, because it holds no translations

### Enums

Fixed server-side; a value outside these lists is rejected with a `400`.

- `Category`: `WATER`, `PRESERVED_FOOD`, `DRY_GOODS`, `FREEZE_DRIED`, `MEDICINE`, `FUEL`,
  `STAPLES`, `OTHER`
- `Unit`: `LITERS`, `KG`, `CANS`, `PIECES`, `GRAMS`
- `Area`: `WATER`, `FOOD`, `HEAT`, `LIGHT`, `INFORMATION`, `HEALTH`, `PAPERS`, `OTHER`
- `Tracking`: `AMOUNT`, `CHECK`
- `Answer`: `HAVE`, `MISSING`, `NOT_NEEDED`
- `ExpiryStatus`: `APPROACHING`, `EXPIRED`

Render enum values through your own localization layer — they are stable identifiers, not
display strings. The backend never returns human-readable labels.

## 5. Endpoints

| Method | Path | Role | Notes |
|---|---|---|---|
| `GET` | `/me` | user | Current user and roles |
| `PUT` | `/me/password` | user | `204`. `403` if the current one is wrong. Ends this session too, so log in again |
| `POST` | `/me/logout-everywhere` | user | `204`. Ends this session too |
| `POST` | `/invites/find` | none | `{"token": "..."}`. Who the invite is for, or `404` |
| `POST` | `/invites/accept` | none | `204`. `token` and `password` |
| `GET` | `/accounts` | manager | By name |
| `POST` | `/accounts` | manager | `username` and `access`. Answers with an invite. `409` if the name is taken |
| `PUT` | `/accounts/{id}/access` | manager | `{"access": "READ"}` |
| `POST` | `/accounts/{id}/invite` | manager | A new invite, for a forgotten password |
| `DELETE` | `/accounts/{id}` | manager | `204`. Logs the person out everywhere |
| `GET` | `/backup` | manager | `isLate`, and `finishedAt` once a backup job has reported |
| `GET` | `/household` | user | `404` until it is set up |
| `PUT` | `/household` | admin | Sets up or changes it. Recalculates targets |
| `GET` | `/products` | user | Optional `?category=`. Returns everything, unpaginated, oldest first |
| `POST` | `/products` | admin | Returns `200` with the created product, not `201` |
| `GET` | `/products/{id}` | user | |
| `PUT` | `/products/{id}` | admin | Replaces all fields |
| `PUT` | `/products/{id}/answer` | admin | `{"answer": "HAVE"}`. Leave `answer` out to remove it |
| `DELETE` | `/products/{id}` | admin | `204`. **Cascades to every stock entry** |
| `GET` | `/products/{id}/stock` | user | Oldest expiry first |
| `POST` | `/products/{id}/stock` | admin | Returns `200` |
| `PUT` | `/stock/{id}` | admin | Replaces all fields |
| `POST` | `/stock/{id}/count-changes` | admin | `204`. Takes packages or puts them back |
| `PUT` | `/stock/{id}/check` | admin | `{"checkedOn": "2026-12-29"}`. The latest date wins, so the order does not matter |
| `PUT` | `/products/{id}/place` | admin | `{"location": "Hall"}`. Only for tracking `CHECK`, otherwise `400`. The product has it as `location` |
| `PUT` | `/stock/{id}/place` | admin | Place only. `{"location": null}` for none |
| `PATCH` | `/stock/{id}` | admin | Quantity per package only |
| `DELETE` | `/stock/{id}` | admin | `204` |
| `GET` | `/stock/expired` | user | |
| `GET` | `/stock/expiring?days=N` | user | `days` defaults to 30 |
| `GET` | `/stock/low` | user | Returns `Product`s, not stock entries |
| `GET` | `/stock/known` | user | By name |
| `GET` | `/push/key` | user | `publicKey`, for `applicationServerKey` |
| `POST` | `/push/subscribe` | user | `204`. `endpoint`, `p256dh`, `auth` and `language` (`sv`, `en`). Safe to repeat |
| `POST` | `/push/unsubscribe` | user | `204`. `endpoint` |
| `POST` | `/push/test` | user | `204`. `endpoint`. `502` if the push service refuses |
| `GET` | `/places` | user | By name |
| `PUT` | `/places` | admin | Creates or moves. `409` if it would put a box in a box |
| `PUT` | `/places/{id}` | admin | Renames. `409` if the name is taken |
| `DELETE` | `/places/{id}` | admin | `204`. `409` unless empty |
| `GET` | `/q/health` | none | Also `/q/health/live`, `/q/health/ready` |

Successful creates return `200`, not `201`, and carry no `Location` header. Deletes return `204`
with an empty body.

`/q/health` needs no authentication, which makes it the right probe for a "can I reach the
server at all" check — it distinguishes a network or base-URL problem from a credentials
problem.

## 6. Write semantics

### PUT replaces every field

`PUT /products/{id}` and `PUT /stock/{id}` overwrite the whole record. **Any optional field you
omit is written as `null`.** Sending

```json
{"quantity": 6, "expiryDate": "2027-06-01"}
```

to a stock entry that had a `location`, `subType`, `purchasedDate`, and `notes` silently erases
all four. This is the most common way to corrupt data through this API.

Always read the current entity, apply your change to the full object, and send everything back.
The exceptions are `area`, `tracking` and `followsHousehold` on a product: left out, they stay as
they are, so that clients which do not know them cannot erase them. The same goes for `count` on a
stock entry. `answer` is not part of the PUT.

For the common case of "I used some of this", see *Consuming stock* below.

### No optimistic locking

There is no `version` field, no `ETag`, and no `If-Match` support. Concurrent writes are
last-write-wins with no conflict detection, except count changes, which add up. If your app queues edits while offline and replays
them later, it will silently overwrite anything changed in the meantime. Either keep the app
online-only for writes, or reconcile in the client before replaying.

When you replay a queue, only drop an edit once the server has accepted it or called it invalid
(`400`, `404`). On `401`, `403`, `408`, `429`, `5xx` or no answer, keep the queue and stop.

### Consuming stock

Send what changed, not what is left:

```json
POST /stock/{id}/count-changes
{"change": -1, "operationId": "0c6b0f5e-6b1c-4d53-8a55-6f7b0d6b8a10"}
```

Two people who each take one while offline have then taken two. The entry is deleted when none are
left. Make a new `operationId` for each take **before** the first attempt, and use the same one when
you send it again: a repeated ID is accepted but not counted twice. `POST /products/{id}/stock` takes
an `operationId` for the same reason.

`PATCH /stock/{id}` sets the quantity per package, for a package that is partly used.

Entries are returned oldest-expiry-first precisely so you can implement first-expired-first-out:
consume from the head of `GET /products/{id}/stock`.

## 7. Server-side business rules

These are computed by the backend and are not configurable. **Do not reimplement them in the
client** — a second implementation will disagree with the server at the boundaries.

- **Low stock** (`GET /stock/low`) means `currentStock < targetQuantity / 4`, i.e. strictly below
  25% of target. Results are sorted by fill ratio, emptiest first. A product with
  `targetQuantity` of `0` is never low and never appears here, even with no stock at all. The same goes for `CHECK` products
  and those answered `NOT_NEEDED`.
- **`expiryStatus`** is `EXPIRED` once `expiryDate` is strictly before today, `APPROACHING` when
  it falls within the next 30 days inclusive, and absent otherwise. The 30-day threshold is a
  constant in `Category.java`, the same for every category.
- **`/stock/expired` and `/stock/expiring` never overlap.** An entry expiring *today* counts as
  expiring, not expired. Both are ordered oldest expiry first.
- The web app stores "does not expire" as `9999-12-31`, since a date is required. The server does
  not treat that date specially; show it as "no expiry", and send it for such items.
- Deleting a product deletes all of its stock entries.

### Timezone

All date logic uses the **server's** current date (`LocalDate.now()` in the JVM default zone).
No `TZ` is set in the Dockerfile or the Helm chart, so a deployed instance runs in the container
default, UTC; in local dev it uses your machine's zone.

A phone in a different timezone that computes "expires within 30 days" locally will disagree
with the server for a few hours each day at the boundary. Prefer the server's `expiryStatus` and
the `/stock/expired` and `/stock/expiring` endpoints over recomputing from `expiryDate` in the
client. If you must show a local countdown, accept that it can be off by one day.

### i18n keys

`expiryStatus` is designed to be combined with the product's category into a lookup key, e.g.
`action.WATER.APPROACHING` or `action.MEDICINE.EXPIRED` — the intent being category-specific
advice ("rotate your water", "check the dosage"). The backend ships no translations and no key
list; the client owns all of that copy. With 8 categories and 2 statuses there are 16 keys.

### Push messages

Reminders are Web Push messages with JSON: `type` (`CHECK_DUE`, `EXPIRING`, `BACKUP_LATE` or
`TEST`), `language`, and where it applies `count` and `names` (at most three). The client has the texts.
`BACKUP_LATE` goes only to those who manage people, every day until there is a new backup. Its
`count` is the age of the last one in days.

## 8. Validation

Constraints are declared in the OpenAPI spec and enforced by Bean Validation at runtime, so the
spec and the server agree by construction. Mirror them in your forms to fail fast:

| Field | Rule |
|---|---|
| `ProductRequest.name` | required, 1–255 chars |
| `ProductRequest.category` | required, valid enum |
| `ProductRequest.unit` | required, valid enum |
| `ProductRequest.targetQuantity` | required, ≥ 0 |
| `ProductRequest.notes` | ≤ 255 chars |
| `HouseholdRequest.people` | required, 1–100 |
| `HouseholdRequest.days` | required, 1–365 |
| `HouseholdRequest.starterNeeds` | ≤ 100 products |
| `StockEntryRequest.quantity` | required, ≥ 0 |
| `StockEntryRequest.count` | ≥ 1 |
| `StockEntryRequest.expiryDate` | required, `YYYY-MM-DD` |
| `StockEntryRequest.subType` / `location` / `notes` | ≤ 255 chars |
| `StockEntryPatch.quantity` | required, ≥ 0 |
| `days` query param | ≥ 0 |

The 255-character limits are not arbitrary: the underlying columns are `varchar(255)`. The
`notes` fields are genuinely short — design the UI for a one-line note, not a paragraph.

## 9. Error handling

| Status | Meaning | Body |
|---|---|---|
| `400` | Validation failure or unparseable value | Two shapes, see below |
| `401` | Missing or invalid credentials, or an ended session | Empty |
| `403` | Authenticated but lacking the role, or a wrong current password when changing it | Empty |
| `404` | No such id, or no such parent product | Empty |
| `409` | The place name is taken, the place is not empty, or a box would stand in a box. A person's name is taken, or the built-in `admin` would change | `text/plain`, in English |
| `429` | Too many wrong passwords from this address | Empty, with `Retry-After` |

`401`, `403` and `404` have empty bodies. Do not try to parse them; map the status code to a
message yourself.

`400` comes back in **two different shapes**, distinguished by `Content-Type`:

**A constraint violation** — missing required field, negative number, string too long — returns
`application/json`:

```json
{
  "title": "Constraint Violation",
  "status": 400,
  "violations": [
    {"field": "createProduct.productRequest.name", "message": "must not be null"}
  ]
}
```

Note the `field` prefix: it is `<operationId>.<parameterName>.<field>`, not a bare field name.
**Strip everything up to the last dot** to map a violation onto a form field.

**An unparseable value** — an unknown category or unit, a malformed date — returns `text/plain`
with a raw message such as `No enum constant se.oskr.model.Category.NOT_A_CATEGORY`. This text
is an implementation detail, not user-facing copy: log it, but show the user something you
wrote. Since client-side enum pickers make this case nearly unreachable, treating it as a
generic "invalid request" is fine.

Check `Content-Type` before parsing a `400` as JSON, or you will throw a parse error while
handling an error.

## 10. What this API does not provide

Do not design screens around these. None of them exist:

- **Pagination, sorting, or filtering** beyond `GET /products?category=`. Everything returns in
  full. Sort and filter client-side.
- **Text search.** There is no search endpoint over products or stock. Fetch `GET /products` and
  filter in memory — fine at household scale.
- **A global stock list.** Stock entries are reachable only per-product, or through the three
  derived reports (`/stock/expired`, `/stock/expiring`, `/stock/low`). An "everything I own,
  sorted by location" view requires N+1 calls — one per product — so cache it.
- **Barcode lookup, product images, or any external catalog integration.**
- **Push notifications.** Expiry alerts must be driven by the client: poll `/stock/expiring` and
  schedule local notifications.
- **Bulk or batch operations.** One entity per request.
- **Change history, audit log, or soft delete.** Deletes are permanent and immediate.
- **Offline sync support.** No sync tokens, no `updatedAt` timestamps, no change feed. A client
  cannot ask "what changed since last time" — it can only refetch.

### Performance note

`GET /products` and `GET /stock/low` compute `currentStock` with a separate query per product
(`ProductService.currentStock`). It is an N+1, harmless at household scale but worth knowing
before you poll `/products` on a timer. Fetch on screen focus and pull-to-refresh instead.

## 11. CORS

CORS is **enabled**, restricted to an explicit origin allowlist. This matters only for
browser-based clients — native iOS, native Android, React Native and Flutter's native targets
do not enforce CORS and are unaffected either way.

The allowlist defaults to the usual local dev-server and WebView origins:

```
http://localhost:3000    http://localhost:5173    http://localhost:8100
http://localhost:19006   capacitor://localhost    ionic://localhost
```

Allowed methods are `GET,POST,PUT,PATCH,DELETE,OPTIONS`; allowed request headers are
`authorization` and `content-type`. Preflights are cached for 24 hours.

**A page served from the same origin as the API needs no entry**, which is how the web app works.
Behind a proxy that ends HTTPS, the backend only recognises its own origin if the proxy passes on
the original `Host` and sends `X-Forwarded-Proto` (and `X-Forwarded-Port` when the port is not the
standard one). Without them every write from the browser gets a `403`, while reads still work,
because browsers send no `Origin` header on a same-origin `GET`.

**If your origin is not on that list, set `CORS_ORIGINS`** — a comma-separated list — rather than
adding to the default:

```bash
CORS_ORIGINS=https://prepper.example.com,http://localhost:5173 ./mvnw quarkus:dev
```

Under Helm it is the `cors.origins` value:

```bash
helm upgrade ... --set cors.origins="https://prepper.example.com"
```

A request from an origin not on the list is rejected with `403 CORS Rejected - Invalid origin`
at the preflight. If you see that in a browser console, the origin is the thing to fix — it is
not an auth problem.

Never set `CORS_ORIGINS` to an empty value: **Quarkus allows every origin when no origins are
configured**, which is the opposite of what an empty setting looks like it should mean.

## 12. Generating a client

The spec is a plain OpenAPI 3.0.3 document and generates cleanly:

```bash
# Dart / Flutter
openapi-generator generate -i rest/src/main/resources/openapi.yaml -g dart-dio -o ./api

# Kotlin
openapi-generator generate -i rest/src/main/resources/openapi.yaml -g kotlin -o ./api

# Swift
openapi-generator generate -i rest/src/main/resources/openapi.yaml -g swift5 -o ./api

# TypeScript (React Native)
openapi-generator generate -i rest/src/main/resources/openapi.yaml -g typescript-fetch -o ./api
```

Client generators group operations by **tag**, so you get `ProductsApi`, `StockApi`, `HouseholdApi`, `AccountsApi` and `AuthApi`
classes. (The server-side `jaxrs-spec` generator used by this repo groups by path segment
instead, which is why the generated server interface for `/me` is `MeApi` — see
[CLAUDE.md](CLAUDE.md).)

Two things to fix up after generating:

1. `dateLibrary` — make sure `expiryDate` and `purchasedDate` map to a plain calendar date type,
   not a timestamp. They are `YYYY-MM-DD` with no time and no zone; round-tripping them through
   a `DateTime` will shift them across midnight.
2. `expiryStatus` is **nullable** — absent, not `null`, when the entry is neither expired nor
   approaching. Some generators emit a non-optional enum here; make it optional by hand if so.
