# UX and data model review

2026-12-29, based on version 0.28.0. Step 1, the repairs, is in 0.29.0. Step 2, the checklist, is in 0.30.0. Step 3, adding quickly and places, is in 0.31.0. The Supplies page is in 0.32.0, and step 4, the check round and reminder, in 0.33.0. Step 5, the crisis view, is in 0.34.0. Personal accounts, which this review did not see a need for, came after it. The rest is a proposal; "today" means 0.28.0.

## Conclusion

- **The app answers the wrong question.** It says how many kilos there are per food group. It should say what is still missing for the household to manage a week.
- **The data model has the right shape but lacks the right facts.** Keep "a need, with batches under it". Add people, packages, places and boxes, and needs that are not food. Extend it, do not start over.
- **The UI needs a new structure, not a new look.** Today it is built around the database (food, water). It should be built around four situations.

## How it will be used

From the owner's answers:

| | |
|---|---|
| Supply | A stash that is eaten from when dates get close, then refilled |
| Users | Several people in one household update it |
| Main answer | A complete checklist: water, food, heat, light, information, medicine, cash |
| Situations | Unpacking groceries, periodic check, crisis |

## The journeys

### 1. Unpacking groceries
*Standing at the shelf, phone in one hand, ten items to enter.*

| Needs | Today |
|---|---|
| Add many items in a row | Find the food group, open it, press +, fill in, and go back for the next group |
| "6 cans of corn" | Work out the weight in kilos; "several identical" is a separate checkbox |
| Pick something bought before | Type the name again every time |
| A quick date, often only month and year | Three menus, and the day is required. **Left incomplete, the item is saved as never expiring, without a word** |

*Goal: under ten seconds per item after the first.*

### 2. Periodic check
*A few times a year, going from shelf to shelf.*

| Needs | Today |
|---|---|
| A reminder | None. Expired items go unnoticed until someone opens the app |
| A list per place | Lists are per food group. Place is hidden under "optional", so it is rarely filled in |
| Reorganise: a new place, several items into a box, a whole box to another room | Edit the text on each item, one at a time |
| "Still here", "used", "replace" in one tap | Only "take out". Nothing records that something was checked |
| Things without a date: batteries, power banks, fuel, water | Cannot be entered, or get a made-up date |

*Goal: a round takes minutes, and the app remembers when it was done.*

### 3. Eat and refill
*Between checks: something is close to its date, so it goes into dinner.*

| Needs | Today |
|---|---|
| See what to eat first, by name | The start page shows the group ("Vegetables"), once per can, not the item ("Corn") |
| Early enough to plan | Fixed at 30 days |
| "Best before" is not "dangerous" | Everything past its date is red and called expired. Water older than six months says "do not drink", which the official advice does not support |
| What to buy again | No list |

### 4. Crisis
*No power, no internet, perhaps someone who has never used the app.*

| Needs | Today |
|---|---|
| Works without the server | Yes, on a phone that has been logged in and has opened the app |
| What do we have, where is it, how long does it last | Not where, not how long |
| Works when phones are dead | No printout |

### 5. Getting started
*Goal: know what is missing within five minutes.* Today one must invent food groups and targets in kilos. Only water asks how many people there are, and then forgets the answer.

## Does the data model fit?

| Fact needed | Today | Proposal |
|---|---|---|
| People and days | Not stored | **Household**: people, days (7 as default) |
| Needs beyond food | Fixed list of categories | **Need** (now `Product`): belongs to an area such as water, food, heat and cooking, light and power, information, health and hygiene, cash and papers |
| Things one simply has or lacks, such as a radio | Must have an amount in kilos, litres or pieces | A need is either an *amount* or a *have / do not have* |
| Targets that follow the household | One number set by hand | Per person and day, or fixed. Can be marked "not for us" |
| What the item is | Optional text (`subType`) | **Item** (now `StockEntry`): the name is required |
| Packages | One row per can, in kilos | Count and package size: 6 × 0.14 kg |
| No expiry date | `9999-12-31` | An empty date, and the user says so on purpose |
| When it was last checked | Not stored | Date on the item, and how often the need should be checked |
| Place | Free text on each item | **Place**: its own record with a name. A box is a place that stands in another place, one level deep. Items point to it, so moving a box is one change and everything in it follows |
| Several people at once | An edit sends the new total and the last one wins. **Two people who each take a can offline end up having taken one** | Send "take one" instead of "now 5", with an ID so that a resend is not counted twice |

Not needed: history of changes, prices, tables for shops or brands, boxes inside boxes.

**First, the database needs real migrations.** Hibernate's `update` mode adds columns but never changes existing rules. The live database has already drifted from the code:

- It rejects the category `STAPLES`, which the web app offers. The server answers `500`. If the product was added offline, it also blocks every later edit in the queue.
- It requires a purchase date, which the API says is optional.

Existing data can be moved automatically: food groups become needs, and identical rows become one item with a count.

## Does the UI need a redesign?

Yes, in structure. The colours, cards, offline support and login can stay.

| Now | Proposed | Serves |
|---|---|---|
| Overview: stars, then a long list | **Checklist**: one line per area, what is missing, and what to do next | Main answer, getting started |
| Food / Water | **Supplies**: everything, by place or by need, with search | Crisis, check |
| + inside each food group | **Add**, always one tap away: many items in a row, earlier items suggested | Unpacking |
| – | **Check round**: place by place, one tap per item | Periodic check |
| – | **Crisis view**: what, where and how long. Read-only, offline, and printable | Crisis |

The stars go away. They reward adding kilos and hide what is missing.

## Proposed order

1. **Repairs.** Database migrations, the two faults above, no silent "never expires", item names on the start page.
2. **Checklist.** Household, areas and needs, with the official list as a starting point.
3. **Add quickly.** Count and package size, several in a row, earlier items suggested, safe "take one". Places and boxes that can be moved.
4. **Check round and reminder.** Place by place, with the date of the last check.
5. **Crisis view and printout.**

Later: camera barcode scanning, energy content of food.

Steps 2 to 5 replace "medicine and fuel", "fairer rating", "search and place" and "days of supply" in the current roadmap.

## The official advice used

- Manage at least a week without help: water, food, heat, communication. [MCF](https://www.mcf.se/hemberedskap)
- Three to five litres of water per person and day. How long stored water keeps cannot be said exactly, often several months. [Krisinformation](https://www.krisinformation.se/en/hazards-and-risks/home-preparedness/water-supply-in-a-crisis/)
- Food for one adult for a week, in grams per food group. [Livsmedelsverket (PDF)](https://www.livsmedelsverket.se/globalassets/publikationsdatabas/broschyrer-foldrar/livsmedel-vid-kris-matforradslista-print.pdf)
- Equipment: radio, lamps, batteries, stove and fuel, first aid, hygiene, cash, phone numbers on paper. [Södertälje kommun (PDF)](https://www.sodertalje.se/globalassets/bildbank/bilder-beredskap-och-civilt-forsvar/checklista--grunderna-i-hemberedskap.pdf)
- Medicine for a month, for those who take any. [MCF](https://www.mcf.se/hemberedskap)
