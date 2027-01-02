"""Purchase orders, from the first draft until the goods have arrived.

DRAFT -> PENDING -> ISSUED -> PARTIALLY_RECEIVED -> COMPLETED
               \\-> REJECTED
"""

import checks
from database import connect
from errors import ApiError, invalid, not_found
from login import MANAGER
from services.inventory import lock_stock

# What can come after each status.
NEXT_STATUS = {
    "DRAFT": ["PENDING"],
    "PENDING": ["ISSUED", "REJECTED"],
    "ISSUED": ["PARTIALLY_RECEIVED", "COMPLETED"],
    "PARTIALLY_RECEIVED": ["PARTIALLY_RECEIVED", "COMPLETED"],
    "COMPLETED": [],
    "REJECTED": [],
}

ORDER = """
    SELECT orders.po_id,
           'PO-' || orders.po_id AS id,
           orders.supplier_id::text AS "supplierId",
           suppliers.name AS "supplierName",
           orders.status,
           orders.expected_date AS "expectedDate",
           orders.created_at::timestamptz AS "createdAt",
           writer.full_name AS "createdBy",
           manager.full_name AS "decidedBy",
           orders.rejection_reason AS "rejectionReason",
           (SELECT COALESCE(SUM(ordered_qty * unit_cost), 0)
            FROM po_items WHERE po_id = orders.po_id) AS "totalCost"
    FROM purchase_orders AS orders
    JOIN suppliers ON suppliers.supplier_id = orders.supplier_id
    JOIN users AS writer ON writer.user_id = orders.created_by
    LEFT JOIN users AS manager ON manager.user_id = orders.approved_by
"""


def all_orders():
    with connect() as db:
        orders = db.execute(
            f"{ORDER} ORDER BY orders.created_at DESC, orders.po_id DESC"
        ).fetchall()
        return [add_details(db, order) for order in orders]


def one_order(order_id):
    with connect() as db:
        return find_order(db, order_id)


def find_order(db, order_id):
    order = db.execute(f"{ORDER} WHERE orders.po_id = %s", [order_id]).fetchone()
    if not order:
        raise not_found("purchase order")
    return add_details(db, order)


def add_details(db, order):
    """Adds the products of an order, and the deliveries that came for it."""
    order_id = order.pop("po_id")
    order["items"] = db.execute(
        """SELECT products.product_id::text AS "productId",
                  products.name AS "productName",
                  products.sku,
                  po_items.ordered_qty AS qty,
                  po_items.unit_cost AS "unitCost",
                  po_items.received_qty AS "receivedQty"
           FROM po_items
           JOIN products ON products.product_id = po_items.product_id
           WHERE po_id = %s
           ORDER BY po_item_id""",
        [order_id],
    ).fetchall()

    notes = db.execute(
        """SELECT grn_id, 'GRN-' || grn_id AS id,
                  received_at::timestamptz AS "createdAt",
                  users.full_name AS "receivedBy"
           FROM goods_received_notes
           JOIN users ON users.user_id = goods_received_notes.received_by
           WHERE po_id = %s
           ORDER BY grn_id""",
        [order_id],
    ).fetchall()
    for note in notes:
        note["items"] = db.execute(
            """SELECT products.product_id::text AS "productId",
                      products.name AS "productName",
                      quantity_delta AS "receivedQty"
               FROM stock_movement_log AS log
               JOIN products ON products.product_id = log.product_id
               WHERE grn_id = %s
               ORDER BY movement_id""",
            [note.pop("grn_id")],
        ).fetchall()
    order["goodsReceivedNotes"] = notes
    return order


def create_order(data, user):
    order = check_order(data)
    with connect() as db:
        check_supplier_and_products(db, order)
        order_id = db.execute(
            """INSERT INTO purchase_orders (supplier_id, expected_date, status, created_by)
               VALUES (%s, %s, %s, %s) RETURNING po_id""",
            [order["supplier_id"], order["expected_date"], order["status"], user["user_id"]],
        ).fetchone()["po_id"]
        save_items(db, order_id, order["items"])
        return find_order(db, order_id)


def change_draft(order_id, data):
    order = check_order(data)
    with connect() as db:
        status = lock_order(db, order_id)
        if status != "DRAFT":
            raise ApiError(409, "INVALID_STATE", "Only a draft can be edited.", {"status": status})
        check_supplier_and_products(db, order)
        db.execute(
            """UPDATE purchase_orders SET supplier_id = %s, expected_date = %s, status = %s
               WHERE po_id = %s""",
            [order["supplier_id"], order["expected_date"], order["status"], order_id],
        )
        db.execute("DELETE FROM po_items WHERE po_id = %s", [order_id])
        save_items(db, order_id, order["items"])
        return find_order(db, order_id)


def send_for_approval(order_id):
    with connect() as db:
        check_next_status(lock_order(db, order_id), "PENDING")
        set_status(db, order_id, "PENDING")
        return find_order(db, order_id)


def approve(order_id, manager):
    return decide(order_id, "ISSUED", None, manager)


def reject(order_id, data, manager):
    reason = checks.text(data, "reason", "Write the reason.", 255)
    return decide(order_id, "REJECTED", reason, manager)


def decide(order_id, new_status, reason, manager):
    with connect() as db:
        check_next_status(lock_order(db, order_id), new_status)
        db.execute(
            """UPDATE purchase_orders
               SET status = %s, rejection_reason = %s, approved_by = %s,
                   approved_at = CURRENT_TIMESTAMP
               WHERE po_id = %s""",
            [new_status, reason, manager["user_id"], order_id],
        )
        return find_order(db, order_id)


