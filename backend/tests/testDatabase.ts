// Tests run against a real PostgreSQL, because the rules about stock and money live partly in the
// database. Set TEST_DATABASE_URL if yours is not at the usual address.

import pg from 'pg'

export const TEMPLATE = 'aybos_test_template'

const serverUrl = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres@localhost:5432/postgres'

export function urlOf(databaseName: string): string {
  const url = new URL(serverUrl)
  url.pathname = `/${databaseName}`
  return url.toString()
}

/** Runs one command on the server itself, for example to create a database. */
export async function onServer(command: string) {
  const client = new pg.Client({ connectionString: serverUrl })
  await client.connect()
  try {
    await client.query(command)
  } finally {
    await client.end()
  }
}
