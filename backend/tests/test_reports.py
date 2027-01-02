from conftest import query


def test_low_stock_shows_the_most_urgent_first(officer):
    alerts = officer.get("/alerts/low-stock").json
    assert [(alert["sku"], alert["level"]) for alert in alerts] == [
        ("DAI-004", "OUT_OF_STOCK"),
        ("PAN-006", "OUT_OF_STOCK"),
        ("BAK-002", "CRITICAL"),
        ("FRU-003", "CRITICAL"),
        ("DRI-004", "LOW"),
        ("DAI-002", "LOW"),
    ]
    bananas = alerts[3]
    assert (bananas["currentStock"], bananas["reorderLevel"]) == (7, 20)
    assert bananas["soldPerDay"] == 3.2


def test_the_daily_report_adds_up(manager):
    today = query("SELECT CURRENT_DATE::text AS day")[0]["day"]
    report = manager.get(f"/reports/daily?date={today}").json
    assert (report["date"], report["count"]) == (today, 5)
    assert (report["revenue"], report["tax"]) == (5618.25, 288.25)
    assert round(report["cashTotal"] + report["cardTotal"], 2) == report["revenue"]
    assert report["averageBasket"] == 1123.65
    assert len(report["topProducts"]) == 5
    best = report["topProducts"][0]
    assert (best["name"], best["qty"], best["revenue"]) == ("Olive oil 1 L", 2, 1720)


def test_a_day_without_sales_is_a_report_of_zeros(manager):
    report = manager.get("/reports/daily?date=2001-01-01").json
    assert report["topProducts"] == []
    assert report["revenue"] == report["count"] == report["averageBasket"] == 0


def test_a_day_that_does_not_exist_is_refused(manager):
    assert manager.get("/reports/daily?date=2026-02-31").status_code == 400
    assert manager.get("/reports/daily").status_code == 400
