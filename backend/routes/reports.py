from flask import Blueprint, request

import checks
from login import INVENTORY, MANAGER, PURCHASING, only_for
from services import reports

routes = Blueprint("reports", __name__)


@routes.get("/alerts/low-stock")
@only_for(MANAGER, INVENTORY, PURCHASING)
def low_stock():
    return reports.low_stock()


@routes.get("/reports/daily")
@only_for(MANAGER)
def daily_report():
    day = checks.day(request.args, "date", "Choose a day, for example 2026-03-14.")
    return reports.daily_report(day)
