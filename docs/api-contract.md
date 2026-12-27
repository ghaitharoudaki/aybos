# API contract

What the frontend sends and expects. The same rules exist as runnable tests in
`frontend/src/mocks/server.test.ts`, and as types in `frontend/src/api/types.ts`.

**Status:** proposal by the frontend, to be agreed with the backend.

## General

- Prefix `/api/v1`. JSON in both directions, field names in `camelCase`.
- `Authorization: Bearer <token>` on everything except the login.
- **Money** is a JSON number with at most two decimals, for example `1250.5`. If the ORM returns decimals as text,
  convert them first.
- **Ids** are text. Ids of receipts, purchase orders and goods received notes are printed and read aloud, so please make
  them short, such as `PO-1042`.
- **Times** are ISO 8601 in UTC. **Dates** are `YYYY-MM-DD` in the store's local time.
- The role is checked on the server for every request. The frontend only hides what would be refused.

### Errors

```json
{ "code": "DUPLICATE", "message": "Username already taken. Please choose another.", "details": { "field": "username" } }
```

`message` is shown to the user as it is. `details.field` places it at that form field.

| Status | `code` | When | `details` |
|---|---|---|---|
| 400 | `VALIDATION` | A value is missing or wrong | `field` |
| 400 | `INSUFFICIENT_TENDER` | Cash is less than the total | |
| 401 | `INVALID_CREDENTIALS` | Wrong username or password | |
| 401 | `UNAUTHENTICATED` | Token missing, expired, or account deactivated | |
| 403 | `ACCOUNT_INACTIVE` | Login of an inactive account | |
| 403 | `FORBIDDEN` | The role may not do this | |
| 403 | `MANAGER_SIGN_OFF_REQUIRED` | Delivery more than 10% over the order | |
| 404 | `NOT_FOUND` | | |
| 409 | `DUPLICATE` | Barcode, SKU, username, supplier or category exists | `field`, `existingName` |
| 409 | `BELOW_COST` | Selling price under cost without a manager's confirmation | |
| 409 | `INSUFFICIENT_STOCK` | Sale or write-off exceeds the stock | `productId`, `available` |
| 409 | `INVALID_STATE` | The order has moved on in the meantime | `status` |
| 409 | `SUPPLIER_INACTIVE` | Order for an inactive supplier | `field` |
| 409 | `LAST_MANAGER` | The only active manager would lose the role | |

## Endpoints

M = manager, C = cashier, I = inventory, P = purchasing. **New** marks endpoints that the report does not list yet.

| Endpoint | Roles | Sends | Returns |
|---|---|---|---|
| `POST /auth/login` | all | `username`, `password` | `token`, `user { id, username, fullName, role }` |
| `GET /users` **new** | M | | `User[]` |
| `POST /users` | M | `fullName`, `username`, `password`, `role` | `User` |
| `PATCH /users/{id}` **new** | M | any of `fullName`, `role`, `status`, `password` | `User` |
| `GET /categories` **new** | M I P | | `Category[]` |
| `POST /categories`, `PUT /categories/{id}` **new** | M | `name` | `Category` |
| `GET /products` | M I P | | `Product[]`, with `currentStock` and `categoryName` |
| `GET /products?code=` | all | exact barcode or SKU | `Product[]`, empty if unknown |
| `POST /products` | M I | product fields, `managerOverride?` | `Product`, stock 0 |
| `PUT /products/{id}` **new** | M I | any detail except the price, or `status` | `Product` |
| `PUT /products/{id}/price` | M | `sellingPrice`, `managerOverride` | `Product` |
| `POST /sales/checkout` | M C | see below | `Receipt` |
| `GET /inventory/{productId}/movements` | M I | | `StockMovement[]`, newest first |
| `POST /inventory/adjust` | M I | `productId`, `type`, `quantityDelta` (negative), `note` | `newBalance` |
| `GET /suppliers` **new** | M P | | `Supplier[]` |
| `POST /suppliers`, `PUT /suppliers/{id}` | M P | supplier fields, or `status` | `Supplier` |
| `DELETE /suppliers/{id}` | M P | | `outcome`: `DELETED` or `INACTIVE` |
| `GET /purchases`, `GET /purchases/{id}` **new** | M I P | | `PurchaseOrder[]`, newest first |
| `POST /purchases` | M P | `supplierId`, `expectedDate`, `items [{ productId, qty, unitCost }]`, `submit` | `PurchaseOrder` |
| `PUT /purchases/{id}` **new** | M P | the same, drafts only | `PurchaseOrder` |
| `POST /purchases/{id}/submit` **new** | M P | | `PurchaseOrder` |
| `POST /purchases/{id}/approve` | M | | `PurchaseOrder` |
| `POST /purchases/{id}/reject` | M | `reason` | `PurchaseOrder` |
| `PUT /purchases/{id}/receive` | M I | `items [{ productId, receivedQty }]`, `managerSignOff` | `PurchaseOrder` |
| `GET /alerts/low-stock` | M I P | | `StockAlert[]`, most urgent first |
| `GET /reports/daily?date=` | M | | `DailyReport` |

