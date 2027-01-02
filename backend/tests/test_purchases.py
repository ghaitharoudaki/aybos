from concurrent.futures import ThreadPoolExecutor

import pytest
from conftest import product, query, signed_in

BAKERY = {
    "name": "Midan Bakery",
    "contactPerson": "Ziad Omar",
    "phone": "+963 11 555 0200",
    "email": "ziad@bakery.example",
    "address": "",
    "paymentTerms": "COD",
}


def new_order(**changes):
    """100 milk from the first supplier, already sent for approval."""
    supplier = signed_in("purchasing").get("/suppliers").json[0]
    order = {
        "supplierId": supplier["id"],
        "expectedDate": "2099-01-01",
        "items": [{"productId": product("DAI-001")["id"], "qty": 100, "unitCost": 5.5}],
        "submit": True,
        **changes,
    }
    return signed_in("purchasing").post("/purchases", order)


def approved_order():
    order_id = new_order().json["id"]
    signed_in("manager").post(f"/purchases/{order_id}/approve")
    return order_id


def receive(person, order_id, units, signed_off=False):
    items = [{"productId": product("DAI-001")["id"], "receivedQty": units}]
    return person.put(
        f"/purchases/{order_id}/receive", {"items": items, "managerSignOff": signed_off}
    )


def test_a_supplier_is_added_and_changed_but_never_twice(officer):
    created = officer.post("/suppliers", BAKERY)
    assert created.status_code == 201
    assert created.json == {**BAKERY, "id": created.json["id"], "status": "ACTIVE"}

    changed = officer.put(f"/suppliers/{created.json['id']}", {"address": "Midan"})
    assert (changed.json["name"], changed.json["address"]) == ("Midan Bakery", "Midan")
    again = officer.post("/suppliers", {**BAKERY, "name": "midan bakery"})
    assert (again.status_code, again.json["details"]["field"]) == (409, "name")


@pytest.mark.parametrize(
    "field, value",
    [("phone", "call me"), ("email", "ziad"), ("contactPerson", ""), ("paymentTerms", "NEVER")],
)
def test_a_mistake_in_a_supplier_is_refused(officer, field, value):
    answer = officer.post("/suppliers", {**BAKERY, field: value})
    assert (answer.status_code, answer.json["details"]["field"]) == (400, field)


def test_a_supplier_with_orders_is_kept_and_others_are_deleted(officer):
    with_orders = officer.get("/suppliers").json[0]["id"]
    assert officer.delete(f"/suppliers/{with_orders}").json == {"outcome": "INACTIVE"}

    fresh = officer.post("/suppliers", BAKERY).json["id"]
    assert officer.delete(f"/suppliers/{fresh}").json == {"outcome": "DELETED"}
    assert officer.delete(f"/suppliers/{fresh}").status_code == 404


def test_the_order_list_is_complete_and_the_newest_comes_first(clerk):
    orders = clerk.get("/purchases").json
    assert len(orders) == 5
    newest = orders[0]
    assert (newest["supplierName"], newest["status"]) == ("Ghouta Dairy Farms", "PENDING")
    assert (newest["totalCost"], newest["createdBy"]) == (7770, "Sami Darwish")
    assert newest["decidedBy"] is None
    assert newest["goodsReceivedNotes"] == []


