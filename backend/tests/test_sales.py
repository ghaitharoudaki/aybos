from concurrent.futures import ThreadPoolExecutor

import pytest
from conftest import product, query, signed_in


def line(sku, quantity=1):
    return {"productId": product(sku)["id"], "qty": quantity}


def checkout(items, key=None, **changes):
    sale = {"items": items, "tenderType": "CASH", "tenderAmount": 1000, **changes}
    headers = {"Idempotency-Key": key} if key else {}
    return signed_in("cashier").post("/sales/checkout", sale, **headers)


def at_the_same_time(jobs):
    with ThreadPoolExecutor(len(jobs)) as pool:
        return list(pool.map(lambda job: job(), jobs))


def test_a_sale_uses_our_prices_and_takes_the_stock_out(manager):
    # Soap 150 with 10% tax, bread 40 without tax, two milk for 120 with 5% tax.
    answer = checkout([line("HOU-001"), line("BAK-001"), line("DAI-001", 2)])
    assert answer.status_code == 201
    receipt = answer.json
    assert (receipt["subtotal"], receipt["tax"], receipt["total"]) == (430, 27, 457)
    assert (receipt["tenderAmount"], receipt["changeDue"]) == (1000, 543)
    assert receipt["cashierName"] == "Omar Nasser"
    assert [item["name"] for item in receipt["items"]] == [
        "Dish soap 750 ml",
        "Flat bread, 7 loaves",
        "Whole milk 1 L",
    ]
    assert receipt["items"][2]["lineTotal"] == 240
    assert receipt["items"][2]["taxAmount"] == 12

    milk = product("DAI-001")
    assert milk["currentStock"] == 62
    newest = manager.get(f"/inventory/{milk['id']}/movements").json[0]
    assert (newest["type"], newest["quantityDelta"]) == ("SALE", -2)
    assert (newest["referenceId"], newest["note"]) == (receipt["receiptId"], None)


def test_a_price_from_the_website_is_ignored():
    assert checkout([{**line("DAI-001"), "unitPrice": 1, "price": 1}]).json["total"] == 126


def test_if_one_product_runs_out_nothing_is_sold():
    answer = checkout([line("DAI-001"), line("BAK-002", 5)])
    assert answer.status_code == 409
    assert answer.json["code"] == "INSUFFICIENT_STOCK"
    assert answer.json["details"] == {"productId": product("BAK-002")["id"], "available": 4}
    assert product("DAI-001")["currentStock"] == 64
    assert query("SELECT COUNT(*) AS count FROM sales_receipts")[0]["count"] == 167


def test_an_archived_product_cannot_be_sold(manager):
    bread = line("BAK-001")
    manager.put(f"/products/{bread['productId']}", {"status": "ARCHIVED"})
    assert checkout([bread]).json["code"] == "PRODUCT_ARCHIVED"


def test_too_little_cash_is_refused_and_a_card_needs_no_amount():
    milk = [line("DAI-001")]
    assert checkout(milk, tenderAmount=125.99).json["code"] == "INSUFFICIENT_TENDER"
    card = checkout(milk, tenderType="CARD", tenderAmount=0).json
    assert (card["tenderAmount"], card["changeDue"]) == (126, 0)


def test_half_a_cent_of_tax_is_rounded_up():
    query("UPDATE products SET selling_price = 0.10, cost_price = 0 WHERE sku = 'DAI-001'")
    assert checkout([line("DAI-001")]).json["tax"] == 0.01  # 5% of 10 cents is half a cent


def test_the_same_sale_sent_again_is_sold_once():
    milk = [line("DAI-001")]
    first = checkout(milk, key="sale-1")
    second = checkout(milk, key="sale-1")
    assert second.json == first.json
    assert product("DAI-001")["currentStock"] == 63


def test_sales_with_an_empty_key_are_different_sales():
    empty_key = {"Idempotency-Key": ""}
    sale = {"items": [line("DAI-001")], "tenderType": "CARD", "tenderAmount": 0}
    receipts = [
        signed_in("cashier").post("/sales/checkout", sale, **empty_key).json["receiptId"]
        for _ in range(2)
    ]
    assert receipts[0] != receipts[1]
    assert product("DAI-001")["currentStock"] == 62


def test_the_same_sale_sent_four_times_at_once_is_sold_once():
    milk = [line("DAI-001")]
    answers = at_the_same_time([lambda: checkout(milk, key="sale-2")] * 4)
    assert len({answer.json["receiptId"] for answer in answers}) == 1
    assert product("DAI-001")["currentStock"] == 63


def test_twelve_customers_want_the_last_four_units():
    rings = [line("BAK-002")]
    answers = at_the_same_time([lambda: checkout(rings)] * 12)
    assert sorted(answer.status_code for answer in answers) == [201] * 4 + [409] * 8
    assert product("BAK-002")["currentStock"] == 0


def test_the_same_products_in_another_order_never_block_each_other():
    milk, water = line("DAI-001"), line("DRI-001")
    jobs = [lambda: checkout([milk, water]), lambda: checkout([water, milk])] * 10
    assert {answer.status_code for answer in at_the_same_time(jobs)} == {201}


@pytest.mark.parametrize(
    "items",
    [
        [],
        None,
        "milk",
        [{"productId": "1", "qty": 0}],
        [{"productId": "1", "qty": -5}],
        [{"productId": "1", "qty": 1.5}],
        [{"productId": 1, "qty": 1}],
        ["milk"],
    ],
)
def test_a_wrong_basket_is_refused(items):
    assert checkout(items).status_code == 400
