# Backend

The database of AYBOS. The API is still missing here.

To test the whole app, switch to the branch `feature/typescript-backend`. It has a working API and demo data. Its own
`backend/README.md` says how to start it.

Owner: Fahed Saeed Derki ([@PinkGuyz](https://github.com/PinkGuyz))

## What is here

[`database/database.sql`](database/database.sql) creates all 12 tables in PostgreSQL 14 or newer. It also holds the rules
that protect the stock:

- The stock can never go below zero.
- A new product gets its stock record by itself.
- Every line in `stock_movement_log` changes the stock. Lines are only ever added, never changed or removed.
- Every sold item is taken out of the stock by itself.
- `receive_purchase_item` adds a delivery to the stock. It accepts only approved orders, and more than 10% above the
  order only with a manager's sign-off.

## Create the database

```bash
createdb -U postgres aybos
psql -U postgres -d aybos -f backend/database/database.sql
```

The tables are empty afterwards.

## What the API has to do

[`docs/api-contract.md`](../docs/api-contract.md) lists every address the frontend calls, and what it expects back. The
frontend looks for the API on <http://localhost:3000/api/v1>.

The tables store the store's local time, so every connection has to set its time zone, for example `Asia/Damascus`.
