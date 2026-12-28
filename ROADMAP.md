# Roadmap

What to build next, in order. Written 2026-12-28, at version 0.28.0. Remove items when they are released.

**Goal:** one household can trust the app to say what it has, what is about to expire, and what to buy.

## Which app leads

The **web app** (`frontend/`). It is deployed, tested, works offline and installs on a phone. New features go there.

The **mobile app** (`mobile/`) is on hold: security updates only. It has no tests, is not deployed, and does the same job with a second copy of the sync code. Its best ideas are listed below. Once the web app has them, remove `mobile/`.

## Now

1. **Database backup.** A daily dump, stored away from the cluster's own storage.
   *Done when* a dump has been restored in a test.
2. **Medicine, fuel and other supplies.** The API has these categories, but the web app cannot add or list them.
   *Done when* all eight categories can be added, listed and edited, and the food page has a name that fits.
3. **A fairer preparedness rating.** It adds up kilos, cans and grams as if they were the same.
   *Done when* each product counts by how full it is against its own target.

## Next

4. **Shopping list.** Everything below target and how much is missing. *From mobile.*
5. **Search, and filter by storage place.** *From mobile.*
6. **Expiry reminders.** A message when something is about to expire, without opening the app. To decide: email, phone notification or something else.

## Later

7. **Days of supply.** How long food and water last for the household. Needs the number of people, and energy content for food. Water alone is a good first step.
8. **Barcode scanning.** With the camera, to find a product already in the app. Looking up unknown products needs an outside service. *From mobile, where it is only simulated.*

## Not planned

- Personal accounts, or more than one household
- App store versions
- Prices and purchase history
