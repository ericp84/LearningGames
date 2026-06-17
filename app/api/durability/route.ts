import { NextRequest, NextResponse } from 'next/server'

type Log = { type: string; status: string; msg: string }

function L(type: string, status: string, msg: string): Log {
  return { type, status, msg }
}

export async function POST(req: NextRequest) {
  const { action, storageType = 'memory', balance = 50000, memoryBalance = null, amount = 25000 } = await req.json()

  if (action === 'reset') {
    return NextResponse.json({ balance: 50000, memoryBalance: null, logs: [] })
  }

  if (action === 'deposit') {
    if (storageType === 'memory') {
      return NextResponse.json({
        balance,
        memoryBalance: balance + amount,
        committed: true,
        logs: [
          L('DEPOSIT', 'warning', `💾 Dépôt de $${amount.toLocaleString()} sauvegardé EN MÉMOIRE VIVE seulement (volatile !)`),
          L('SQL', 'sql', `-- RAM: balance = ${(balance + amount).toLocaleString()} (non persisté sur disque)`),
          L('WARNING', 'warning', '⚠️ Ces données ne survivront PAS à un redémarrage du serveur !'),
        ],
      })
    } else {
      return NextResponse.json({
        balance: balance + amount,
        memoryBalance: null,
        committed: true,
        logs: [
          L('SQL', 'sql', 'BEGIN;'),
          L('SQL', 'sql', `UPDATE accounts SET balance = balance + ${amount} WHERE owner = 'Vault';`),
          L('WAL', 'success', '📝 Écrit dans le Write-Ahead Log (WAL) sur disque...'),
          L('SQL', 'sql', 'COMMIT; -- fsync() — données sur disque physique'),
          L('DURABLE', 'success', `✅ $${amount.toLocaleString()} DURABLY committed. WAL flushed to disk. Survit aux crashes.`),
        ],
      })
    }
  }

  if (action === 'crash') {
    if (storageType === 'memory') {
      return NextResponse.json({
        balance,
        memoryBalance: null,
        lost: true,
        logs: [
          L('CRASH', 'error', '💥 CRASH SIMULÉ — Coupure de courant !'),
          L('CRASH', 'error', '⚡ Processus tué. RAM effacée. Redémarrage en cours...'),
          L('LOST', 'error', '💀 DONNÉES PERDUES — La mémoire vive a été effacée par le crash !'),
          L('LOST', 'error', `❌ Le dépôt n'a pas survécu. Vault revenu à $${balance.toLocaleString()}.`),
        ],
      })
    } else {
      const newBalance = memoryBalance ?? balance
      return NextResponse.json({
        balance: newBalance,
        memoryBalance: null,
        recovered: true,
        logs: [
          L('CRASH', 'error', '💥 CRASH SIMULÉ — Coupure de courant !'),
          L('CRASH', 'error', '⚡ Processus tué. RAM effacée. Redémarrage en cours...'),
          L('RECOVER', 'success', '🔄 Redémarrage... SQLite détecte le WAL et rejoue les transactions...'),
          L('WAL', 'success', '📀 WAL replay: transaction commise retrouvée sur disque'),
          L('RECOVER', 'success', `✅ RÉCUPÉRATION COMPLÈTE ! Vault: $${newBalance.toLocaleString()}. Données intactes grâce au WAL.`),
        ],
      })
    }
  }

  if (action === 'complete') {
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
