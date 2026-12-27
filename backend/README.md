# Backend

REST API, business services, and database layer for AYBOS: authentication and RBAC, catalog, checkout with
row-level locking, stock movement ledger, suppliers, purchase orders, and reporting.

Owner: Fahed Saeed Derki ([@PinkGuyz](https://github.com/PinkGuyz))

Node.js, Express and TypeScript on PostgreSQL. What each address expects and answers is written in
[`docs/api-contract.md`](../docs/api-contract.md).

## Start it

You need Node.js 22.12 or newer and PostgreSQL 14 or newer.

```bash
cd backend
npm install
```

1. Copy `.env.example` to `.env`.
2. In `.env`, put your PostgreSQL password into `DATABASE_URL`.
3. Create a secret and put it behind `JWT_SECRET=`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

Then create the database with the demo store in it, and start the server:

```bash
npm run db:setup
npm run dev
```

The API runs on <http://localhost:3000/api/v1>. Open <http://localhost:3000/api/v1/health> to check it.

### Demo accounts

| Username     | Role               |
| ------------ | ------------------ |
| `manager`    | Manager            |
| `cashier`    | Cashier            |
| `inventory`  | Inventory clerk    |
| `purchasing` | Purchasing officer |

All of them have the password `demo1234`. They are for development only and must not exist in a real store.

## Commands

| Command            | What it does                                                          |
| ------------------ | --------------------------------------------------------------------- |
| `npm run dev`      | Starts the server and restarts it after every change                  |
| `npm run db:setup` | Creates and fills the database. Never touches one that already exists |
| `npm test`         | Runs all tests against a real PostgreSQL                              |
| `npm run coverage` | Runs the tests and measures coverage                                  |
| `npm run lint`     | Checks the code for mistakes                                          |
| `npm run build`    | Compiles to `dist/`, which `npm start` runs                           |

The tests create their own databases, named `aybos_test_...`, and remove them again. If PostgreSQL needs a password,
tell the tests with `TEST_DATABASE_URL`, for example in PowerShell:

```powershell
$env:TEST_DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/postgres"; npm test
```

## How a request travels

```
request -> authenticate -> role guard -> controller -> service -> repository -> PostgreSQL
           who is it?      allowed?      checks input  the rules  the SQL
```

```
database/        database.sql creates the tables, rules and triggers. seed.sql adds the demo store.
src/
├── modules/     One folder per module: auth, products, sales, inventory, suppliers, purchases, reports
├── middleware/  Login check, role check, error answers
├── http/        Helpers for reading input and answering
├── database/    The connection, transactions and the setup script
└── config/      Settings from .env
tests/           One file per module
```

Good places to start reading: `src/app.ts`, then `src/modules/sales/CheckoutService.ts`.

## Rules that protect money and stock

- A sale, a write-off and a delivery each run in one transaction: lock the stock, check, save, or undo everything.
- Stock is always locked in the order of the product ids, so two tills can never wait for each other forever.
- The till sends products and quantities only. Prices and tax rates are read here.
- The stock itself is changed by triggers in the database, whenever a line is added to `stock_movement_log`.
