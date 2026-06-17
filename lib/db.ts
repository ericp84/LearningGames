import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

let _db: Database.Database | null = null

export function getDb(): Database.Database {
  if (_db) return _db

  const dataDir = path.join(process.cwd(), 'data')
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })

  _db = new Database(path.join(dataDir, 'bytebank.db'))
  _db.pragma('journal_mode = WAL')
  _db.pragma('foreign_keys = ON')

  _db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      owner TEXT NOT NULL,
      balance INTEGER NOT NULL,
      level TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tx_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL,
      type TEXT NOT NULL,
      account TEXT,
      amount INTEGER,
      status TEXT NOT NULL,
      msg TEXT,
      ts INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE TABLE IF NOT EXISTS progress (
      level TEXT PRIMARY KEY,
      completed INTEGER DEFAULT 0,
      score INTEGER DEFAULT 0
    );
  `)

  for (const l of ['atomicity', 'consistency', 'isolation', 'durability']) {
    _db.prepare('INSERT OR IGNORE INTO progress (level) VALUES (?)').run(l)
  }

  return _db
}

export type Account = { id: string; owner: string; balance: number; level: string }
export type LogEntry = {
  id: number; level: string; type: string; account: string | null
  amount: number | null; status: string; msg: string; ts: number
}

export function resetLevel(level: string, accounts: { owner: string; balance: number }[]) {
  const db = getDb()
  db.prepare('DELETE FROM accounts WHERE level = ?').run(level)
  db.prepare('DELETE FROM tx_log WHERE level = ?').run(level)
  const ins = db.prepare('INSERT INTO accounts (id, owner, balance, level) VALUES (?, ?, ?, ?)')
  for (const a of accounts) ins.run(`${level}_${a.owner.toLowerCase()}`, a.owner, a.balance, level)
}

export function getAccounts(level: string): Account[] {
  return getDb().prepare('SELECT * FROM accounts WHERE level = ? ORDER BY owner').all(level) as Account[]
}

export function getLogs(level: string, limit = 25): LogEntry[] {
  return getDb().prepare('SELECT * FROM tx_log WHERE level = ? ORDER BY id DESC LIMIT ?').all(level, limit) as LogEntry[]
}

export function addLog(level: string, type: string, status: string, msg: string, account?: string, amount?: number) {
  getDb().prepare('INSERT INTO tx_log (level, type, account, amount, status, msg) VALUES (?, ?, ?, ?, ?, ?)')
    .run(level, type, account ?? null, amount ?? null, status, msg)
}

export function markComplete(level: string, score: number) {
  getDb().prepare('UPDATE progress SET completed = 1, score = ? WHERE level = ?').run(score, level)
}

export function getAllProgress() {
  const rows = getDb().prepare('SELECT level, completed FROM progress').all() as { level: string; completed: number }[]
  return Object.fromEntries(rows.map(r => [r.level, r.completed === 1]))
}
