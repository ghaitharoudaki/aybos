from flask import Blueprint, g, request

import checks
from login import INVENTORY, MANAGER, only_for
from services import inventory

routes = Blueprint("inventory", __name__)


@routes.get("/inventory/<product_id>/movements")
@only_for(MANAGER, INVENTORY)
def list_movements(product_id):
    return inventory.movements_of(checks.id_from_address(product_id, "product"))


@routes.post("/inventory/adjust")
@only_for(MANAGER, INVENTORY)
def write_off():
    return {"newBalance": inventory.write_off(request.get_json(), g.user)}
