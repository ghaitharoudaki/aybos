"""Products, their prices and their categories."""

from psycopg.errors import ForeignKeyViolation, UniqueViolation

import checks
from database import connect
from errors import ApiError, duplicate, forbidden, invalid, not_found
from login import MANAGER

PRICE_MESSAGE = "Enter a price, for example 120 or 85.50."
TAX_MESSAGE = "Enter the tax rate from 0 to 100."

PRODUCT = """
    SELECT products.product_id::text AS id,
           products.name,
           products.sku,
           products.barcode,
           products.category_id::text AS "categoryId",
           categories.name AS "categoryName",
           products.cost_price AS "costPrice",
           products.selling_price AS "sellingPrice",
           products.tax_rate AS "taxRate",
           products.reorder_level AS "reorderLevel",
           inventory.current_stock AS "currentStock",
           CASE WHEN products.is_active THEN 'ACTIVE' ELSE 'ARCHIVED' END AS status
    FROM products
    JOIN categories ON categories.category_id = products.category_id
    JOIN inventory ON inventory.product_id = products.product_id
"""


def all_products():
    with connect() as db:
        return db.execute(f"{PRODUCT} ORDER BY products.name").fetchall()


def products_on_sale():
    with connect() as db:
        return db.execute(f"{PRODUCT} WHERE products.is_active ORDER BY products.name").fetchall()


def find_by_code(code):
    """The checkout looks for exactly one barcode or SKU."""
    with connect() as db:
        return db.execute(
            f"""{PRODUCT} WHERE products.is_active
                AND (products.barcode = %s OR products.sku = UPPER(%s))""",
            [code, code],
        ).fetchall()


def create_product(data, user):
    product = check_details(data)
    price = checks.money(data, "sellingPrice", PRICE_MESSAGE)
    check_loss(price, product["cost"], user, data.get("managerOverride") is True)

    try:
        with connect() as db:
            product_id = db.execute(
                """INSERT INTO products (name, sku, barcode, category_id, cost_price, tax_rate,
                                         reorder_level, selling_price)
                   VALUES (%(name)s, %(sku)s, %(barcode)s, %(category_id)s, %(cost)s, %(tax_rate)s,
                           %(reorder_level)s, %(price)s)
                   RETURNING product_id""",
                {**product, "price": price},
            ).fetchone()["product_id"]
            if price < product["cost"]:
                remember_price(db, product_id, price, price, product["cost"], user)
            return find_product(db, product_id)
    except (UniqueViolation, ForeignKeyViolation) as error:
        raise explain(error, product)


def change_product(product_id, changes, user):
    """Only the fields in "changes" get a new value. The price has its own function."""
    try:
        with connect() as db:
            lock_product(db, product_id)
            old = find_product(db, product_id)
            data = {**old, **changes}
            product = check_details(data)
            status = checks.one_of(data, "status", ["ACTIVE", "ARCHIVED"], "Choose a status.")

            # The tax rate decides what customers pay, so it is as sensitive as the price.
            if product["tax_rate"] != old["taxRate"] and user["role"] != MANAGER:
                raise forbidden("Only a manager can change the tax rate.")
            if product["cost"] != old["costPrice"]:
                check_loss(old["sellingPrice"], product["cost"], user, True)

            db.execute(
                """UPDATE products
                   SET name = %(name)s, sku = %(sku)s, barcode = %(barcode)s,
                       category_id = %(category_id)s, cost_price = %(cost)s,
                       tax_rate = %(tax_rate)s, reorder_level = %(reorder_level)s,
                       is_active = %(is_active)s
                   WHERE product_id = %(product_id)s""",
                {**product, "is_active": status == "ACTIVE", "product_id": product_id},
            )
            return find_product(db, product_id)
    except (UniqueViolation, ForeignKeyViolation) as error:
        raise explain(error, product)


def change_price(product_id, data, user):
    new_price = checks.money(data, "sellingPrice", PRICE_MESSAGE)
    with connect() as db:
        lock_product(db, product_id)
        old = find_product(db, product_id)
        check_loss(new_price, old["costPrice"], user, data.get("managerOverride") is True)
        if new_price != old["sellingPrice"]:
            db.execute(
                "UPDATE products SET selling_price = %s WHERE product_id = %s",
                [new_price, product_id],
            )
            remember_price(db, product_id, old["sellingPrice"], new_price, old["costPrice"], user)
        return find_product(db, product_id)