def test_an_order_from_the_draft_until_everything_has_arrived(officer, manager, clerk):
    draft = new_order(submit=False).json
    path = f"/purchases/{draft['id']}"
    assert (draft["status"], draft["totalCost"]) == ("DRAFT", 550)

    change = {
        "supplierId": draft["supplierId"],
        "expectedDate": "2099-02-01",
        "items": [{"productId": product("DAI-001")["id"], "qty": 50, "unitCost": 6}],
    }
    changed = officer.put(path, change).json
    assert (changed["totalCost"], changed["expectedDate"]) == (300, "2099-02-01")

    assert officer.post(f"{path}/submit").json["status"] == "PENDING"
    assert officer.put(path, change).json["code"] == "INVALID_STATE"
    assert officer.post(f"{path}/approve").status_code == 403
    approved = manager.post(f"{path}/approve").json
    assert (approved["status"], approved["decidedBy"]) == ("ISSUED", "Rana Haddad")
    assert manager.post(f"{path}/approve").json["code"] == "INVALID_STATE"

    assert receive(clerk, draft["id"], 30).json["status"] == "PARTIALLY_RECEIVED"
    done = receive(clerk, draft["id"], 20).json
    assert (done["status"], done["items"][0]["receivedQty"]) == ("COMPLETED", 50)
    assert len(done["goodsReceivedNotes"]) == 2
    first_note = done["goodsReceivedNotes"][0]
    assert first_note["receivedBy"] == "Lina Khoury"
    assert first_note["items"][0]["receivedQty"] == 30
    assert product("DAI-001")["currentStock"] == 64 + 50


def test_a_rejected_order_keeps_the_reason_and_is_closed(manager):
    order_id = new_order().json["id"]
    assert manager.post(f"/purchases/{order_id}/reject", {"reason": ""}).status_code == 400
    rejected = manager.post(f"/purchases/{order_id}/reject", {"reason": "Too much"}).json
    assert (rejected["status"], rejected["rejectionReason"]) == ("REJECTED", "Too much")
    assert receive(manager, order_id, 1).json["code"] == "INVALID_STATE"


def test_more_than_ten_percent_extra_needs_a_manager(manager, clerk):
    order_id = approved_order()
    assert (
        receive(clerk, order_id, 111, signed_off=True).json["code"] == "MANAGER_SIGN_OFF_REQUIRED"
    )
    assert receive(manager, order_id, 111).status_code == 403
    assert receive(clerk, order_id, 90).json["status"] == "PARTIALLY_RECEIVED"
    assert receive(manager, order_id, 21, signed_off=True).json["status"] == "COMPLETED"
    assert product("DAI-001")["currentStock"] == 64 + 111


def test_extra_units_are_signed_off_only_once(manager, clerk):
    milk, bread = product("DAI-001")["id"], product("BAK-001")["id"]
    items = [{"productId": milk, "qty": 10, "unitCost": 5}]
    items.append({"productId": bread, "qty": 10, "unitCost": 5})
    path = f"/purchases/{new_order(items=items).json['id']}"
    manager.post(f"{path}/approve")

    extra_milk = {"items": [{"productId": milk, "receivedQty": 12}], "managerSignOff": True}
    assert manager.put(f"{path}/receive", extra_milk).json["status"] == "PARTIALLY_RECEIVED"
    the_bread = {"items": [{"productId": bread, "receivedQty": 10}]}
    assert clerk.put(f"{path}/receive", the_bread).json["status"] == "COMPLETED"


def test_exactly_ten_percent_extra_is_fine(clerk):
    assert receive(clerk, approved_order(), 110).json["status"] == "COMPLETED"


def test_a_delivery_recorded_twice_at_once_counts_once(clerk):
    order_id = approved_order()
    with ThreadPoolExecutor(2) as pool:
        answers = list(pool.map(lambda _: receive(clerk, order_id, 100), range(2)))
    assert sorted(answer.status_code for answer in answers) == [200, 409]
    assert product("DAI-001")["currentStock"] == 164


def test_mistakes_in_an_order_are_refused():
    milk = {"productId": product("DAI-001")["id"], "qty": 1, "unitCost": 1}
    assert new_order(items=[]).status_code == 400
    assert new_order(items=[milk, milk]).status_code == 400
    assert new_order(items=[{**milk, "qty": 0}]).status_code == 400
    assert new_order(items=[{**milk, "productId": "9999"}]).status_code == 404
    assert new_order(expectedDate="2026-02-31").json["details"]["field"] == "expectedDate"
    assert new_order(supplierId="9999").status_code == 404
    query("UPDATE suppliers SET status = 'INACTIVE'")
    assert new_order().json["code"] == "SUPPLIER_INACTIVE"
