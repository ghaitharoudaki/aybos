"""Signing in, and the accounts of the employees."""

import re

from psycopg.errors import UniqueViolation

import checks
from database import connect
from errors import ApiError, duplicate, invalid, not_found
from login import MANAGER, ROLES, create_token, hash_password, password_is_right

ALLOWED_ATTEMPTS = 5
LOCK_MINUTES = 15

# What we send to the website. The password hash is never part of it.
USER = """SELECT user_id::text AS id, username, full_name AS "fullName", role, status FROM users"""

# When a username does not exist we still compare with this hash. Otherwise the faster answer
# would show which usernames are real.
HASH_OF_NOBODY = hash_password("nobody has this password")


def sign_in(username, password):
    with connect() as db:
        user = db.execute(
            """SELECT user_id, username, full_name, role, status, password_hash,
                      locked_until > LOCALTIMESTAMP AS is_locked
               FROM users WHERE username = %s""",
            [username],
        ).fetchone()

        if user and user["is_locked"]:
            raise ApiError(
                403,
                "ACCOUNT_LOCKED",
                f"Too many wrong passwords. Wait {LOCK_MINUTES} minutes, "
                "or ask a manager for a new password.",
            )
        is_right = password_is_right(password, user["password_hash"] if user else HASH_OF_NOBODY)
        if user and not is_right:
            count_wrong_password(db, user["user_id"])
        if user and is_right:
            forget_wrong_passwords(db, user["user_id"])

    # These errors come after the "with", because an error inside it would undo the counting.
    if not user or not is_right:
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid username or password.")
    if user["status"] != "ACTIVE":
        raise ApiError(403, "ACCOUNT_INACTIVE", "This account is inactive. Contact a manager.")

    return {
        "token": create_token(user["user_id"]),
        "user": {
            "id": str(user["user_id"]),
            "username": user["username"],
            "fullName": user["full_name"],
            "role": user["role"],
        },
    }


def count_wrong_password(db, user_id):
    attempts = db.execute(
        """UPDATE users SET failed_login_attempts = failed_login_attempts + 1
           WHERE user_id = %s RETURNING failed_login_attempts""",
        [user_id],
    ).fetchone()["failed_login_attempts"]
    if attempts >= ALLOWED_ATTEMPTS:
        db.execute(
            """UPDATE users
               SET failed_login_attempts = 0,
                   locked_until = LOCALTIMESTAMP + make_interval(mins => %s)
               WHERE user_id = %s""",
            [LOCK_MINUTES, user_id],
        )


def forget_wrong_passwords(db, user_id):
    db.execute(
        "UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE user_id = %s",
        [user_id],
    )


def all_users():
    with connect() as db:
        return db.execute(f"{USER} ORDER BY full_name").fetchall()


def create_user(data):
    full_name = checks.text(data, "fullName", "Enter the full name.", 100)
    username = checks.text(data, "username", "Enter a username.").lower()
    if not re.fullmatch(r"[a-z0-9._-]{3,30}", username):
        raise invalid("username", "Use 3 to 30 letters or digits, without spaces.")
    password = check_password(data)
    role = checks.one_of(data, "role", ROLES, "Choose a role.")

    try:
        with connect() as db:
            user_id = db.execute(
                """INSERT INTO users (username, full_name, role, status, password_hash)
                   VALUES (%s, %s, %s, 'ACTIVE', %s) RETURNING user_id""",
                [username, full_name, role, hash_password(password)],
            ).fetchone()["user_id"]
            return find_user(db, user_id)
    except UniqueViolation:
        raise duplicate("username", "Username already taken. Please choose another.")


def change_user(user_id, changes):
    """Only the fields in "changes" get a new value. The username always stays the same."""
    with connect() as db:
        data = {**find_user(db, user_id), **changes}
        full_name = checks.text(data, "fullName", "Enter the full name.", 100)
        role = checks.one_of(data, "role", ROLES, "Choose a role.")
        status = checks.one_of(data, "status", ["ACTIVE", "INACTIVE"], "Choose a status.")

        if role != MANAGER or status != "ACTIVE":
            keep_one_manager(db, user_id)
        db.execute(
            "UPDATE users SET full_name = %s, role = %s, status = %s WHERE user_id = %s",
            [full_name, role, status, user_id],
        )
        if "password" in changes:
            # A new password also unlocks the account.
            db.execute(
                "UPDATE users SET password_hash = %s, locked_until = NULL WHERE user_id = %s",
                [hash_password(check_password(changes)), user_id],
            )
        return find_user(db, user_id)


def find_user(db, user_id):
    user = db.execute(f"{USER} WHERE user_id = %s", [user_id]).fetchone()
    if not user:
        raise not_found("user")
    return user


def keep_one_manager(db, user_id):
    """Without a manager nobody could manage the accounts any more."""
    # FOR UPDATE makes a second request wait, so two managers cannot remove each other.
    managers = db.execute("""SELECT user_id FROM users WHERE role = 'MANAGER' AND status = 'ACTIVE'
           ORDER BY user_id FOR UPDATE""").fetchall()
    if [manager["user_id"] for manager in managers] == [user_id]:
        raise ApiError(
            409,
            "LAST_MANAGER",
            "This is the only active manager. Make someone else a manager first.",
        )


def check_password(data):
    password = data.get("password")
    if not isinstance(password, str) or not password:
        raise invalid("password", "Enter a password.")
    if len(password.encode()) > 72:
        raise invalid("password", "This password is too long.")
    has_letter = any(character.isalpha() for character in password)
    has_number = any(character.isnumeric() for character in password)
    if len(password) < 8 or not has_letter or not has_number:
        raise invalid("password", "Use at least 8 characters, with a letter and a number.")
    return password
