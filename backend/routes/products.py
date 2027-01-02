from flask import Blueprint, g, request

import checks
from login import CASHIER, INVENTORY, MANAGER, PURCHASING, only_for
from services import products

routes = Blueprint("products", __name__)


@routes.get("/products")
@only_for(MANAGER, CASHIER, INVENTORY, PURCHASING)
def list_products():
    code = request.args.get("code")
    is_cashier = g.user["role"] == CASHIER

    if code:
        found = products.find_by_code(code)
    elif is_cashier:
        found = products.products_on_sale()
    else:
        found = products.all_products()

    # What the store pays its suppliers is none of the cashier's business.
    if is_cashier:
        for product in found:
            del product["costPrice"]
    return found


@routes.post("/products")
@only_for(MANAGER, INVENTORY)
def create_product():
    return products.create_product(request.get_json(), g.user), 201


@routes.put("/products/<product_id>")
@only_for(MANAGER, INVENTORY)
def change_product(product_id):
    product_id = checks.id_from_address(product_id, "product")
    return products.change_product(product_id, request.get_json(), g.user)


@routes.put("/products/<product_id>/price")
@only_for(MANAGER)
def change_price(product_id):
    product_id = checks.id_from_address(product_id, "product")
    return products.change_price(product_id, request.get_json(), g.user)


@routes.get("/categories")
@only_for(MANAGER, INVENTORY, PURCHASING)
def list_categories():
    return products.all_categories()


@routes.post("/categories")
@only_for(MANAGER)
def create_category():
    return products.create_category(request.get_json()), 201


@routes.put("/categories/<category_id>")
@only_for(MANAGER)
def rename_category(category_id):
    category_id = checks.id_from_address(category_id, "category")
    return products.rename_category(category_id, request.get_json())
