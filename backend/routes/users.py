from flask import Blueprint, request

import checks
from login import MANAGER, only_for
from services import users

routes = Blueprint("users", __name__)


@routes.post("/auth/login")
def login():
    data = request.get_json()
    username = checks.text(data, "username", "Enter your username.").lower()
    password = data.get("password")
    if not isinstance(password, str):
        password = ""
    return users.sign_in(username, password)


@routes.get("/users")
@only_for(MANAGER)
def list_users():
    return users.all_users()


@routes.post("/users")
@only_for(MANAGER)
def create_user():
    return users.create_user(request.get_json()), 201


@routes.patch("/users/<user_id>")
@only_for(MANAGER)
def change_user(user_id):
    return users.change_user(checks.id_from_address(user_id, "user"), request.get_json())
