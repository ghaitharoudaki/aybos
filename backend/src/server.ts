import { createApp } from './app.js'
import { readSettings } from './config/settings.js'
import { createDatabase } from './database/database.js'

const settings = readSettings()
const database = createDatabase(settings.DATABASE_URL, settings.STORE_TIME_ZONE)
// A connection that breaks while nobody uses it must not take the server down.
database.on('error', (error) => console.error('Lost a database connection:', error.message))

const app = createApp({ database, jwtSecret: settings.JWT_SECRET })
const server = app.listen(settings.PORT, () => {
  console.log(`AYBOS API is running on http://localhost:${settings.PORT}/api/v1`)
})

// Ctrl+C lets running requests finish first.
process.on('SIGINT', () => {
  server.close(() => void database.end())
})
