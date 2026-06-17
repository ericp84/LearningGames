import { NextRequest, NextResponse } from 'next/server'

type Log = { type: string; status: string; msg: string }
type Accounts = { alice: number; bob: number; charlie: number }

function L(type: string, status: string, msg: string): Log {
  return { type, status, msg }
}

export const RULES = [
  { id: 'no_overdraft', label: 'Solde ≥ $0', desc: 'Aucun compte ne peut être négatif (pas de découvert)' },
  { id: 'positive_amount', label: 'Montant > $0', desc: "Le montant d'un transfert doit être positif" },
  { id: 'max_transfer', label: 'Montant ≤ $10 000', desc: 'Limite de sécurité par transaction' },
  { id: 'different_accounts', label: 'Comptes différents', desc: 'Impossible de se transférer à soi-même' },
]

export async function GET() {
  return NextResponse.json({ rules: RULES })
}

export async function POST(req: NextRequest) {
  const body = await req.json()

  if (body.action === 'reset') {
    return NextResponse.json({
      accounts: { alice: 1000, bob: 500, charlie: 250 },
      logs: [],
      rules: RULES,
    })
  }

  if (body.action === 'transfer') {
    const { from, to, amount, accounts } = body as {
      from: string; to: string; amount: number; accounts: Accounts
    }
    const fromBal = accounts[from.toLowerCase() as keyof Accounts]
    const toBal = accounts[to.toLowerCase() as keyof Accounts]

    const logs: Log[] = [L('SQL', 'sql', 'BEGIN; -- Vérification des contraintes de cohérence')]
    const violations: string[] = []

    if (amount <= 0) violations.push(`VIOLATION: CHECK(amount > 0) — montant ${amount} invalide`)
    if (amount > 10000) violations.push(`VIOLATION: CHECK(amount <= 10000) — $${amount} dépasse le plafond`)
    if (from.toLowerCase() === to.toLowerCase()) violations.push(`VIOLATION: CHECK(from != to) — même compte source et destination`)
    if (fromBal === undefined) violations.push(`VIOLATION: compte source "${from}" introuvable`)
    if (toBal === undefined) violations.push(`VIOLATION: compte destination "${to}" introuvable`)
    if (fromBal !== undefined && amount > 0 && fromBal - amount < 0) {
      violations.push(`VIOLATION: CHECK(balance >= 0) — solde ${from}: $${fromBal} < montant demandé $${amount}`)
    }

    if (violations.length > 0) {
      violations.forEach(v => logs.push(L('CONSTRAINT', 'error', v)))
      logs.push(L('SQL', 'rollback', 'ROLLBACK; -- Contraintes violées, transaction annulée'))
      logs.push(L('REJECT', 'error', '❌ Transaction REJETÉE — La base de données reste cohérente'))
      return NextResponse.json({ accounts, logs, violations, success: false })
    }

    logs.push(L('CHECK', 'success', `✓ CHECK balance >= 0 : OK (solde $${fromBal} ≥ $${amount})`))
    logs.push(L('CHECK', 'success', `✓ CHECK amount > 0 : OK ($${amount} > 0)`))
    logs.push(L('CHECK', 'success', `✓ CHECK amount <= 10000 : OK ($${amount} ≤ $10000)`))
    logs.push(L('SQL', 'sql', `UPDATE accounts SET balance = balance - ${amount} WHERE owner = '${from}';`))
    logs.push(L('SQL', 'sql', `UPDATE accounts SET balance = balance + ${amount} WHERE owner = '${to}';`))
    logs.push(L('SQL', 'sql', 'COMMIT;'))
    logs.push(L('SUCCESS', 'success', `✅ Transfert de $${amount} de ${from} → ${to} validé. Cohérence maintenue.`))

    const newAccounts = { ...accounts }
    newAccounts[from.toLowerCase() as keyof Accounts] -= amount
    newAccounts[to.toLowerCase() as keyof Accounts] += amount

    return NextResponse.json({ accounts: newAccounts, logs, violations: [], success: true })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
