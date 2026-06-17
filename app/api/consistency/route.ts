import { NextRequest, NextResponse } from 'next/server'
import { getDb, resetLevel, getAccounts, getLogs, addLog, markComplete } from '@/lib/db'

const LEVEL = 'consistency'
const INIT = [
  { owner: 'Alice', balance: 1000 },
  { owner: 'Bob', balance: 500 },
  { owner: 'Charlie', balance: 250 },
]

const RULES = [
  { id: 'no_overdraft', label: 'Solde ≥ $0', desc: 'Aucun compte ne peut être négatif (pas de découvert)' },
  { id: 'positive_amount', label: 'Montant > $0', desc: 'Le montant d\'un transfert doit être positif' },
  { id: 'max_transfer', label: 'Montant ≤ $10 000', desc: 'Limite de sécurité par transaction' },
  { id: 'different_accounts', label: 'Comptes différents', desc: 'Impossible de se transférer à soi-même' },
]

export async function GET() {
  try {
    if (getAccounts(LEVEL).length === 0) resetLevel(LEVEL, INIT)
    return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), rules: RULES })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const db = getDb()

    if (body.action === 'reset') {
      resetLevel(LEVEL, INIT)
      return NextResponse.json({ accounts: getAccounts(LEVEL), logs: [], rules: RULES })
    }

    if (body.action === 'transfer') {
      if (getAccounts(LEVEL).length === 0) resetLevel(LEVEL, INIT)
      const { from, to, amount } = body as { from: string; to: string; amount: number }

      addLog(LEVEL, 'SQL', 'sql', `BEGIN; -- Vérification des contraintes de cohérence`)

      // Check all constraints
      const violations: string[] = []

      if (amount <= 0) violations.push(`VIOLATION: CHECK(amount > 0) — montant ${amount} invalide`)
      if (amount > 10000) violations.push(`VIOLATION: CHECK(amount <= 10000) — montant ${amount} dépasse le plafond`)
      if (from === to) violations.push(`VIOLATION: CHECK(from_account != to_account) — même compte`)

      const fromAcc = db.prepare('SELECT * FROM accounts WHERE id = ? AND level = ?').get(`${LEVEL}_${from.toLowerCase()}`, LEVEL) as { balance: number; owner: string } | undefined
      const toAcc = db.prepare('SELECT * FROM accounts WHERE id = ? AND level = ?').get(`${LEVEL}_${to.toLowerCase()}`, LEVEL) as { balance: number; owner: string } | undefined

      if (!fromAcc) violations.push(`VIOLATION: compte source "${from}" introuvable`)
      if (!toAcc) violations.push(`VIOLATION: compte destination "${to}" introuvable`)

      if (fromAcc && amount > fromAcc.balance) {
        violations.push(`VIOLATION: CHECK(balance >= 0) — solde ${fromAcc.owner}: $${fromAcc.balance} < montant demandé $${amount}`)
      }

      if (violations.length > 0) {
        for (const v of violations) addLog(LEVEL, 'CONSTRAINT', 'error', v)
        addLog(LEVEL, 'SQL', 'rollback', 'ROLLBACK; -- Contraintes violées, transaction annulée')
        addLog(LEVEL, 'REJECT', 'error', `❌ Transaction REJETÉE — La base de données reste cohérente`)
        return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), violations, success: false })
      }

      // All constraints pass → execute
      addLog(LEVEL, 'CHECK', 'success', `✓ CHECK balance >= 0 : OK (solde $${fromAcc!.balance} ≥ $${amount})`)
      addLog(LEVEL, 'CHECK', 'success', `✓ CHECK amount > 0 : OK ($${amount} > 0)`)
      addLog(LEVEL, 'CHECK', 'success', `✓ CHECK amount <= 10000 : OK ($${amount} ≤ $10000)`)

      const transfer = db.transaction(() => {
        db.prepare('UPDATE accounts SET balance = balance - ? WHERE id = ? AND level = ?').run(amount, `${LEVEL}_${from.toLowerCase()}`, LEVEL)
        db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ? AND level = ?').run(amount, `${LEVEL}_${to.toLowerCase()}`, LEVEL)
      })
      transfer()

      addLog(LEVEL, 'SQL', 'sql', `UPDATE accounts SET balance = balance - ${amount} WHERE owner = '${from}';`)
      addLog(LEVEL, 'SQL', 'sql', `UPDATE accounts SET balance = balance + ${amount} WHERE owner = '${to}';`)
      addLog(LEVEL, 'SQL', 'sql', 'COMMIT;')
      addLog(LEVEL, 'SUCCESS', 'success', `✅ Transfert de $${amount} de ${from} → ${to} validé. Cohérence maintenue.`)

      return NextResponse.json({ accounts: getAccounts(LEVEL), logs: getLogs(LEVEL), violations: [], success: true })
    }

    if (body.action === 'complete') {
      markComplete(LEVEL, 3)
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