def receive(order_id, data, user):
    """Records a delivery. The order, the delivery note and the stock change together."""
    delivered = check_delivery(data)
    manager_agrees = user["role"] == MANAGER and data.get("managerSignOff") is True

    with connect() as db:
        check_next_status(lock_order(db, order_id), "COMPLETED")
        items = db.execute(
            """SELECT po_item_id, product_id, ordered_qty, received_qty
               FROM po_items WHERE po_id = %s""",
            [order_id],
        ).fetchall()
        if not set(delivered) <= {item["product_id"] for item in items}:
            raise invalid("items", "This delivery contains a product that was not ordered.")

        too_much = False
        everything_arrived = True
        for item in items:
            units = delivered.get(item["product_id"], 0)
            received = item["received_qty"] + units
            # More than 10% above the order. Written with whole numbers to avoid rounding errors.
            # Extra units from an earlier delivery already have their sign-off.
            if units > 0 and received * 10 > item["ordered_qty"] * 11:
                too_much = True
            if received < item["ordered_qty"]:
                everything_arrived = False
        if too_much and not manager_agrees:
            raise ApiError(
                403,
                "MANAGER_SIGN_OFF_REQUIRED",
                "The delivery is more than 10% over the order. A manager must sign off.",
            )

        lock_stock(db, [product_id for product_id, units in delivered.items() if units > 0])
        note_id = db.execute(
            """INSERT INTO goods_received_notes (po_id, received_by, approved_by)
               VALUES (%s, %s, %s) RETURNING grn_id""",
            [order_id, user["user_id"], user["user_id"] if too_much else None],
        ).fetchone()["grn_id"]
        for item in items:
            units = delivered.get(item["product_id"], 0)
            if units > 0:
                # This function in the database updates the order, the log and the stock.
                db.execute(
                    "SELECT receive_purchase_item(%s, %s, %s)", [note_id, item["po_item_id"], units]
                )
        set_status(db, order_id, "COMPLETED" if everything_arrived else "PARTIALLY_RECEIVED")
        return find_order(db, order_id)


def lock_order(db, order_id):
    """Returns the status. Nobody else can change this order until we are done."""
    order = db.execute(
        "SELECT status FROM purchase_orders WHERE po_id = %s FOR UPDATE", [order_id]
    ).fetchone()
    if not order:
        raise not_found("purchase order")
    return order["status"]


def check_next_status(status, new_status):
    if new_status not in NEXT_STATUS[status]:
        raise ApiError(
            409,
            "INVALID_STATE",
            "Someone else has already changed this order. Reload to see where it stands.",
            {"status": status},
        )


def set_status(db, order_id, status):
    db.execute("UPDATE purchase_orders SET status = %s WHERE po_id = %s", [status, order_id])


def save_items(db, order_id, items):
    for item in items:
        db.execute(
            """INSERT INTO po_items (po_id, product_id, ordered_qty, unit_cost)
               VALUES (%s, %s, %s, %s)""",
            [order_id, item["product_id"], item["quantity"], item["unit_cost"]],
        )


def check_order(data):
    supplier_id = checks.id_number(data, "supplierId", "Choose a supplier.")
    expected_date = checks.day(data, "expectedDate", "Choose the day the goods should arrive.")

    items = []
    for item in check_list(data, "Add at least one product."):
        items.append(
            {
                "product_id": checks.id_number(item, "productId", "Choose a product."),
                "quantity": checks.whole_number(
                    item, "qty", "Enter a whole number of units.", lowest=1
                ),
                "unit_cost": checks.money(item, "unitCost", "Enter a price."),
            }
        )
    if len({item["product_id"] for item in items}) < len(items):
        raise invalid("items", "A product can appear only once in an order.")

    return {
        "supplier_id": supplier_id,
        "expected_date": expected_date,
        "items": items,
        "status": "PENDING" if data.get("submit") is True else "DRAFT",
    }


def check_delivery(data):
    """Returns {product id: units that arrived}."""
    delivered = {}
    for item in check_list(data, "Enter what arrived."):
        product_id = checks.id_number(item, "productId", "Choose a product.")
        if product_id in delivered:
            raise invalid("items", "A product can appear only once in a delivery.")
        delivered[product_id] = checks.whole_number(
            item, "receivedQty", "Enter what arrived, or 0 if nothing did."
        )
    if sum(delivered.values()) == 0:
        raise invalid("items", "Nothing arrived, so there is nothing to record.")
    return delivered


def check_list(data, message):
    items = data.get("items")
    if not isinstance(items, list) or not items:
        raise invalid("items", message)
    if len(items) > 200:
        raise invalid("items", "This order has too many products.")
    if not all(isinstance(item, dict) for item in items):
        raise invalid("items", message)
    return items


def check_supplier_and_products(db, order):
    supplier = db.execute(
        "SELECT name, status FROM suppliers WHERE supplier_id = %s", [order["supplier_id"]]
    ).fetchone()
    if not supplier:
        raise not_found("supplier")
    if supplier["status"] == "INACTIVE":
        message = f"{supplier['name']} is inactive."
        raise ApiError(409, "SUPPLIER_INACTIVE", message, {"field": "supplierId"})

    for item in order["items"]:
        product = db.execute(
            "SELECT 1 FROM products WHERE product_id = %s", [item["product_id"]]
        ).fetchone()
        if not product:
            raise not_found("product")
