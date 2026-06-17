import { NextRequest, NextResponse } from 'next/server'
import { getDb, resetLevel, getAccounts, getLogs, addLog, markComplete } from '@/lib/db'

const LEVEL = 'atomicity'
const INIT = [{ owner: 'Alice', balance: 1000 }, { owner: 'Bob', balance: 500 }]

export async function GET() {
  try {
    const accounts = getAccounts(LEVEL)
    if (accounts.length === 0) resetLevel(LEVEL, INIT)
    return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL) })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const { action } = await req.json()
    const db = getDb()

    if (action === 'reset') {
      resetLevel(LEVEL, INIT)
      return NextResponse.json({ accounts: getAccounts(LEVEL), logs: [] })
    }

    if (action === 'broken') {
      // Non-atomic: step 1 succeeds, step 2 never happens (crash)
      const alice = db.prepare('SELECT balance FROM accounts WHERE id = ?').get(`${LEVEL}_alice`) as { balance: number } | undefined
      if (!alice) return NextResponse.json({ error: 'Reset first' }, { status: 400 })

      addLog(LEVEL, 'SQL', 'sql', '-- Mode NON-ATOMIQUE (pas de transaction)')
      addLog(LEVEL, 'SQL', 'sql', 'UPDATE accounts SET balance = balance - 300 WHERE owner = \'Alice\';')
      db.prepare('UPDATE accounts SET balance = balance - 300 WHERE id = ?').run(`${LEVEL}_alice`)
      addLog(LEVEL, 'DEBIT', 'success', '✓ Alice débitée : $1000 → $700', 'alice', 300)
      addLog(LEVEL, 'SQL', 'sql', '-- CRASH DU SERVEUR AVANT LE CRÉDIT !')
      addLog(LEVEL, 'CRASH', 'error', '💥 CRASH ! Processus tué. La ligne suivante n\'a JAMAIS été exécutée :')
      addLog(LEVEL, 'SQL', 'error', 'UPDATE accounts SET balance = balance + 300 WHERE owner = \'Bob\'; -- JAMAIS EXÉCUTÉ')
      addLog(LEVEL, 'LOST', 'error', '❌ $300 DISPARUS ! Alice: -300, Bob: +0. Argent perdu dans le vide.')

      return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), crashed: true })
    }

    if (action === 'atomic-success') {
      const alice = db.prepare('SELECT balance FROM accounts WHERE id = ?').get(`${LEVEL}_alice`) as { balance: number } | undefined
      if (!alice) return NextResponse.json({ error: 'Reset first' }, { status: 400 })

      addLog(LEVEL, 'SQL', 'sql', 'BEGIN; -- Démarre la transaction atomique')

      const transfer = db.transaction(() => {
        addLog(LEVEL, 'SQL', 'sql', 'UPDATE accounts SET balance = balance - 300 WHERE owner = \'Alice\';')
        db.prepare('UPDATE accounts SET balance = balance - 300 WHERE id = ?').run(`${LEVEL}_alice`)
        addLog(LEVEL, 'DEBIT', 'success', '✓ Alice débitée (dans la transaction, pas encore visible)', 'alice', 300)
        addLog(LEVEL, 'SQL', 'sql', 'UPDATE accounts SET balance = balance + 300 WHERE owner = \'Bob\';')
        db.prepare('UPDATE accounts SET balance = balance + 300 WHERE id = ?').run(`${LEVEL}_bob`)
        addLog(LEVEL, 'CREDIT', 'success', '✓ Bob crédité (dans la transaction, pas encore visible)', 'bob', 300)
        addLog(LEVEL, 'SQL', 'sql', 'COMMIT; -- Toutes les opérations sont validées atomiquement')
        addLog(LEVEL, 'COMMIT', 'success', '✅ COMMIT ! Alice: $700, Bob: $800. Total inchangé: $1500')
      })

      transfer()
      return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), success: true })
    }

    if (action === 'atomic-rollback') {
      // Show rollback: we log the steps but DON'T actually modify the DB
      addLog(LEVEL, 'SQL', 'sql', 'BEGIN; -- Démarre la transaction atomique')
      addLog(LEVEL, 'SQL', 'sql', 'UPDATE accounts SET balance = balance - 300 WHERE owner = \'Alice\';')
      addLog(LEVEL, 'DEBIT', 'warning', '⏳ Alice débitée (DANS LA TRANSACTION — non encore validée)')
      addLog(LEVEL, 'CRASH', 'error', '💥 CRASH DU SERVEUR ! SQLite détecte la transaction incomplète...')
      addLog(LEVEL, 'SQL', 'rollback', 'ROLLBACK; -- Annulation automatique de toutes les opérations')
      addLog(LEVEL, 'ROLLBACK', 'rollback', '🔄 ROLLBACK ! Toutes les modifications sont annulées automatiquement')
      addLog(LEVEL, 'SAFE', 'success', '✅ Alice: $1000, Bob: $500. AUCUNE donnée perdue grâce à l\'atomicité !')

      // Accounts unchanged because nothing was committed
      return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), rolledBack: true })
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
