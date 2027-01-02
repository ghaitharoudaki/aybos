from flask import Blueprint, g, request

from errors import invalid
from login import CASHIER, MANAGER, only_for
from services import sales

routes = Blueprint("sales", __name__)


@routes.post("/sales/checkout")
@only_for(MANAGER, CASHIER)
def checkout():
    # An empty key counts as no key. Otherwise all sales with an empty key would be the same sale.
    sale_key = request.headers.get("Idempotency-Key") or None
    if sale_key and len(sale_key) > 64:
        raise invalid("Idempotency-Key", "This sale key is too long.")
    return sales.checkout(request.get_json(), sale_key, g.user), 201
