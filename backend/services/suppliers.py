"""The companies that deliver to the store."""

import re

from psycopg.errors import ForeignKeyViolation, UniqueViolation

import checks
from database import connect
from errors import duplicate, invalid, not_found

PAYMENT_TERMS = ["COD", "NET15", "NET30", "NET60"]

SUPPLIER = """
    SELECT supplier_id::text AS id,
           name,
           COALESCE(contact_name, '') AS "contactPerson",
           COALESCE(phone, '') AS phone,
           COALESCE(email, '') AS email,
           COALESCE(address, '') AS address,
           COALESCE(payment_terms, 'COD') AS "paymentTerms",
           status
    FROM suppliers
"""


def all_suppliers():
    with connect() as db:
        return db.execute(f"{SUPPLIER} ORDER BY name").fetchall()


def create_supplier(data):
    supplier = check_supplier({**data, "status": "ACTIVE"})
    try:
        with connect() as db:
            supplier_id = db.execute(
                """INSERT INTO suppliers (name, contact_name, phone, email, address,
                                          payment_terms, status)
                   VALUES (%(name)s, %(contact)s, %(phone)s, %(email)s, %(address)s,
                           %(terms)s, %(status)s)
                   RETURNING supplier_id""",
                supplier,
            ).fetchone()["supplier_id"]
            return find_supplier(db, supplier_id)
    except UniqueViolation:
        raise duplicate("name", "A supplier with this name is already registered.")


def change_supplier(supplier_id, changes):
    """Only the fields in "changes" get a new value."""
    try:
        with connect() as db:
            supplier = check_supplier({**find_supplier(db, supplier_id), **changes})
            db.execute(
                """UPDATE suppliers
                   SET name = %(name)s, contact_name = %(contact)s, phone = %(phone)s,
                       email = %(email)s, address = %(address)s, payment_terms = %(terms)s,
                       status = %(status)s
                   WHERE supplier_id = %(supplier_id)s""",
                {**supplier, "supplier_id": supplier_id},
            )
            return find_supplier(db, supplier_id)
    except UniqueViolation:
        raise duplicate("name", "A supplier with this name is already registered.")


def remove_supplier(supplier_id):
    """Deletes the supplier. One that already has orders is only made inactive."""
    try:
        with connect() as db:
            find_supplier(db, supplier_id)
            db.execute("DELETE FROM suppliers WHERE supplier_id = %s", [supplier_id])
        return "DELETED"
    except ForeignKeyViolation:
        # The database refuses to delete a supplier that an order still points to.
        with connect() as db:
            db.execute(
                "UPDATE suppliers SET status = 'INACTIVE' WHERE supplier_id = %s", [supplier_id]
            )
        return "INACTIVE"


def find_supplier(db, supplier_id):
    supplier = db.execute(f"{SUPPLIER} WHERE supplier_id = %s", [supplier_id]).fetchone()
    if not supplier:
        raise not_found("supplier")
    return supplier


def check_supplier(data):
    supplier = {
        "name": checks.text(data, "name", "Enter the company name."),
        "contact": checks.text(data, "contactPerson", "Enter who to ask for.", 100),
        "phone": checks.text(data, "phone", "Enter a phone number."),
        "email": checks.text(data, "email", "Enter an email address."),
        "address": str(data.get("address") or "").strip(),
        "terms": checks.one_of(data, "paymentTerms", PAYMENT_TERMS, "Choose the payment terms."),
        "status": checks.one_of(data, "status", ["ACTIVE", "INACTIVE"], "Choose a status."),
    }
    if not re.fullmatch(r"\+?[0-9\s()-]{7,20}", supplier["phone"]):
        raise invalid("phone", "Enter a phone number, for example +963 11 555 0100.")
    if not re.fullmatch(r"\S+@\S+\.\S+", supplier["email"]):
        raise invalid("email", "Enter an email address, for example orders@company.com.")
    if len(supplier["address"]) > 255:
        raise invalid("address", "This address is too long.")
    return supplier
