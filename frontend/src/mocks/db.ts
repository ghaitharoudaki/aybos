// The mock database. It lives in the browser tab, survives a page reload and disappears when the
// tab is closed.

import { createSeed, type Database } from './seed'

const STORAGE_KEY = 'aybos.demo-data'

export let db: Database = readSaved() ?? createSeed()

export function saveDb() {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

export function resetDb() {
  sessionStorage.removeItem(STORAGE_KEY)
  db = createSeed()
}

/** Creates readable ids such as PO-5001, because people read them out and print them. */
export function newId(prefix: string): string {
  const id = `${prefix}-${db.nextNumber}`
  db.nextNumber += 1
  return id
}

function readSaved(): Database | null {
  const saved = sessionStorage.getItem(STORAGE_KEY)
  return saved ? (JSON.parse(saved) as Database) : null
}
