import { NextRequest, NextResponse } from 'next/server'
import { getDb, resetLevel, getAccounts, getLogs, addLog, markComplete } from '@/lib/db'
import path from 'path'
import fs from 'fs'

const LEVEL = 'durability'
const INIT = [{ owner: 'Vault', balance: 50000 }]

// In-memory "non-durable" store (simulates volatile RAM)
let memoryStore: { balance: number; committed: boolean } | null = null

export async function GET() {
  try {
    if (getAccounts(LEVEL).length === 0) resetLevel(LEVEL, INIT)
    const dbPath = path.join(process.cwd(), 'data', 'bytebank.db')
    const walPath = dbPath + '-wal'
    const walExists = fs.existsSync(walPath)
    const dbSize = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0

    return NextResponse.json({
      accounts: getAccounts(LEVEL),
      logs: getLogs(LEVEL),
      memory: memoryStore,
      wal: { enabled: true, exists: walExists },
      dbSize,
    })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const { action, storageType, amount } = await req.json()
    const db = getDb()

    if (action === 'reset') {
      resetLevel(LEVEL, INIT)
      memoryStore = null
      return NextResponse.json({ accounts: getAccounts(LEVEL), logs: [], memory: null })
    }

    if (action === 'deposit') {
      const depositAmount = amount || 25000

      if (storageType === 'memory') {
        // Volatile: store in RAM only
        memoryStore = { balance: 50000 + depositAmount, committed: true }
        addLog(LEVEL, 'DEPOSIT', 'warning', `💾 Dépôt de $${depositAmount} sauvegardé EN MÉMOIRE VIVE seulement (volatile !)`)
        addLog(LEVEL, 'SQL', 'sql', `-- RAM: balance = ${50000 + depositAmount} (non persisté sur disque)`)
        addLog(LEVEL, 'WARNING', 'warning', '⚠️ Ces données ne survivront PAS à un redémarrage du serveur !')
        return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), memory: memoryStore, committed: true })
      } else {
        // Durable: write to SQLite with WAL
        addLog(LEVEL, 'SQL', 'sql', 'BEGIN;')
        addLog(LEVEL, 'SQL', 'sql', `UPDATE accounts SET balance = balance + ${depositAmount} WHERE owner = 'Vault';`)
        db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ? AND level = ?').run(depositAmount, `${LEVEL}_vault`, LEVEL)
        addLog(LEVEL, 'WAL', 'success', '📝 Écrit dans le Write-Ahead Log (WAL) sur disque...')
        addLog(LEVEL, 'SQL', 'sql', 'COMMIT; -- fsync() — données sur disque physique')
        addLog(LEVEL, 'DURABLE', 'success', `✅ $${depositAmount} DURABLY committed. WAL flushed to disk. Survit aux crashes.`)
        return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), memory: null, committed: true })
      }
    }

    if (action === 'crash') {
      addLog(LEVEL, 'CRASH', 'error', '💥 CRASH SIMULÉ — Coupure de courant !')
      addLog(LEVEL, 'CRASH', 'error', '⚡ Processus tué. RAM effacée. Redémarrage en cours...')

      if (storageType === 'memory') {
        memoryStore = null // RAM is wiped on crash
        addLog(LEVEL, 'LOST', 'error', '💀 DONNÉES PERDUES — La mémoire vive a été effacée par le crash !')
        addLog(LEVEL, 'LOST', 'error', '❌ Le dépôt n\'a pas survécu. Solde revenu à $50,000.')
        return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), memory: null, lost: true })
      } else {
        addLog(LEVEL, 'RECOVER', 'success', '🔄 Redémarrage... SQLite détecte le WAL et rejoue les transactions...')
        addLog(LEVEL, 'WAL', 'success', '📀 WAL replay: transaction commise retrouvée sur disque')
        addLog(LEVEL, 'RECOVER', 'success', '✅ RÉCUPÉRATION COMPLÈTE ! Les données sont intactes grâce au WAL.')
        return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), memory: null, recovered: true })
      }
    }

    if (action === 'complete') {
      markComplete(LEVEL, 3)
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
