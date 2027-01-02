# Backend

The API of AYBOS. It is written in Python with Flask and keeps its data in PostgreSQL.

## Start it

You need Python 3.12 or newer and PostgreSQL 14 or newer. These commands are for PowerShell.

1. Create an environment for the packages and install them:

   ```powershell
   cd backend
   py -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   ```

2. Copy `.env.example` to `.env`. Put your PostgreSQL password into `DATABASE_URL`, and a secret into `JWT_SECRET`.

3. Create the database with a small demo store in it. You only do this once:

   ```powershell
   .venv\Scripts\python setup_database.py
   ```

4. Start the API:

   ```powershell
   .venv\Scripts\python app.py
   ```

Open <http://localhost:3000/api/v1/health>. If it says `UP`, everything works. After a change in the code, stop it with
Ctrl+C and start it again.

### Demo accounts

| Username | Who it is |
|---|---|
| `manager` | Manager |
| `cashier` | Cashier |
| `inventory` | Inventory clerk |
| `purchasing` | Purchasing officer |

They all have the password `demo1234`. A real store must not have these accounts.

## How it works

A request goes through three places:

1. **`routes/`** knows the addresses. Each function says who may use it, for example `@only_for(MANAGER)`.
2. **`services/`** knows the rules of the store and talks to the database.
3. **`database/database.sql`** holds the tables. Triggers in there change the stock by themselves when something is sold
   or delivered.

| File | What it is for |
|---|---|
| `app.py` | Puts everything together and answers errors |
| `settings.py` | Reads the `.env` file |
| `database.py` | Opens the connection |
| `login.py` | Passwords, login tokens and roles |
| `checks.py` | Checks what the user sent |
| `errors.py` | The errors that we expect |
| `setup_database.py` | Creates the database and the demo store |

Good files to read first: `routes/products.py`, then `services/products.py`, then `services/sales.py`.

What every address expects and answers is written in [`docs/api-contract.md`](../docs/api-contract.md).

## Rules we never break

- **All or nothing.** Everything inside one `with connect() as db:` is saved together. If something goes wrong, nothing is.
- **Lock first.** Before the stock changes, it is locked, so two checkouts cannot sell the same last item. Products are
  always locked in the same order, so nobody waits forever.
- **Never trust a price from the website.** The checkout sends products and quantities. The prices come from the database.
- **Values go into SQL with `%s`**, never by putting them into the text.

## Tests

```powershell
.venv\Scripts\python -m pytest
```

They need PostgreSQL to run, and take about a minute. Every test works on its own copy of the demo store, so
your data is safe.

## Names in the diagrams of the report

| In the diagrams | In the code |
|---|---|
| `AuthController`, `UserService`, `UserRepository`, `AuthService` | `routes/users.py`, `services/users.py` |
| `JwtProvider`, `RoleGuardMiddleware` | `login.py` |
| `ProductController`, `ProductService`, `ProductValidator`, `ProductRepository`, `PriceAuditRepository` | `routes/products.py`, `services/products.py` |
| `SalesController`, `CheckoutService`, `TaxCalculator`, `SalesRepository` | `routes/sales.py`, `services/sales.py` |
| `InventoryController`, `InventoryAdjustmentService`, `StockLedgerService`, `InventoryRepository`, `StockMovementRepository` | `routes/inventory.py`, `services/inventory.py` |
| `SupplierService`, `SupplierRepository` | `routes/suppliers.py`, `services/suppliers.py` |
| `PurchaseOrderService`, `PurchaseOrderStateMachine`, `GoodsReceivingService`, `PurchaseOrderRepository` | `routes/purchases.py`, `services/purchases.py` |
| `AlertService`, `ReportingService` | `routes/reports.py`, `services/reports.py` |
