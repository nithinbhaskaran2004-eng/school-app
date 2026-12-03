import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { SCHEMA } from './schema'

const here = path.dirname(fileURLToPath(import.meta.url))

/** Location of the SQLite file; overridable for tests/deploys. */
export const DATABASE_FILE =
  process.env.DATABASE_FILE ?? path.resolve(here, '../../data/schoolconnect.db')

fs.mkdirSync(path.dirname(DATABASE_FILE), { recursive: true })

export const db = new Database(DATABASE_FILE)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')
db.exec(SCHEMA)

/** Runs `fn` inside a transaction. Used by the seed script and bulk writes. */
export function transaction<T>(fn: () => T): T {
  return db.transaction(fn)()
}

export function newId(): string {
  return crypto.randomUUID()
}
