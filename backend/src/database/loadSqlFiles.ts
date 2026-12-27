// Runs database.sql and seed.sql, the same files that can also be run with psql.

import { readFile } from 'node:fs/promises'
import pg from 'pg'

const sqlFolder = new URL('../../database/', import.meta.url)

export async function loadSchemaAndDemoData(databaseUrl: string) {
  const client = new pg.Client({ connectionString: databaseUrl })
  await client.connect()
  try {
    for (const fileName of ['database.sql', 'seed.sql']) {
      await client.query(await readSqlFile(fileName))
    }
  } finally {
    await client.end()
  }
}

async function readSqlFile(fileName: string): Promise<string> {
  const text = await readFile(new URL(fileName, sqlFolder), 'utf8')
  // Lines that start with a backslash are commands for psql, not for the database.
  return text.replace(/^\\.*$/gm, '')
}
