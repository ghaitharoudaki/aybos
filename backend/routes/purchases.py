from flask import Blueprint, g, request

from checks import id_from_address
from login import INVENTORY, MANAGER, PURCHASING, only_for
from services import purchases

routes = Blueprint("purchases", __name__)


@routes.get("/purchases")
@only_for(MANAGER, INVENTORY, PURCHASING)
def list_orders():
    return purchases.all_orders()


@routes.get("/purchases/<order_id>")
@only_for(MANAGER, INVENTORY, PURCHASING)
def show_order(order_id):
    return purchases.one_order(id_from_address(order_id, "purchase order"))


@routes.post("/purchases")
@only_for(MANAGER, PURCHASING)
def create_order():
    return purchases.create_order(request.get_json(), g.user), 201


@routes.put("/purchases/<order_id>")
@only_for(MANAGER, PURCHASING)
def change_draft(order_id):
    order_id = id_from_address(order_id, "purchase order")
    return purchases.change_draft(order_id, request.get_json())


@routes.post("/purchases/<order_id>/submit")
@only_for(MANAGER, PURCHASING)
def send_for_approval(order_id):
    return purchases.send_for_approval(id_from_address(order_id, "purchase order"))


@routes.post("/purchases/<order_id>/approve")
@only_for(MANAGER)
def approve(order_id):
    return purchases.approve(id_from_address(order_id, "purchase order"), g.user)


@routes.post("/purchases/<order_id>/reject")
@only_for(MANAGER)
def reject(order_id):
    order_id = id_from_address(order_id, "purchase order")
    return purchases.reject(order_id, request.get_json(), g.user)


@routes.put("/purchases/<order_id>/receive")
@only_for(MANAGER, INVENTORY)
def receive(order_id):
    order_id = id_from_address(order_id, "purchase order")
    return purchases.receive(order_id, request.get_json(), g.user)
