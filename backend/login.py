"""Passwords, login tokens, and the check of who may do what."""

from datetime import datetime, timedelta, timezone
from functools import wraps

import bcrypt
import jwt
from flask import g, request

import settings
from database import connect
from errors import ApiError, forbidden

MANAGER = "MANAGER"
CASHIER = "CASHIER"
INVENTORY = "INVENTORY"
PURCHASING = "PURCHASING"
ROLES = [MANAGER, CASHIER, INVENTORY, PURCHASING]


def hash_password(password):
    """We only save the hash. Nobody can get the password back from it."""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(12)).decode()


def password_is_right(password, password_hash):
    # bcrypt only uses the first 72 bytes.
    return bcrypt.checkpw(password.encode()[:72], password_hash.encode())


def create_token(user_id):
    expires = datetime.now(timezone.utc) + timedelta(hours=8)
    return jwt.encode({"userId": user_id, "exp": expires}, settings.JWT_SECRET, "HS256")


def find_user_by_token():
    """Returns the signed-in user, or None if the token is missing, wrong or too old."""
    token = request.headers.get("Authorization", "").removeprefix("Bearer ")
    try:
        user_id = jwt.decode(token, settings.JWT_SECRET, ["HS256"])["userId"]
    except (jwt.InvalidTokenError, KeyError):
        return None
    with connect() as db:
        return db.execute(
            """SELECT user_id, full_name, role FROM users
               WHERE user_id = %s AND status = 'ACTIVE'""",
            [user_id],
        ).fetchone()


def only_for(*roles):
    """Put this above a route: @only_for(MANAGER, CASHIER). Everyone else gets an error.

    Inside the route, g.user is the person who is signed in.
    """

    def decorator(route):
        @wraps(route)
        def checked_route(*args, **kwargs):
            g.user = find_user_by_token()
            if g.user is None:
                raise ApiError(401, "UNAUTHENTICATED", "Your session has ended. Sign in again.")
            if g.user["role"] not in roles:
                raise forbidden()
            return route(*args, **kwargs)

        return checked_route

    return decorator