def find_product(db, product_id):
    product = db.execute(f"{PRODUCT} WHERE products.product_id = %s", [product_id]).fetchone()
    if not product:
        raise not_found("product")
    return product


def lock_product(db, product_id):
    """Nobody else can change this product until we are done."""
    db.execute("SELECT 1 FROM products WHERE product_id = %s FOR UPDATE", [product_id])


def remember_price(db, product_id, old_price, new_price, cost, user):
    """Writes down who changed a price, and if it is a loss for the store."""
    db.execute(
        """INSERT INTO price_audit_log
               (product_id, old_price, new_price, below_cost_override, changed_by)
           VALUES (%s, %s, %s, %s, %s)""",
        [product_id, old_price, new_price, new_price < cost, user["user_id"]],
    )


def check_details(data):
    """Everything about a product except the selling price."""
    product = {
        "name": checks.text(data, "name", "Enter the product name."),
        "sku": checks.text(data, "sku", "Enter a short code, for example DAI-001.", 30).upper(),
        "barcode": checks.text(data, "barcode", "Enter the barcode.", 14),
        "category_id": checks.id_number(data, "categoryId", "Choose a category."),
        "cost": checks.money(data, "costPrice", PRICE_MESSAGE),
        "tax_rate": checks.money(data, "taxRate", TAX_MESSAGE, highest=100),
        "reorder_level": checks.whole_number(
            data, "reorderLevel", "Enter a whole number, for example 20."
        ),
    }
    check_barcode(product["barcode"])
    return product


def check_barcode(barcode):
    """Barcodes have 12 digits (UPC) or 13 (EAN). The last digit is there to find typing mistakes."""
    if not barcode.isascii() or not barcode.isdigit() or len(barcode) not in (12, 13):
        raise invalid("barcode", "A barcode has 12 or 13 digits.")

    digits = [int(digit) for digit in barcode.zfill(13)]
    # Every second digit counts three times.
    total = sum(digits[0:12:2]) + 3 * sum(digits[1:12:2])
    expected = (10 - total % 10) % 10
    if digits[12] != expected:
        raise invalid(
            "barcode", f"The last digit should be {expected}. Check for a typing mistake."
        )


def check_loss(price, cost, user, is_confirmed):
    """Selling below cost loses money. Only a manager can allow it."""
    if price < cost and not (user["role"] == MANAGER and is_confirmed):
        raise ApiError(
            409, "BELOW_COST", "The selling price is below cost. Only a manager can confirm this."
        )


def explain(error, product):
    """Turns a refusal of the database into a sentence that helps the user."""
    constraint = error.diag.constraint_name
    if constraint == "fk_products_category":
        return invalid("categoryId", "This category no longer exists. Choose another one.")

    field = "barcode" if constraint == "products_barcode_key" else "sku"
    with connect() as db:
        other = db.execute(
            f"SELECT name FROM products WHERE {field} = %s", [product[field]]
        ).fetchone()
    name = other["name"] if other else "another product"
    if field == "barcode":
        return duplicate("barcode", f"Barcode already registered to product: {name}.", name)
    return duplicate("sku", f"SKU already used by product: {name}.", name)


# Categories only have a name.


def all_categories():
    with connect() as db:
        return db.execute(
            "SELECT category_id::text AS id, name FROM categories ORDER BY name"
        ).fetchall()


def create_category(data):
    name = checks.text(data, "name", "Enter a name.", 80)
    try:
        with connect() as db:
            return db.execute(
                "INSERT INTO categories (name) VALUES (%s) RETURNING category_id::text AS id, name",
                [name],
            ).fetchone()
    except UniqueViolation:
        raise duplicate("name", "A category with this name already exists.")


def rename_category(category_id, data):
    name = checks.text(data, "name", "Enter a name.", 80)
    try:
        with connect() as db:
            category = db.execute(
                """UPDATE categories SET name = %s WHERE category_id = %s
                   RETURNING category_id::text AS id, name""",
                [name, category_id],
            ).fetchone()
    except UniqueViolation:
        raise duplicate("name", "A category with this name already exists.")
    if not category:
        raise not_found("category")
    return category
