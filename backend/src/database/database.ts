// The connection to PostgreSQL. Every query uses parameters ($1, $2, ...), so text that a user
// typed can never become part of a command.

import pg from 'pg'

export type Database = pg.Pool

/** Something that can run a query: the database itself, or one open transaction. */
export type Queryable = Pick<pg.ClientBase, 'query'>

export function createDatabase(connectionString: string, timeZone: string): Database {
  const database = new pg.Pool({
    connectionString,
    // The tables store the store's local time, so every connection has to use its time zone.
    options: `-c TimeZone=${timeZone}`,
    types: { getTypeParser },
  })
  // A connection that breaks while nobody uses it must not take the server down.
  database.on('error', (error) => console.error('Lost a database connection:', error.message))
  return database
}

/**
 * Runs several steps as one: either all of them are saved, or none. The rows that a step locks stay
 * locked until the end, so two tills can never sell the same last unit.
 */
export async function withTransaction<Result>(
  database: Database,
  steps: (transaction: Queryable) => Promise<Result>,
): Promise<Result> {
  const connection = await database.connect()
  // Without a listener, a connection that breaks in the middle would stop the whole server.
  let brokenBy: Error | undefined
  const noteBreak = (error: Error) => (brokenBy = error)
  connection.on('error', noteBreak)
  try {
    await connection.query('BEGIN')
    const result = await steps(connection)
    await connection.query('COMMIT')
    return result
  } catch (error) {
    // A broken connection cannot roll back. PostgreSQL has already done it.
    if (!brokenBy) await connection.query('ROLLBACK')
    throw error
  } finally {
    connection.off('error', noteBreak)
    // Given an error, the pool throws the connection away instead of using it again.
    connection.release(brokenBy)
  }
}

const { builtins } = pg.types

/** PostgreSQL sends these types as text. The API works with plain numbers and YYYY-MM-DD dates. */
const getTypeParser: typeof pg.types.getTypeParser = ((typeId: number, format?: never) => {
  if (typeId === builtins.INT8 || typeId === builtins.NUMERIC) return Number
  if (typeId === builtins.DATE) return String
  return pg.types.getTypeParser(typeId, format)
}) as typeof pg.types.getTypeParser

/** Which rule of the database an error broke, for example the unique barcode. */
export function violatedConstraint(error: unknown): string | undefined {
  return error instanceof pg.DatabaseError ? error.constraint : undefined
}
