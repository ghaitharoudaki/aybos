"""The checkout. A sale is saved completely or not at all."""

from psycopg.errors import UniqueViolation

import checks
from database import connect
from errors import ApiError, invalid, not_found
from services.inventory import lock_stock

NO_ITEMS = "Scan at least one product before paying."


def checkout(data, sale_key, cashier):
    """Returns the receipt.

    If the connection breaks, the website sends the same sale again with the same sale_key.
    Then we return the first receipt instead of selling everything twice.
    """
    cart = check_cart(data)
    tender_type = checks.one_of(data, "tenderType", ["CASH", "CARD"], "Choose cash or card.")
    cash = checks.money(data, "tenderAmount", "Enter the cash received, for example 500.")

    try:
        with connect() as db:
            receipt = find_receipt(db, "idempotency_key", sale_key) if sale_key else None
            return receipt or sell(db, cart, tender_type, cash, sale_key, cashier)
    except UniqueViolation:
        # The same sale came in twice at the same moment, and the other one was faster.
        with connect() as db:
            return find_receipt(db, "idempotency_key", sale_key)


def sell(db, cart, tender_type, cash, sale_key, cashier):
    # 1. Lock the stock. Other checkouts with these products now wait until we are done.
    stock = lock_stock(db, list(cart))

    # 2. Check every product. Prices and tax rates come from the database, never from the website.
    items = []
    for product_id, quantity in cart.items():
        product = db.execute(
            """SELECT name, selling_price, tax_rate, is_active
               FROM products WHERE product_id = %s""",
            [product_id],
        ).fetchone()
        if not product:
            raise not_found("product")
        check_can_be_sold(product, product_id, quantity, stock[product_id])
        items.append(calculate_item(product_id, quantity, product))

    # 3. Add everything up and check the cash.
    subtotal = add_up(item["line_total"] for item in items)
    tax = add_up(item["tax"] for item in items)
    total = add_up([subtotal, tax])
    paid = cash if tender_type == "CASH" else total
    if paid < total:
        raise ApiError(400, "INSUFFICIENT_TENDER", "The cash received is less than the total.")

    # 4. Save it. For every sold item a trigger in the database takes the stock out.
    receipt_id = db.execute(
        """INSERT INTO sales_receipts (cashier_id, subtotal, tax_total, total, tender_type,
                                       amount_tendered, change_due, idempotency_key)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING receipt_id""",
        [
            cashier["user_id"],
            subtotal,
            tax,
            total,
            tender_type,
            paid,
            add_up([paid, -total]),
            sale_key,
        ],
    ).fetchone()["receipt_id"]
    for item in items:
        db.execute(
            """INSERT INTO sales_items (receipt_id, product_id, quantity, unit_price, tax_amount,
                                        line_total)
               VALUES (%(receipt_id)s, %(product_id)s, %(quantity)s, %(price)s, %(tax)s,
                       %(line_total)s)""",
            {**item, "receipt_id": receipt_id},
        )
    return find_receipt(db, "receipt_id", receipt_id)


def check_cart(data):
    """Returns {product id: quantity}. A product that was sent twice is added together."""
    items = data.get("items")
    if not isinstance(items, list) or not items:
        raise invalid("items", NO_ITEMS)
    if len(items) > 500:
        raise invalid("items", "This sale has too many different products.")

    cart = {}
    for item in items:
        if not isinstance(item, dict):
            raise invalid("items", NO_ITEMS)
        product_id = checks.id_number(item, "productId", "This product no longer exists.")
        quantity = checks.whole_number(
            item, "qty", "A quantity is a whole number from 1 to 10,000.", lowest=1, highest=10_000
        )
        cart[product_id] = cart.get(product_id, 0) + quantity
    return cart


def check_can_be_sold(product, product_id, quantity, in_stock):
    name = product["name"]
    if not product["is_active"]:
        raise ApiError(
            409,
            "PRODUCT_ARCHIVED",
            f"{name} is no longer on sale. Remove it to finish the sale.",
        )
    if quantity > in_stock:
        raise ApiError(
            409,
            "INSUFFICIENT_STOCK",
            f"Only {in_stock} of {name} left in stock. The sale was not completed.",
            {"productId": str(product_id), "available": in_stock},
        )


def calculate_item(product_id, quantity, product):
    """Works out one line of the receipt.

    We calculate in whole cents, because 0.1 * 3 is 0.30000000000000004 on a computer.
    The tax is rounded on every line. The website does the same, so both show the same total.
    """
    total_cents = round(product["selling_price"] * 100) * quantity
    rate = round(product["tax_rate"] * 100)
    # Adding half before dividing rounds half a cent up.
    tax_cents = (total_cents * rate + 5000) // 10_000
    return {
        "product_id": product_id,
        "quantity": quantity,
        "price": product["selling_price"],
        "line_total": total_cents / 100,
        "tax": tax_cents / 100,
    }


def add_up(amounts):
    return sum(round(amount * 100) for amount in amounts) / 100


def find_receipt(db, column, value):
    """Column is "receipt_id" or "idempotency_key". Returns None if there is no such receipt."""
    receipt = db.execute(
        f"""SELECT receipt_id AS "receiptId",
                   created_at::timestamptz AS "createdAt",
                   users.full_name AS "cashierName",
                   subtotal,
                   tax_total AS tax,
                   total,
                   tender_type AS "tenderType",
                   amount_tendered AS "tenderAmount",
                   change_due AS "changeDue"
            FROM sales_receipts
            JOIN users ON users.user_id = sales_receipts.cashier_id
            WHERE {column} = %s""",
        [value],
    ).fetchone()
    if not receipt:
        return None

    receipt["items"] = db.execute(
        """SELECT sales_items.product_id::text AS "productId",
                  products.name,
                  sales_items.quantity AS qty,
                  sales_items.unit_price AS "unitPrice",
                  sales_items.line_total AS "lineTotal",
                  sales_items.tax_amount AS "taxAmount"
           FROM sales_items
           JOIN products ON products.product_id = sales_items.product_id
           WHERE receipt_id = %s
           ORDER BY sale_item_id""",
        [receipt["receiptId"]],
    ).fetchall()
    receipt["receiptId"] = f"R-{receipt['receiptId']}"
    return receipt