### Checkout

```http
POST /api/v1/sales/checkout
Idempotency-Key: 5f0c...

{ "items": [{ "productId": "...", "qty": 2 }], "tenderType": "CASH", "tenderAmount": 500 }
```

- **No prices and no tax rates are sent.** The server reads both, works out the tax and returns the totals, which are the
  ones charged.
- **`Idempotency-Key`** names one sale. If the connection drops, the till cannot know whether the sale went through and
  sends the same key again. The server then returns the first receipt instead of selling twice. A unique column on
  `sales_receipts` is enough.
- For `CARD`, the server ignores `tenderAmount`.

### Tax

- Every product has its own `taxRate` in percent, for example `5` for 5%, as in `products.tax_rate`.
- Only a manager can change the tax rate of an existing product, like its price. `PUT /products/{id}` with a different
  `taxRate` from `INVENTORY` is refused with 403 `FORBIDDEN`. A clerk still enters the rate when registering a product.
- Prices are before tax. For each line of a sale: `lineTotal = unitPrice × qty`, then
  `taxAmount = lineTotal × taxRate / 100`, rounded to two decimals, half a cent up.
- `subtotal` is the sum of all `lineTotal`, `tax` the sum of all `taxAmount`, and `total` is both together.
- **Round on every line, not on the total.** The till does the same to show the total before payment. Any other way can
  differ by a cent, and the cashier would ask for the wrong amount.
- Each item of a `Receipt` includes its `taxAmount`, as in `sales_items.tax_amount`.

### Receiving

- `receivedQty` is what arrived in this delivery. The 10% limit applies to all deliveries of the order together.
- `managerSignOff` counts only if the token belongs to a manager.

### Low-stock alerts

`soldPerDay` **(new field)** is the number of units sold in the last 28 days divided by 28, rounded to one decimal. It is
one `SUM` over `stock_movement_log`. The screens use it for "3 days left".

## To settle together

1. **Below-cost prices.** The report gives `products` a database rule `CHECK (selling_price >= cost_price)`. It would
   refuse a price that a manager has confirmed, so this has to be checked in `ProductValidator` instead.
2. **Prices in the checkout request.** Table 9 and the code sample in the report send a price from the browser. The project
   rules forbid that.
3. **Shrinkage.** The report lists `SHRINKAGE` as a write-off reason, but the ledger has no such type. The frontend sends
   `ADJUSTMENT`, with a note.
4. **Cost prices at the till.** `GET /products?code=` can leave out `costPrice` for cashiers. The till does not use it.
5. **Meaning of `sales_items.line_total`.** The frontend takes it as the amount before tax. Please confirm.
