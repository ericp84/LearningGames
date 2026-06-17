import { NextRequest, NextResponse } from 'next/server'
import { resetLevel, getAccounts, markComplete } from '@/lib/db'

const LEVEL = 'isolation'
const INIT = [{ owner: 'Alice', balance: 1000 }]

// Scenarios are fully simulated (SQLite is single-writer; concurrency is illustrated visually)
export const SCENARIOS = {
  'dirty-read': {
    title: 'Lecture Sale (Dirty Read)',
    problem: 'T2 lit des données non validées par T1. Si T1 annule, T2 a utilisé des données fantômes.',
    isolationLevel: 'READ UNCOMMITTED',
    steps: [
      { tx: 'T1', sql: 'BEGIN;', type: 'sql', note: 'T1 démarre', balance: { alice: 1000 } },
      { tx: 'T2', sql: 'BEGIN;', type: 'sql', note: 'T2 démarre en parallèle', balance: { alice: 1000 } },
      { tx: 'T1', sql: "UPDATE accounts SET balance = 700 WHERE owner = 'Alice';", type: 'write', note: 'T1 débite $300 (non committé !)', balance: { alice: 700 } },
      { tx: 'T2', sql: "SELECT balance FROM accounts WHERE owner = 'Alice'; -- retourne 700 !", type: 'dirty-read', note: '🚨 LECTURE SALE : T2 voit le $700 non validé de T1 !', balance: { alice: 700 } },
      { tx: 'T1', sql: 'ROLLBACK; -- T1 décide d\'annuler', type: 'rollback', note: 'T1 annule sa transaction', balance: { alice: 1000 } },
      { tx: 'T2', sql: '-- T2 calcule sur base du $700 lu... mais Alice a $1000 !', type: 'error', note: '❌ T2 a travaillé avec une donnée fantôme ! Incohérence garantie.', balance: { alice: 1000 } },
      { tx: 'T2', sql: 'COMMIT; -- Données corrompues validées', type: 'error', note: '💀 DONNÉES CORROMPUES validées dans la base !', balance: { alice: 1000 } },
    ],
  },
  'read-committed': {
    title: 'Lecture Non-Répétable (Non-Repeatable Read)',
    problem: 'T2 lit la même donnée deux fois et obtient des résultats différents car T1 a validé entre-temps.',
    isolationLevel: 'READ COMMITTED',
    steps: [
      { tx: 'T1', sql: 'BEGIN;', type: 'sql', note: 'T1 démarre', balance: { alice: 1000 } },
      { tx: 'T2', sql: 'BEGIN;', type: 'sql', note: 'T2 démarre', balance: { alice: 1000 } },
      { tx: 'T2', sql: "SELECT balance FROM accounts WHERE owner = 'Alice'; -- 1000", type: 'read', note: 'T2 lit : Alice = $1000', balance: { alice: 1000 } },
      { tx: 'T1', sql: "UPDATE accounts SET balance = 700 WHERE owner = 'Alice';", type: 'write', note: 'T1 débite $300', balance: { alice: 700 } },
      { tx: 'T1', sql: 'COMMIT;', type: 'commit', note: 'T1 valide sa transaction', balance: { alice: 700 } },
      { tx: 'T2', sql: "SELECT balance FROM accounts WHERE owner = 'Alice'; -- 700 !", type: 'warning', note: '⚠️ T2 relit : Alice = $700 maintenant. Résultat DIFFÉRENT de la 1ère lecture !', balance: { alice: 700 } },
      { tx: 'T2', sql: '-- T2 obtient deux résultats différents pour la même requête', type: 'warning', note: '🔄 LECTURE NON-RÉPÉTABLE : résultats incohérents au sein de T2', balance: { alice: 700 } },
    ],
  },
  'serializable': {
    title: 'Isolation Sérialisable (Solution)',
    problem: 'Avec SERIALIZABLE, les transactions s\'exécutent comme si elles étaient séquentielles.',
    isolationLevel: 'SERIALIZABLE',
    steps: [
      { tx: 'SYS', sql: 'PRAGMA isolation_level = SERIALIZABLE;', type: 'sql', note: 'Isolation maximale activée', balance: { alice: 1000 } },
      { tx: 'T1', sql: 'BEGIN;', type: 'sql', note: 'T1 démarre, verrou acquis', balance: { alice: 1000 } },
      { tx: 'T2', sql: 'BEGIN; -- attend le verrou de T1...', type: 'warning', note: '⏳ T2 veut démarrer mais attend que T1 termine', balance: { alice: 1000 } },
      { tx: 'T1', sql: "UPDATE accounts SET balance = 700 WHERE owner = 'Alice';", type: 'write', note: 'T1 modifie en toute sécurité', balance: { alice: 700 } },
      { tx: 'T1', sql: 'COMMIT;', type: 'commit', note: 'T1 valide — verrou relâché', balance: { alice: 700 } },
      { tx: 'T2', sql: '-- T2 peut maintenant s\'exécuter', type: 'sql', note: 'T2 reprend avec des données cohérentes', balance: { alice: 700 } },
      { tx: 'T2', sql: "SELECT balance FROM accounts WHERE owner = 'Alice'; -- 700 ✓", type: 'read', note: '✅ T2 lit $700 — donnée propre et validée', balance: { alice: 700 } },
      { tx: 'T2', sql: 'COMMIT;', type: 'commit', note: '✅ Tout est cohérent ! Pas de lecture sale, pas d\'anomalie.', balance: { alice: 700 } },
    ],
  },
}

export async function GET() {
  try {
    if (getAccounts(LEVEL).length === 0) resetLevel(LEVEL, INIT)
    return NextResponse.json({ accounts: getAccounts(LEVEL), scenarios: Object.keys(SCENARIOS) })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const { action, scenario } = await req.json()

    if (action === 'get-scenario') {
      const s = SCENARIOS[scenario as keyof typeof SCENARIOS]
      if (!s) return NextResponse.json({ error: 'Unknown scenario' }, { status: 400 })
      return NextResponse.json(s)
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
