"""Errors that we expect. The message is shown to the user exactly as it is written here."""


class ApiError(Exception):
    def __init__(self, status, code, message, details=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.details = details


def not_found(what):
    return ApiError(404, "NOT_FOUND", f"This {what} no longer exists.")


def invalid(field, message):
    return ApiError(400, "VALIDATION", message, {"field": field})


def duplicate(field, message, existing_name=None):
    details = {"field": field}
    if existing_name:
        details["existingName"] = existing_name
    return ApiError(409, "DUPLICATE", message, details)


def forbidden(message="Your role does not allow this. Ask a manager."):
    return ApiError(403, "FORBIDDEN", message)
