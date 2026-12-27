# Frontend design

## Who uses it

| Role | Where | What matters |
|---|---|---|
| Cashier | At the till, standing, with a queue | Speed, no mouse, nothing distracting |
| Inventory clerk | Stock room and dock, often interrupted | What is running out, what arrived |
| Purchasing officer | Office | What to order, and nothing ordered twice |
| Manager | Office, and sometimes the till | What needs a decision today |

These come from the use cases in the report. They still have to be checked with real staff.

## Ideas behind the screens

1. **Start with what needs doing.** The first page lists tasks. Each one says what happens if you do it and has one
   button that leads there.
2. **Say how long, not only how much.** "2 days left" is more useful than "7 in stock". The number is plain arithmetic
   on the last four weeks of sales. It is not a forecast, which is out of scope.
3. **Never order twice.** Every suggestion first looks at open orders and shows what is already on its way.
4. **Show a decision in full.** A manager sees the whole order with checks beside it before approving.
5. **Undo instead of "Are you sure?".** Archiving, deactivating and clearing a sale happen at once and can be undone.
   A question comes first only when there is no way back.
6. **Errors say how to fix it**, next to the field, and never lose what was typed.

Layout and workflow take [larkagents.com](https://larkagents.com) as a reference. Text, brand and code are our own.

## Look

- **One memorable thing:** the yellow shelf price tag, with a real, scannable barcode. Yellow is used for nothing else.
- **Everything else is quiet:** warm paper background, white panels with a thin outline, one blue for actions.
- **Colour for state only:** green, amber, orange and red mean healthy, low, critical and out of stock. The word is
  always there too.
- **Type:** Geist for text, with digits of equal width so prices line up. Sofia Sans Extra Condensed on price tags.
  Readex Pro covers Arabic letters. All fonts are part of the app, so the store needs no internet.

All colours and fonts are defined in `frontend/tailwind.config.js`.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Data | Everything comes from the API | The app holds no data of its own. Only the tests use a fake server. |
| Session | Kept in `sessionStorage` | Closing the tab at a shared till signs the user out |
| Below-cost price | Only a manager, with a tick box | The server can check the role. A shared override PIN cannot be traced to a person. |
| Tax rate of a product | Changed only by a manager | Like the price, it decides what customers pay |
| Delivery over 10% | Only a manager can record it | Same reason |
| Demo sign-in | One click per role, only with `npm run dev` | Quick to show, and never part of a real store |
| Cashier screen | No menu | A cashier has only one page |
| Finding a product at the till | Scan it, search by name, or choose it from the list | Not every barcode can be read, and nobody should have to know an SKU by heart |
| Language | English, with layouts that also work right to left | Arabic needs translated texts, not a new layout |
| Currency | A setting in `.env` | The report does not fix it |
| Tax | A rate for each product, rounded on every line | Matches the database, so the till and the server agree to the cent |

## Checked

Every screen was opened in Chromium at 1280 px, and the main ones also at 1024 and 375 px: no sideways scrolling, and
no findings from the automated accessibility check (axe, WCAG 2.2 A and AA). An automated check does not find
everything, so this is not a claim of full compliance.

**Still open:** NFR-04 (five items in under 20 seconds) works with keyboard and scanner alone, but has to be timed with
a real cashier. NFR-01 (150 ms lookup) held in a first measurement on a development computer: with 50 lookups at once, 95%
took less than 40 ms. It has to be repeated on the store's own hardware.
