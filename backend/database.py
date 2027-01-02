"""The connection to PostgreSQL."""

import psycopg
from psycopg.rows import dict_row
from psycopg.types.numeric import FloatLoader

import settings

# PostgreSQL sends prices as Decimal. Normal numbers are easier to work with and to send as JSON.
psycopg.adapters.register_loader("numeric", FloatLoader)


def connect():
    """Opens a connection. Always use it like this:

        with connect() as db:
            db.execute("UPDATE ...", [value])

    Everything inside the "with" is one transaction. If an error happens, nothing is saved.
    Values always go in with %s, never by putting them into the text. That stops SQL injection.
    """
    return psycopg.connect(
        settings.DATABASE_URL,
        row_factory=dict_row,
        # The tables store the local time of the store.
        options=f"-c TimeZone={settings.STORE_TIME_ZONE}",
    )
