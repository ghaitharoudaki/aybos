from flask import Blueprint, g, request

from errors import invalid
from login import CASHIER, MANAGER, only_for
from services import sales

routes = Blueprint("sales", __name__)


@routes.post("/sales/checkout")
@only_for(MANAGER, CASHIER)
def checkout():
    sale_key = request.headers.get("Idempotency-Key")
    if sale_key and len(sale_key) > 64:
        raise invalid("Idempotency-Key", "This sale key is too long.")
    return sales.checkout(request.get_json(), sale_key, g.user), 201
