# Frontend

Web client for AYBOS: the checkout, inventory and purchasing screens, and the manager's overview.

Owner: Ghaith Samer Aroudaki ([@ghaitharoudaki](https://github.com/ghaitharoudaki))

## Start it

You need Node.js 22.12 or newer, and the backend has to run first: see [`backend/README.md`](../backend/README.md).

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

| Command            | What it does                                     |
| ------------------ | ------------------------------------------------ |
| `npm run dev`      | Starts the app for development                   |
| `npm test`         | Runs all tests once                              |
| `npm run coverage` | Runs the tests and measures coverage             |
| `npm run lint`     | Checks the code for mistakes                     |
| `npm run format`   | Formats the code                                 |
| `npm run build`    | Checks types and builds the files for the server |

## Where to find things

```
src/
├── domain/     The rules of the store: money, tax, cart, barcodes, stock levels, permissions.
│               Plain functions without any screen, so they are easy to read and test.
├── features/   One folder per area: checkout, products, inventory, purchases, suppliers, ...
├── ui/         Building blocks used by every screen: buttons, fields, tables, dialogs.
├── app/        The frame around the screens: routes, menu, session.
├── api/        The only place that talks to the server, and the types it exchanges.
└── test/       Helpers for the tests, with a fake server that stands in for the backend.
```

Good places to start reading: `domain/cart.ts`, then `features/checkout/CheckoutPage.tsx`.

## Names from the UML diagrams

| Diagram                        | Code                                         |
| ------------------------------ | -------------------------------------------- |
| `CartEngine`                   | `src/domain/cart.ts`                         |
| `TaxCalculator` (display only) | `src/domain/tax.ts`                          |
| `BarcodeScannerHook`           | `src/features/checkout/useBarcodeScanner.ts` |

## Checkout keys

| Key                       | Action                                       |
| ------------------------- | -------------------------------------------- |
| Scanner, or SKU and Enter | Add a product                                |
| ↑ ↓                       | Choose a line                                |
| F2                        | Change the quantity                          |
| F4                        | Remove the line                              |
| F8                        | Clear the sale (can be undone)               |
| F12                       | Take payment, and again to complete the sale |
| F9                        | Switch between cash and card                 |
| Enter                     | Next customer                                |

To print receipts without a print window, set `VITE_AUTO_PRINT=true` and start Chrome with `--kiosk-printing`.
