"""Creates the database and fills it with a demo store. Run it once: python setup_database.py

A database that already exists is never touched.
"""

import sys
from pathlib import Path

import psycopg
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo

import settings

SQL_FOLDER = Path(__file__).parent / "database"


def create_database(name):
    # A new database has to be created from another one. Every server has one called "postgres".
    server = make_conninfo(settings.DATABASE_URL, dbname="postgres")
    with psycopg.connect(server, autocommit=True) as db:
        db.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))


def fill_database(address):
    """Runs database.sql for the tables and seed.sql for the demo store."""
    time_zone = f"-c TimeZone={settings.STORE_TIME_ZONE}"
    with psycopg.connect(address, autocommit=True, options=time_zone) as db:
        for file_name in ["database.sql", "seed.sql"]:
            lines = (SQL_FOLDER / file_name).read_text(encoding="utf-8").splitlines()
            # Lines that start with \ are meant for the program psql, not for the database.
            db.execute("\n".join(line for line in lines if not line.startswith("\\")))


if __name__ == "__main__":
    database_name = conninfo_to_dict(settings.DATABASE_URL)["dbname"]
    try:
        create_database(database_name)
    except psycopg.errors.DuplicateDatabase:
        sys.exit(f'The database "{database_name}" already exists, so nothing was changed.')
    except psycopg.OperationalError as error:
        sys.exit(f"{error}\nIs PostgreSQL running, and is the password in .env right?")
    fill_database(settings.DATABASE_URL)
    print(f'The database "{database_name}" is ready, with the demo store in it.')
