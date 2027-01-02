"""Checks what the user sent before we do anything with it.

Every function takes the data, the name of the field and the message to show when it is wrong.
If the value is fine, it comes back clean.
"""

import math
from datetime import datetime

from errors import invalid, not_found


def text(data, field, message, max_length=120):
    value = data.get(field)
    if not isinstance(value, str) or not value.strip():
        raise invalid(field, message)
    if len(value.strip()) > max_length:
        raise invalid(field, "This text is too long.")
    return value.strip()


def money(data, field, message, highest=99_999_999):
    value = data.get(field)
    if not is_number(value) or value < 0 or value > highest:
        raise invalid(field, message)
    # No more than two decimals. The tiny margin is there because 0.1 + 0.2 is not exactly 0.3.
    cents = value * 100
    if abs(cents - round(cents)) > 0.000001:
        raise invalid(field, message)
    return value


def whole_number(data, field, message, lowest=0, highest=1_000_000):
    value = data.get(field)
    if not is_number(value) or value != int(value) or value < lowest or value > highest:
        raise invalid(field, message)
    return int(value)


def one_of(data, field, choices, message):
    value = data.get(field)
    if value not in choices:
        raise invalid(field, message)
    return value


def day(data, field, message):
    """A real day, written like 2026-03-14."""
    value = data.get(field)
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        raise invalid(field, message)


def id_number(data, field, message):
    """Ids are sent as text, but the database needs a number."""
    value = data.get(field)
    if not is_id(value):
        raise invalid(field, message)
    return int(value)


def id_from_address(value, what):
    """Reads the 7 out of /products/7 or /purchases/PO-7."""
    value = value.removeprefix("PO-")
    if not is_id(value):
        raise not_found(what)
    return int(value)


def is_id(value):
    return isinstance(value, str) and value.isascii() and value.isdigit() and len(value) <= 15


def is_number(value):
    # In Python True counts as the number 1, so it has to be left out.
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    return math.isfinite(value)
