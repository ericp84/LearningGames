import { NextRequest, NextResponse } from 'next/server'

type Log = { type: string; status: string; msg: string }

function L(type: string, status: string, msg: string): Log {
  return { type, status, msg }
}

export async function POST(req: NextRequest) {
  const { action, alice = 1000, bob = 500 } = await req.json()

  if (action === 'reset') {
    return NextResponse.json({ alice: 1000, bob: 500, logs: [] })
  }

  if (action === 'broken') {
    return NextResponse.json({
      alice: alice - 300,
      bob,
      crashed: true,
      logs: [
        L('SQL', 'sql', "-- Mode NON-ATOMIQUE (pas de transaction)"),
        L('SQL', 'sql', "UPDATE accounts SET balance = balance - 300 WHERE owner = 'Alice';"),
        L('DEBIT', 'success', `✓ Alice débitée : $${alice} → $${alice - 300}`),
        L('SQL', 'sql', "-- Étape suivante : créditer Bob..."),
        L('CRASH', 'error', '💥 CRASH ! Processus serveur tué brutalement.'),
        L('SQL', 'error', "UPDATE accounts SET balance = balance + 300 WHERE owner = 'Bob'; -- JAMAIS EXÉCUTÉ"),
        L('LOST', 'error', `❌ $300 DISPARUS ! Alice: -$300, Bob: +$0. Argent perdu dans le vide.`),
      ],
    })
  }

  if (action === 'atomic-success') {
    return NextResponse.json({
      alice: alice - 300,
      bob: bob + 300,
      success: true,
      logs: [
        L('SQL', 'sql', 'BEGIN; -- Démarre la transaction atomique'),
        L('SQL', 'sql', "UPDATE accounts SET balance = balance - 300 WHERE owner = 'Alice';"),
        L('DEBIT', 'success', `✓ Alice débitée (dans la transaction, non encore visible)`),
        L('SQL', 'sql', "UPDATE accounts SET balance = balance + 300 WHERE owner = 'Bob';"),
        L('CREDIT', 'success', `✓ Bob crédité (dans la transaction, non encore visible)`),
        L('SQL', 'sql', 'COMMIT; -- Toutes les opérations validées atomiquement'),
        L('COMMIT', 'success', `✅ COMMIT ! Alice: $${alice - 300}, Bob: $${bob + 300}. Total inchangé : $${alice + bob}`),
      ],
    })
  }

  if (action === 'atomic-rollback') {
    return NextResponse.json({
      alice,
      bob,
      rolledBack: true,
      logs: [
        L('SQL', 'sql', 'BEGIN; -- Démarre la transaction atomique'),
        L('SQL', 'sql', "UPDATE accounts SET balance = balance - 300 WHERE owner = 'Alice';"),
        L('DEBIT', 'warning', '⏳ Alice débitée (DANS LA TRANSACTION — non encore validée)'),
        L('CRASH', 'error', '💥 CRASH DU SERVEUR ! SQLite détecte la transaction incomplète...'),
        L('SQL', 'rollback', 'ROLLBACK; -- Annulation automatique de toutes les opérations'),
        L('ROLLBACK', 'rollback', '🔄 ROLLBACK ! Toutes les modifications sont annulées automatiquement'),
        L('SAFE', 'success', `✅ Alice: $${alice}, Bob: $${bob}. AUCUNE donnée perdue grâce à l'atomicité !`),
      ],
    })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
