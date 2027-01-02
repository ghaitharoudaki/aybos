"""The stock: its history, and goods that are broken, expired or missing."""

import checks
from database import connect
from errors import ApiError, not_found


def lock_stock(db, product_ids):
    """Returns {product id: units in stock}. Nobody else can change them until we are done.

    The products are always locked in the same order. Otherwise two checkouts could each wait
    for the other one forever.
    """
    rows = db.execute(
        """SELECT product_id, current_stock FROM inventory
           WHERE product_id = ANY(%s) ORDER BY product_id FOR UPDATE""",
        [product_ids],
    ).fetchall()
    stock = {row["product_id"]: row["current_stock"] for row in rows}
    if len(stock) < len(product_ids):
        raise not_found("product")
    return stock


def movements_of(product_id):
    """Everything that ever changed the stock of a product, the newest first."""
    with connect() as db:
        if not db.execute("SELECT 1 FROM products WHERE product_id = %s", [product_id]).fetchone():
            raise not_found("product")

        # A note is what a person wrote. Sales and deliveries point to their document instead.
        return db.execute(
            """SELECT movement_id::text AS id,
                      product_id::text AS "productId",
                      movement_type AS type,
                      quantity_delta AS "quantityDelta",
                      SUM(quantity_delta) OVER (ORDER BY log.created_at, movement_id)
                          AS "balanceAfter",
                      CASE WHEN grn_id IS NOT NULL THEN 'GRN-' || grn_id
                           WHEN receipt_id IS NOT NULL THEN 'R-' || receipt_id
                      END AS "referenceId",
                      CASE WHEN grn_id IS NULL AND receipt_id IS NULL THEN reason END AS note,
                      users.full_name AS "userName",
                      log.created_at::timestamptz AS "createdAt"
               FROM stock_movement_log AS log
               JOIN users ON users.user_id = log.user_id
               WHERE product_id = %s
               ORDER BY log.created_at DESC, movement_id DESC""",
            [product_id],
        ).fetchall()


def write_off(data, user):
    """Takes goods out of the stock that can no longer be sold. Returns what is left."""
    product_id = checks.id_number(data, "productId", "Choose a product.")
    reasons = ["DAMAGE", "EXPIRY", "ADJUSTMENT"]
    kind = checks.one_of(data, "type", reasons, "Choose what happened.")
    change = checks.whole_number(
        data,
        "quantityDelta",
        "A write-off takes at least one unit away.",
        lowest=-1_000_000,
        highest=-1,
    )
    note = checks.text(data, "note", "Write a short note about what happened.", 255)

    with connect() as db:
        in_stock = lock_stock(db, [product_id])[product_id]
        if in_stock + change < 0:
            raise ApiError(
                409,
                "INSUFFICIENT_STOCK",
                f"Cannot write off {-change} units. Total on hand is only {in_stock}.",
                {"productId": str(product_id), "available": in_stock},
            )
        # We only add a line to the log. A trigger in the database then changes the stock.
        db.execute(
            """INSERT INTO stock_movement_log
                   (product_id, movement_type, quantity_delta, reason, user_id)
               VALUES (%s, %s, %s, %s, %s)""",
            [product_id, kind, change, note, user["user_id"]],
        )
    return in_stock + change
