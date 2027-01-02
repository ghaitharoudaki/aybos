import pytest
from conftest import product


def damage(**changes):
    milk = product("DAI-001")["id"]
    return {"productId": milk, "type": "DAMAGE", "quantityDelta": -4, "note": "Leaking", **changes}


def test_a_write_off_lowers_the_stock_and_keeps_the_note(clerk):
    assert clerk.post("/inventory/adjust", damage()).json == {"newBalance": 60}
    newest = clerk.get(f"/inventory/{product('DAI-001')['id']}/movements").json[0]
    assert (newest["type"], newest["quantityDelta"], newest["balanceAfter"]) == ("DAMAGE", -4, 60)
    assert (newest["note"], newest["referenceId"]) == ("Leaking", None)
    assert newest["userName"] == "Lina Khoury"


def test_nobody_can_write_off_more_than_there_is(clerk):
    answer = clerk.post("/inventory/adjust", damage(quantityDelta=-65))
    assert answer.status_code == 409
    assert answer.json["details"]["available"] == 64
    assert answer.json["message"] == "Cannot write off 65 units. Total on hand is only 64."


@pytest.mark.parametrize(
    "field, value", [("note", " "), ("type", "SALE"), ("quantityDelta", 5), ("productId", "x")]
)
def test_a_mistake_in_a_write_off_is_refused(clerk, field, value):
    answer = clerk.post("/inventory/adjust", damage(**{field: value}))
    assert (answer.status_code, answer.json["details"]["field"]) == (400, field)


def test_the_history_always_ends_at_the_stock_on_the_shelf(manager):
    for item in manager.get("/products").json[:5]:
        history = manager.get(f"/inventory/{item['id']}/movements").json
        assert history[0]["balanceAfter"] == item["currentStock"]
        times = [entry["createdAt"] for entry in history]
        assert times == sorted(times, reverse=True)
        assert times[0].endswith("Z")
