# API contract

What the frontend sends and what the API has to answer.
What each object contains is listed under [Data](#data).

**Status:** both sides follow it. The tests in `backend/tests` check the API.

## General

- Prefix `/api/v1`. JSON in both directions, field names in `camelCase`.
- `Authorization: Bearer <token>` on everything except the login.
- **Money** is a JSON number with at most two decimals, for example `1250.5`.
- **Ids** are text. Receipts, purchase orders and goods received notes are printed and read aloud, so they have a prefix:
  `R-12`, `PO-7`, `GRN-3`.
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
| 403 | `ACCOUNT_LOCKED` | Five wrong passwords in a row, for 15 minutes | |
| 403 | `FORBIDDEN` | The role may not do this | |
| 403 | `MANAGER_SIGN_OFF_REQUIRED` | Delivery more than 10% over the order | |
| 404 | `NOT_FOUND` | | |
| 409 | `DUPLICATE` | Barcode, SKU, username, supplier or category exists | `field`, `existingName` |
| 409 | `BELOW_COST` | Selling price under cost without a manager's confirmation | |
| 409 | `INSUFFICIENT_STOCK` | Sale or write-off exceeds the stock | `productId`, `available` |
| 409 | `PRODUCT_ARCHIVED` | Sale of a product that is no longer offered | |
| 409 | `INVALID_STATE` | The order has moved on in the meantime | `status` |
| 409 | `SUPPLIER_INACTIVE` | Order for an inactive supplier | `field` |
| 409 | `LAST_MANAGER` | The only active manager would lose the role | |

## Endpoints

M = manager, C = cashier, I = inventory, P = purchasing. **New** marks endpoints that the report does not list yet.
`GET /health` needs no login.

| Endpoint | Roles | Sends | Returns |
|---|---|---|---|
| `POST /auth/login` | all | `username`, `password` | `token`, `user { id, username, fullName, role }` |
| `GET /users` **new** | M | | `User[]` |
| `POST /users` | M | `fullName`, `username`, `password`, `role` | `User` |
| `PATCH /users/{id}` **new** | M | any of `fullName`, `role`, `status`, `password` | `User` |
| `GET /categories` **new** | M I P | | `Category[]` |
| `POST /categories`, `PUT /categories/{id}` **new** | M | `name` | `Category` |
| `GET /products` | all | | `Product[]`, with `currentStock` and `categoryName`. C gets only products on sale, without `costPrice` |
| `GET /products?code=` | all | exact barcode or SKU | `Product[]`, empty if unknown. C gets no `costPrice` |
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
  sends the same key again. The server then returns the first receipt instead of selling twice. The key is
  stored in `sales_receipts.idempotency_key`.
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
  Only the products in this delivery are checked, so extra units that a manager already signed off do not count again.
- `managerSignOff` counts only if the token belongs to a manager.

### Low-stock alerts

`soldPerDay` is the number of units sold in the last 28 days divided by 28, rounded to one decimal. The screens use it for
"3 days left".

## Data

Fields are always present unless it says otherwise. `null` means "not yet" or "none".

| Object | Fields |
|---|---|
| `User` | `id`, `username`, `fullName`, `role`, `status` |
| `Category` | `id`, `name` |
| `Product` | `id`, `name`, `sku`, `barcode`, `categoryId`, `categoryName`, `costPrice` (not for cashiers), `sellingPrice`, `taxRate`, `reorderLevel`, `currentStock`, `status` |
| `Receipt` | `receiptId`, `createdAt`, `cashierName`, `items`, `subtotal`, `tax`, `total`, `tenderType`, `tenderAmount`, `changeDue` |
| `Receipt.items[]` | `productId`, `name`, `qty`, `unitPrice`, `lineTotal` (before tax), `taxAmount` |
| `StockMovement` | `id`, `productId`, `type`, `quantityDelta`, `balanceAfter`, `referenceId` or null, `note` or null, `userName`, `createdAt` |
| `Supplier` | `id`, `name`, `contactPerson`, `phone`, `email`, `address`, `paymentTerms`, `status` |
| `PurchaseOrder` | `id`, `supplierId`, `supplierName`, `status`, `expectedDate`, `createdAt`, `createdBy`, `decidedBy` or null, `rejectionReason` or null, `totalCost`, `items`, `goodsReceivedNotes` |
| `PurchaseOrder.items[]` | `productId`, `productName`, `sku`, `qty`, `unitCost`, `receivedQty` |
| `goodsReceivedNotes[]` | `id`, `createdAt`, `receivedBy`, `items [{ productId, productName, receivedQty }]` |
| `StockAlert` | `productId`, `productName`, `sku`, `currentStock`, `reorderLevel`, `costPrice`, `level`, `soldPerDay` |
| `DailyReport` | `date`, `revenue`, `cashTotal`, `cardTotal`, `tax`, `count`, `averageBasket`, `topProducts [{ productId, name, qty, revenue }]` |

| Field | Possible values |
|---|---|
| `role` | `MANAGER`, `CASHIER`, `INVENTORY`, `PURCHASING` |
| `status` of a user or supplier | `ACTIVE`, `INACTIVE` |
| `status` of a product | `ACTIVE`, `ARCHIVED` |
| `status` of an order | `DRAFT`, `PENDING`, `ISSUED`, `PARTIALLY_RECEIVED`, `COMPLETED`, `REJECTED` |
| `tenderType` | `CASH`, `CARD` |
| `type` of a movement | `SALE`, `PURCHASE_RECEIPT`, `DAMAGE`, `EXPIRY`, `ADJUSTMENT`. A write-off uses the last three |
| `paymentTerms` | `COD`, `NET15`, `NET30`, `NET60` |
| `level` of an alert | `OUT_OF_STOCK`, `CRITICAL`, `LOW` |

## To settle together

1. **Report, Chapter 5.** `CHECK (selling_price >= cost_price)` is not in the database, because a manager may confirm a lower
   price. Table 9 still shows a price in the checkout request. Both need a correction in the report.
2. **Shrinkage.** The report lists `SHRINKAGE` as a write-off reason. The ledger stores it as `ADJUSTMENT`, with a note.
3. **Meaning of `sales_items.line_total`.** It holds the amount before tax. Fahed, please confirm.
4. **Changes of a tax rate** are not recorded. `price_audit_log` only has room for prices.
