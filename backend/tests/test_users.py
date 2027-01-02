import pytest
from conftest import Person, query, signed_in

TALA = {"fullName": "Tala Rahme", "username": "Tala", "password": "welcome2026", "role": "CASHIER"}


def log_in(username, password):
    return Person().post("/auth/login", {"username": username, "password": password})


def test_a_correct_login_gives_a_token_that_works():
    answer = log_in(" Manager ", "demo1234")
    assert answer.status_code == 200
    assert answer.json["user"]["fullName"] == "Rana Haddad"
    assert answer.json["user"]["role"] == "MANAGER"
    assert Person(answer.json["token"]).get("/users").status_code == 200


def test_a_wrong_password_and_an_unknown_user_get_the_same_answer():
    wrong_password = log_in("manager", "nope")
    unknown_user = log_in("nobody", "nope")
    assert wrong_password.status_code == 401
    assert wrong_password.json["code"] == "INVALID_CREDENTIALS"
    assert unknown_user.json == wrong_password.json


def test_a_former_employee_cannot_sign_in():
    answer = log_in("former", "demo1234")
    assert (answer.status_code, answer.json["code"]) == (403, "ACCOUNT_INACTIVE")


def test_five_wrong_passwords_lock_the_account_for_a_while():
    for _ in range(4):
        log_in("cashier", "wrong")
    assert log_in("cashier", "demo1234").status_code == 200  # this starts the count again

    for _ in range(5):
        log_in("cashier", "wrong")
    assert log_in("cashier", "demo1234").json["code"] == "ACCOUNT_LOCKED"

    query("UPDATE users SET locked_until = LOCALTIMESTAMP - INTERVAL '1 minute'")
    assert log_in("cashier", "demo1234").status_code == 200


def test_without_a_valid_token_nothing_is_shown(stranger, manager):
    assert stranger.get("/products").status_code == 401
    assert Person("nonsense").get("/products").json["code"] == "UNAUTHENTICATED"

    query("UPDATE users SET status = 'INACTIVE' WHERE username = 'manager'")
    assert manager.get("/products").status_code == 401


@pytest.mark.parametrize(
    "username, path",
    [
        ("cashier", "/users"),
        ("cashier", "/purchases"),
        ("cashier", "/reports/daily?date=2026-01-01"),
        ("inventory", "/suppliers"),
        ("inventory", "/reports/daily?date=2026-01-01"),
        ("purchasing", "/users"),
        ("purchasing", "/inventory/1/movements"),
    ],
)
def test_each_role_only_gets_what_it_needs(username, path):
    answer = signed_in(username).get(path)
    assert (answer.status_code, answer.json["code"]) == (403, "FORBIDDEN")


def test_a_manager_adds_a_user_who_can_then_sign_in(manager):
    answer = manager.post("/users", TALA)
    assert answer.status_code == 201
    assert answer.json["username"] == "tala"
    assert "password" not in answer.text
    assert log_in("tala", "welcome2026").status_code == 200

    saved = query("SELECT password_hash FROM users WHERE username = 'tala'")[0]
    assert saved["password_hash"].startswith("$2b$12$")


def test_a_taken_username_and_a_weak_password_are_refused(manager):
    taken = manager.post("/users", {**TALA, "username": "cashier"})
    assert (taken.status_code, taken.json["details"]) == (409, {"field": "username"})
    for password in ["short1", "onlyletters", "12345678", "", None, "a1" * 40]:
        weak = manager.post("/users", {**TALA, "password": password})
        assert (weak.status_code, weak.json["details"]["field"]) == (400, "password")


def test_a_new_password_replaces_the_old_one_and_unlocks_the_account(manager):
    for _ in range(5):
        log_in("cashier", "wrong")
    omar = query("SELECT user_id FROM users WHERE username = 'cashier'")[0]["user_id"]
    assert manager.patch(f"/users/{omar}", {"password": "fresh2027"}).status_code == 200
    assert log_in("cashier", "demo1234").status_code == 401
    assert log_in("cashier", "fresh2027").status_code == 200


def test_the_last_manager_cannot_be_removed(manager):
    rana = query("SELECT user_id FROM users WHERE username = 'manager'")[0]["user_id"]
    for change in [{"role": "CASHIER"}, {"status": "INACTIVE"}]:
        answer = manager.patch(f"/users/{rana}", change)
        assert (answer.status_code, answer.json["code"]) == (409, "LAST_MANAGER")
    assert manager.patch(f"/users/{rana}", {"fullName": "Rana H."}).json["fullName"] == "Rana H."
