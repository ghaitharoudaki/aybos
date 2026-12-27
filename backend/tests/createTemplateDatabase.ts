// Runs once before all tests: builds one database with the schema and the demo data. Every test
// then works on its own copy, which PostgreSQL creates in a fraction of a second.

import { loadSchemaAndDemoData } from '../src/database/loadSqlFiles.js'
import { onServer, TEMPLATE, urlOf } from './testDatabase.js'

export default async function createTemplateDatabase() {
  await onServer(`DROP DATABASE IF EXISTS ${TEMPLATE} WITH (FORCE)`)
  await onServer(`CREATE DATABASE ${TEMPLATE}`)
  await loadSchemaAndDemoData(urlOf(TEMPLATE))

  return () => onServer(`DROP DATABASE IF EXISTS ${TEMPLATE} WITH (FORCE)`)
}
