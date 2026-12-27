// The database of the fake server: plain objects in memory, new for every test.

import { createSeed } from './seed'

export let db = createSeed()

export function resetDb() {
  db = createSeed()
}

/** Creates readable ids such as PO-5001, like the real server. */
export function newId(prefix) {
  const id = `${prefix}-${db.nextNumber}`
  db.nextNumber += 1
  return id
}
