# Frontend

Web client for AYBOS: the checkout, inventory and purchasing screens, and the manager's overview.

Owner: Ghaith Samer Aroudaki ([@ghaitharoudaki](https://github.com/ghaitharoudaki))

## Start it

You need Node.js 22.12 or newer. The app gets all its data from the API, which is still missing on `main`: the login
page opens, but nobody can sign in. To test the whole app, use the branch `feature/typescript-backend`. The automatic
tests work without an API.

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. The buttons below the login form sign you in with one click as any of the four roles. They
only appear with `npm run dev`: `npm run build` leaves them out, because a real store must always ask for a password.

The development server passes everything under `/api` on to `http://localhost:3000`. Settings such as the store name are
optional, see `.env.example`.

## Commands

| Command            | What it does                         |
| ------------------ | ------------------------------------ |
| `npm run dev`      | Starts the app for development       |
| `npm test`         | Runs all tests once                  |
| `npm run coverage` | Runs the tests and measures coverage |
| `npm run lint`     | Checks the code for mistakes         |
| `npm run format`   | Formats the code                     |
| `npm run build`    | Builds the files for the server      |

## Where to find things

```
src/
├── domain/     The rules of the store: money, tax, cart, barcodes, stock levels, permissions.
│               Plain functions without any screen, so they are easy to read and test.
├── features/   One folder per area: checkout, products, inventory, purchases, suppliers, ...
├── ui/         Building blocks used by every screen: buttons, fields, tables, dialogs.
├── app/        The frame around the screens: routes, menu, session.
├── api/        The only place that talks to the server.
└── test/       Helpers for the tests, with a fake server that stands in for the backend.
```

Good places to start reading: `domain/cart.js`, then `features/checkout/CheckoutPage.jsx`.

## Names from the UML diagrams

| Diagram                        | Code                                         |
| ------------------------------ | -------------------------------------------- |
| `CartEngine`                   | `src/domain/cart.js`                         |
| `TaxCalculator` (display only) | `src/domain/tax.js`                          |
| `BarcodeScannerHook`           | `src/features/checkout/useBarcodeScanner.js` |

## Checkout keys

| Key                        | Action                                       |
| -------------------------- | -------------------------------------------- |
| Scanner, or name and Enter | Add a product                                |
| ↑ ↓                        | Choose a line                                |
| F2                         | Change the quantity                          |
| F4                         | Remove the line                              |
| F8                         | Clear the sale (can be undone)               |
| F12                        | Take payment, and again to complete the sale |
| F9                         | Switch between cash and card                 |
| Enter                      | Next customer                                |

To print receipts without a print window, set `VITE_AUTO_PRINT=true` and start Chrome with `--kiosk-printing`.
