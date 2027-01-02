from flask import Blueprint, request

import checks
from login import MANAGER, PURCHASING, only_for
from services import suppliers

routes = Blueprint("suppliers", __name__)


@routes.get("/suppliers")
@only_for(MANAGER, PURCHASING)
def list_suppliers():
    return suppliers.all_suppliers()


@routes.post("/suppliers")
@only_for(MANAGER, PURCHASING)
def create_supplier():
    return suppliers.create_supplier(request.get_json()), 201


@routes.put("/suppliers/<supplier_id>")
@only_for(MANAGER, PURCHASING)
def change_supplier(supplier_id):
    supplier_id = checks.id_from_address(supplier_id, "supplier")
    return suppliers.change_supplier(supplier_id, request.get_json())


@routes.delete("/suppliers/<supplier_id>")
@only_for(MANAGER, PURCHASING)
def remove_supplier(supplier_id):
    return {"outcome": suppliers.remove_supplier(checks.id_from_address(supplier_id, "supplier"))}
