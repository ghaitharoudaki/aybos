"""Every test gets its own fresh copy of the demo store. The real database is never used."""

import psycopg
import pytest
from psycopg.conninfo import make_conninfo

import settings
from app import app
from database import connect
from login import create_token
from setup_database import fill_database

SERVER = make_conninfo(settings.DATABASE_URL, dbname="postgres")
TEMPLATE = "aybos_test_template"
COPY = "aybos_test"


def on_server(command):
    with psycopg.connect(SERVER, autocommit=True) as db:
        db.execute(command)


@pytest.fixture(scope="session")
def template():
    """Filling a database takes a moment, so we do it once and then only copy it."""
    on_server(f"DROP DATABASE IF EXISTS {TEMPLATE} WITH (FORCE)")
    on_server(f"CREATE DATABASE {TEMPLATE}")
    fill_database(make_conninfo(settings.DATABASE_URL, dbname=TEMPLATE))
    yield
    on_server(f"DROP DATABASE {TEMPLATE} WITH (FORCE)")


@pytest.fixture(autouse=True)
def fresh_store(template, monkeypatch):
    on_server(f"DROP DATABASE IF EXISTS {COPY} WITH (FORCE)")
    on_server(f"CREATE DATABASE {COPY} TEMPLATE {TEMPLATE}")
    monkeypatch.setattr(settings, "DATABASE_URL", make_conninfo(settings.DATABASE_URL, dbname=COPY))
    yield
    on_server(f"DROP DATABASE {COPY} WITH (FORCE)")


class Person:
    """Someone who uses the API. Without a token it is a person who did not sign in."""

    def __init__(self, token=None):
        self.headers = {"Authorization": f"Bearer {token}"} if token else {}

    def send(self, method, path, data=None, **headers):
        # A new client for every request, so that tests can send many at the same time.
        return app.test_client().open(
            f"/api/v1{path}", method=method, json=data, headers={**self.headers, **headers}
        )

    def get(self, path):
        return self.send("GET", path)

    def post(self, path, data=None, **headers):
        return self.send("POST", path, data, **headers)

    def put(self, path, data):
        return self.send("PUT", path, data)

    def patch(self, path, data):
        return self.send("PATCH", path, data)

    def delete(self, path):
        return self.send("DELETE", path)


def query(text, values=()):
    """Looks into the database directly, past the API."""
    with connect() as db:
        result = db.execute(text, values)
        return result.fetchall() if result.description else None


def signed_in(username):
    user = query("SELECT user_id FROM users WHERE username = %s", [username])[0]
    return Person(create_token(user["user_id"]))


def product(sku):
    found = signed_in("manager").get(f"/products?code={sku}").json
    return found[0] if found else None


@pytest.fixture
def stranger():
    return Person()


@pytest.fixture
def manager():
    return signed_in("manager")


@pytest.fixture
def cashier():
    return signed_in("cashier")


@pytest.fixture
def clerk():
    return signed_in("inventory")


@pytest.fixture
def officer():
    return signed_in("purchasing")
