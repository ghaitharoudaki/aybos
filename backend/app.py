"""The AYBOS API. Start it with: python app.py"""

from datetime import date, datetime, timezone

from flask import Flask, request
from flask.json.provider import DefaultJSONProvider
from werkzeug.exceptions import HTTPException

import settings
from database import connect
from errors import ApiError
from routes import inventory, products, purchases, reports, sales, suppliers, users


class JsonWithDates(DefaultJSONProvider):
    """Writes times like 2026-03-14T09:30:00.000Z and days like 2026-03-14."""

    @staticmethod
    def default(value):
        if isinstance(value, datetime):
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
            return value.isoformat(timespec="milliseconds") + "Z"
        if isinstance(value, date):
            return value.isoformat()
        return DefaultJSONProvider.default(value)


app = Flask(__name__)
app.json = JsonWithDates(app)
app.config["MAX_CONTENT_LENGTH"] = 200_000

for module in [users, products, sales, inventory, suppliers, purchases, reports]:
    app.register_blueprint(module.routes, url_prefix="/api/v1")


@app.get("/api/v1/health")
def health():
    with connect() as db:
        db.execute("SELECT 1")
    return {"status": "UP", "database": "CONNECTED"}


@app.before_request
def refuse_anything_but_an_object():
    """All our routes expect {...}. A list or a number would only confuse them."""
    if request.is_json and request.content_length and not isinstance(request.get_json(), dict):
        raise ApiError(400, "VALIDATION", "The request could not be read.")


@app.errorhandler(ApiError)
def answer_expected_error(error):
    answer = {"code": error.code, "message": error.message}
    if error.details:
        answer["details"] = error.details
    return answer, error.status


@app.errorhandler(HTTPException)
def answer_bad_request(error):
    """Flask itself found the mistake: a wrong address, broken JSON, or far too much data."""
    if error.code == 404:
        return {"code": "NOT_FOUND", "message": "This address does not exist."}, 404
    return {"code": "VALIDATION", "message": "The request could not be read."}, error.code


@app.errorhandler(Exception)
def answer_surprise(error):
    """Something we did not expect. The details go to this window, never to the user."""
    app.logger.exception(error)
    message = "Something went wrong on the server. Nothing was saved. Try again in a moment."
    return {"code": "INTERNAL_ERROR", "message": message}, 500


if __name__ == "__main__":
    app.run(port=settings.PORT)
