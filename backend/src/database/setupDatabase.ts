// `npm run db:setup`: creates the database from DATABASE_URL and fills it with the demo store.
// A database that already exists is never touched.

import pg from 'pg'
import { readSettings } from '../config/settings.js'
import { loadSchemaAndDemoData } from './loadSqlFiles.js'

const databaseUrl = new URL(readSettings().DATABASE_URL)
const databaseName = decodeURIComponent(databaseUrl.pathname.slice(1))

// A new database is created from the "postgres" database, which every server has.
const serverUrl = new URL(databaseUrl)
serverUrl.pathname = '/postgres'
const server = new pg.Client({ connectionString: serverUrl.toString() })

try {
  await server.connect()
  const existing = await server.query('SELECT 1 FROM pg_database WHERE datname = $1', [
    databaseName,
  ])
  if (existing.rowCount) {
    console.log(`The database "${databaseName}" already exists, so nothing was changed.`)
  } else {
    await server.query(`CREATE DATABASE ${pg.escapeIdentifier(databaseName)}`)
    await loadSchemaAndDemoData(databaseUrl.toString())
    console.log(`The database "${databaseName}" is ready, with the demo store in it.`)
  }
} catch (error) {
  console.error('The database could not be set up:', error instanceof Error ? error.message : error)
  console.error('Is PostgreSQL running, and is the password in .env right?')
  process.exitCode = 1
} finally {
  await server.end()
}
