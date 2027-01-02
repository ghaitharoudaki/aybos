import pytest
from conftest import product, query


def butter(**changes):
    return {
        "name": "Butter 200 g",
        "sku": "dai-009",
        "barcode": "4006381333931",
        "categoryId": product("DAI-001")["categoryId"],
        "costPrice": 90,
        "sellingPrice": 120.5,
        "taxRate": 5,
        "reorderLevel": 10,
        **changes,
    }


def test_the_list_has_everything_the_website_shows(officer):
    assert len(officer.get("/products").json) == 26
    milk = product("DAI-001")
    assert milk.pop("id") and milk.pop("categoryId")
    assert milk == {
        "name": "Whole milk 1 L",
        "sku": "DAI-001",
        "barcode": "6211002004116",
        "categoryName": "Dairy",
        "costPrice": 98,
        "sellingPrice": 120,
        "taxRate": 5,
        "reorderLevel": 30,
        "currentStock": 64,
        "status": "ACTIVE",
    }


def test_a_product_is_found_by_barcode_or_sku(cashier):
    assert cashier.get("/products?code=6211002004116").json[0]["sku"] == "DAI-001"
    assert cashier.get("/products?code=dai-001").json[0]["sku"] == "DAI-001"
    assert cashier.get("/products?code=999").json == []
    assert cashier.get("/products?code=' OR '1'='1").json == []


def test_a_cashier_sees_what_is_on_sale_but_not_what_it_cost(manager, cashier):
    manager.put(f"/products/{product('BAK-001')['id']}", {"status": "ARCHIVED"})
    products = cashier.get("/products").json
    assert len(products) == 25
    assert "BAK-001" not in [item["sku"] for item in products]
    for item in products + cashier.get("/products?code=DAI-001").json:
        assert "sellingPrice" in item
        assert "costPrice" not in item


def test_a_clerk_adds_a_product_that_starts_with_no_stock(clerk):
    answer = clerk.post("/products", butter())
    assert answer.status_code == 201
    assert answer.json["sku"] == "DAI-009"
    assert answer.json["sellingPrice"] == 120.5
    assert answer.json["currentStock"] == 0


def test_a_used_barcode_or_sku_names_the_other_product(manager):
    for field, value in [("barcode", "6211002004116"), ("sku", "DAI-001")]:
        answer = manager.post("/products", butter(**{field: value}))
        assert answer.status_code == 409
        assert answer.json["details"] == {"field": field, "existingName": "Whole milk 1 L"}


@pytest.mark.parametrize(
    "field, value",
    [
        ("barcode", "4006381333932"),
        ("barcode", "123"),
        ("name", "  "),
        ("taxRate", 101),
        ("costPrice", 1.234),
        ("costPrice", "90"),
        ("costPrice", True),
        ("reorderLevel", 1.5),
        ("categoryId", "9999"),
        ("categoryId", None),
    ],
)
def test_a_mistake_is_reported_at_the_right_field(manager, field, value):
    answer = manager.post("/products", butter(**{field: value}))
    assert answer.status_code == 400
    assert answer.json["code"] == "VALIDATION"
    assert answer.json["details"]["field"] == field


def test_selling_at_a_loss_needs_a_manager_and_is_written_down(manager, clerk):
    below_cost = butter(sellingPrice=80, managerOverride=True)
    assert clerk.post("/products", below_cost).json["code"] == "BELOW_COST"

    path = f"/products/{product('DAI-001')['id']}/price"
    assert manager.put(path, {"sellingPrice": 90}).json["code"] == "BELOW_COST"
    allowed = manager.put(path, {"sellingPrice": 90, "managerOverride": True})
    assert allowed.json["sellingPrice"] == 90
    assert manager.put(path, {"sellingPrice": 130}).json["sellingPrice"] == 130

    assert query(
        "SELECT old_price, new_price, below_cost_override FROM price_audit_log ORDER BY audit_id"
    ) == [
        {"old_price": 120, "new_price": 90, "below_cost_override": True},
        {"old_price": 90, "new_price": 130, "below_cost_override": False},
    ]


def test_only_a_manager_changes_prices_and_tax(manager, clerk):
    path = f"/products/{product('DAI-001')['id']}"
    assert clerk.put(f"{path}/price", {"sellingPrice": 130}).status_code == 403
    assert clerk.put(path, {"taxRate": 0}).status_code == 403
    assert clerk.put(path, {"reorderLevel": 25}).json["reorderLevel"] == 25
    assert manager.put(path, {"taxRate": 0}).json["taxRate"] == 0


def test_a_clerk_cannot_raise_the_cost_above_the_price(clerk):
    path = f"/products/{product('DAI-001')['id']}"
    assert clerk.put(path, {"costPrice": 500}).json["code"] == "BELOW_COST"


def test_an_unknown_product_is_not_found(manager):
    assert manager.put("/products/999999", {"reorderLevel": 1}).status_code == 404
    assert manager.put("/products/abc", {"reorderLevel": 1}).status_code == 404


def test_categories_are_added_and_renamed_but_never_twice(manager, clerk):
    created = manager.post("/categories", {"name": "Frozen"})
    assert created.status_code == 201
    assert manager.post("/categories", {"name": "FROZEN"}).status_code == 409
    renamed = manager.put(f"/categories/{created.json['id']}", {"name": "Freezer"})
    assert renamed.json == {"id": created.json["id"], "name": "Freezer"}
    assert clerk.post("/categories", {"name": "X"}).status_code == 403
