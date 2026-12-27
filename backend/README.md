# Backend

REST API, business services, and database layer for AYBOS: authentication and RBAC, catalog, checkout with
row-level locking, stock movement ledger, suppliers, purchase orders, and reporting.

Owner: Fahed Saeed Derki ([@PinkGuyz](https://github.com/PinkGuyz))

Setup instructions for the API will be added once the stack is chosen.

## Set up the database

You need PostgreSQL 14 or newer. Run these from the root of the repository:

```bash
createdb -U postgres aybos
psql -U postgres -d aybos -f backend/database/database.sql
psql -U postgres -d aybos -f backend/database/seed.sql
```

| File                    | What it does                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `database/database.sql` | Creates the tables, rules and triggers                                             |
| `database/seed.sql`     | Adds a demo store: 26 products, four weeks of sales, suppliers and purchase orders |

`seed.sql` only works on an empty database, so it can never mix demo data into real data. It is for development only:
all five accounts (`manager`, `cashier`, `inventory`, `purchasing`, and the inactive `former`) have the password
`demo1234`.

To start again from the beginning:

```bash
dropdb -U postgres aybos
```
