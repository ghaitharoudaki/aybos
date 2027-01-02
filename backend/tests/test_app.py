from app import app


def test_the_health_check_needs_no_login(stranger):
    assert stranger.get("/health").json == {"status": "UP", "database": "CONNECTED"}


def test_an_unknown_address_gets_a_clear_answer(manager):
    answer = manager.get("/nothing")
    assert (answer.status_code, answer.json["code"]) == (404, "NOT_FOUND")


def test_broken_or_strange_data_is_refused(manager):
    for broken in ['{"name": ', "[1, 2]", '"text"', "null"]:
        answer = app.test_client().post(
            "/api/v1/categories",
            data=broken,
            headers={**manager.headers, "Content-Type": "application/json"},
        )
        assert (answer.status_code, answer.json["code"]) == (400, "VALIDATION")
    assert manager.post("/categories", {"name": "x" * 300_000}).status_code == 413


def test_a_surprise_shows_the_user_no_technical_details(manager, monkeypatch):
    def crash():
        raise RuntimeError("secret detail")

    monkeypatch.setattr("services.users.all_users", crash)
    answer = manager.get("/users")
    assert (answer.status_code, answer.json["code"]) == (500, "INTERNAL_ERROR")
    assert "secret" not in answer.text
