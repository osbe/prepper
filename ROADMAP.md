# Roadmap

What to build next, in order. Updated 2026-12-29. Remove items when they are released. The reasons are in the [UX review](docs/ux-review.md).

**Goal:** one household can trust the app to say whether it would manage a week, what is missing, and what to eat first.

## Which app leads

The **web app** (`frontend/`). It is deployed, tested, works offline and installs on a phone. New features go there.

The **mobile app** (`mobile/`) is on hold: security updates only. It has no tests, is not deployed, and does the same job with a second copy of the sync code. Its best ideas are listed below. Once the web app has them, remove `mobile/`.

## Now

1. **Supplies.** One list of everything, by date or need, with search. Replaces the food and water pages. The list by place exists.
   *Done when* any item is found in one list.

## Next

2. **Check round and reminder.** Place by place, one tap per item, and a message when it is time again. To decide: email, phone notification or something else.
3. **Crisis view and printout.** What there is, where, and how long it lasts. Read-only and offline.

## Later

4. **Barcode scanning.** With the camera, to find an item already in the app. Looking up unknown items needs an outside service. *From mobile, where it is only simulated.*
5. **Energy content of food**, for a better answer to how long it lasts.

## Not planned

- Personal accounts, or more than one household
- App store versions
- Prices and purchase history
