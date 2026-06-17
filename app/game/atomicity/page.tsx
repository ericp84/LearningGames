'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'

type Account = { id: string; owner: string; balance: number }
type Log = { id: number; type: string; status: string; msg: string }

type Phase = 'intro' | 'demo-broken' | 'demo-atomic' | 'quiz'

const QUIZ = [
  {
    q: 'Un virement bancaire débite Alice mais crashe avant de créditer Bob. Quelle propriété ACID manquait ?',
    opts: ['Consistency', 'Atomicity', 'Isolation', 'Durability'],
    correct: 1,
    explain: 'L\'ATOMICITÉ garantit que toutes les opérations d\'une transaction réussissent ensemble — ou sont toutes annulées. Ici, le débit sans crédit a violé cette règle.',
  },
  {
    q: 'Une transaction atomique est en cours et le serveur crashe. Que se passe-t-il ?',
    opts: ['Les changements sont à moitié appliqués', 'La transaction est automatiquement annulée (ROLLBACK)', 'Les données sont perdues définitivement', 'La transaction reprend là où elle s\'était arrêtée'],
    correct: 1,
    explain: 'La base de données détecte la transaction incomplète au redémarrage et effectue un ROLLBACK automatique. Tout ou rien — c\'est l\'atomicité !',
  },
  {
    q: 'Quel mot-clé SQL démarre une transaction atomique dans SQLite ?',
    opts: ['START TRANSACTION', 'BEGIN', 'ATOMIC', 'LOCK'],
    correct: 1,
    explain: 'BEGIN (ou BEGIN TRANSACTION) démarre une transaction. Les modifications ne sont rendues permanentes qu\'au COMMIT, ou annulées par un ROLLBACK.',
  },
]

export default function AtomicityPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [phase, setPhase] = useState<Phase>('intro')
  const [loading, setLoading] = useState(false)
  const [crashed, setCrashed] = useState(false)
  const [success, setSuccess] = useState(false)
  const [rolledBack, setRolledBack] = useState(false)
  const [quizIdx, setQuizIdx] = useState(0)
  const [quizAnswered, setQuizAnswered] = useState<number | null>(null)
  const [quizScore, setQuizScore] = useState(0)
  const [completed, setCompleted] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const r = await fetch('/api/atomicity')
    const d = await r.json()
    setAccounts(d.accounts ?? [])
    setLogs((d.logs ?? []).reverse())
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [logs])

  const call = async (action: string) => {
    setLoading(true)
    setCrashed(false); setSuccess(false); setRolledBack(false)
    const r = await fetch('/api/atomicity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) })
    const d = await r.json()
    setAccounts(d.accounts ?? accounts)
    setLogs((d.logs ?? []).reverse())
    if (d.crashed) setCrashed(true)
    if (d.success) setSuccess(true)
    if (d.rolledBack) setRolledBack(true)
    setLoading(false)
  }

  const reset = async () => {
    await call('reset')
    setCrashed(false); setSuccess(false); setRolledBack(false)
  }

  const handleQuiz = (idx: number) => {
    if (quizAnswered !== null) return
    setQuizAnswered(idx)
    if (idx === QUIZ[quizIdx].correct) setQuizScore(s => s + 1)
  }

  const nextQuiz = async () => {
    if (quizIdx < QUIZ.length - 1) {
      setQuizIdx(q => q + 1)
      setQuizAnswered(null)
    } else {
      await fetch('/api/atomicity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }) })
      setCompleted(true)
    }
  }

  const alice = accounts.find(a => a.owner === 'Alice')
  const bob = accounts.find(a => a.owner === 'Bob')
  const total = (alice?.balance ?? 0) + (bob?.balance ?? 0)

  const statusColor = (s: string) => {
    if (s === 'sql') return 'log-sql'
    if (s === 'success') return 'log-success'
    if (s === 'error') return 'log-error'
    if (s === 'warning') return 'log-warning'
    if (s === 'rollback') return 'log-rollback'
    return 'log-info'
  }

  if (completed) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-dark)' }}>
        <div className="text-center max-w-md px-6">
          <div className="text-6xl mb-4">⚡</div>
          <div className="text-neon-green text-4xl font-black mb-2">NIVEAU COMPLÉTÉ !</div>
          <div className="text-gray-400 mb-2">Score : {quizScore}/{QUIZ.length} questions</div>
          <div className="text-gray-500 text-sm mb-8 leading-relaxed panel-green rounded-lg p-4" style={{ background: 'var(--bg-card)' }}>
            <strong className="text-neon-green">Atomicité maîtrisée.</strong> Vous savez maintenant qu&apos;une transaction
            doit être exécutée entièrement ou pas du tout — protégeant les données contre les
            états intermédiaires corrompus.
          </div>
          <Link href="/">
            <button className="btn-green tracking-widest text-sm">← RETOUR AU LOBBY</button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-dark)' }}>
      {/* Header */}
      <div className="border-b border-gray-800 px-6 py-4 flex items-center gap-4">
        <Link href="/" className="text-gray-600 hover:text-gray-400 text-sm">← Lobby</Link>
        <div className="flex items-center gap-3">
          <span className="text-neon-green font-black text-3xl">A</span>
          <div>
            <div className="text-xs tracking-widest text-neon-green">NIVEAU 1</div>
            <div className="text-white font-bold">ATOMICITY — Tout ou Rien</div>
          </div>
        </div>
        <div className="ml-auto flex gap-2">
          {(['intro', 'demo-broken', 'demo-atomic', 'quiz'] as Phase[]).map((p, i) => (
            <div key={p} className={`w-2 h-2 rounded-full transition-all ${phase === p ? 'bg-neon-green shadow-neon-green' : i < (['intro','demo-broken','demo-atomic','quiz'] as Phase[]).indexOf(phase) ? 'bg-green-800' : 'bg-gray-700'}`} />
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">

        {/* PHASE: INTRO */}
        {phase === 'intro' && (
          <div className="max-w-2xl mx-auto text-center animate-slide-up">
            <div className="text-6xl mb-4">⚡</div>
            <h2 className="text-3xl font-black text-white mb-4">Le Virement qui a Disparu</h2>
            <div className="panel-dim rounded-xl p-6 mb-6 text-left text-sm leading-relaxed text-gray-400" style={{ background: 'var(--bg-card)' }}>
              <p className="mb-3">📍 <strong className="text-white">Scénario :</strong> ByteBank traite un virement de <span className="text-neon-green">$300</span> d&apos;Alice vers Bob. Le serveur est instable.</p>
              <p className="mb-3">🐛 <strong className="text-white">Sans atomicité :</strong> Alice perd $300, le serveur crashe, Bob ne reçoit rien. L&apos;argent disparaît.</p>
              <p>✅ <strong className="text-white">Avec atomicité :</strong> Soit les deux comptes sont mis à jour, soit aucun ne l&apos;est. Tout ou rien.</p>
            </div>
            <button className="btn-green text-sm tracking-widest py-3 px-8" onClick={() => { reset(); setPhase('demo-broken') }}>
              ▶ VOIR LE PROBLÈME
            </button>
          </div>
        )}

        {/* PHASE: DEMO BROKEN */}
        {phase === 'demo-broken' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up">
            <div>
              <div className="text-xs tracking-widest text-neon-red mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-neon-red inline-block" />
                MODE NON-ATOMIQUE (SANS TRANSACTION)
              </div>

              {/* Account cards */}
              <div className="flex gap-4 mb-4">
                {[alice, bob].map(acc => acc && (
                  <div key={acc.id} className={`account-card flex-1 ${crashed && acc.owner === 'Bob' ? 'panel-red' : crashed && acc.owner === 'Alice' ? 'panel-yellow' : 'panel-dim'}`}
                    style={{ background: 'var(--bg-card)' }}>
                    <div className="text-2xl mb-1">{acc.owner === 'Alice' ? '👩' : '👨'}</div>
                    <div className="text-xs text-gray-500 mb-1">{acc.owner}</div>
                    <div className={`text-2xl font-black ${crashed && acc.owner === 'Alice' ? 'text-neon-yellow' : crashed && acc.owner === 'Bob' ? 'text-gray-600' : 'text-white'}`}>
                      ${acc.balance.toLocaleString()}
                    </div>
                    {crashed && acc.owner === 'Alice' && <div className="text-xs text-neon-yellow mt-1">débitée !</div>}
                    {crashed && acc.owner === 'Bob' && <div className="text-xs text-gray-600 mt-1">jamais reçu</div>}
                  </div>
                ))}
              </div>

              {crashed && (
                <div className="panel-red rounded-lg p-3 mb-4 text-sm crash-flash" style={{ background: 'rgba(255,51,85,0.05)' }}>
                  <div className="text-neon-red font-bold mb-1">💀 INCOHÉRENCE DÉTECTÉE</div>
                  <div className="text-gray-400 text-xs">Total attendu : $1,500 | Total actuel : <span className="text-neon-red">${total.toLocaleString()}</span></div>
                  <div className="text-neon-red text-xs mt-1">→ ${(1500 - total).toLocaleString()} ont disparu !</div>
                </div>
              )}

              {!crashed && !loading && (
                <button className="btn-red w-full py-3 tracking-widest" onClick={() => { setPhase('demo-broken'); call('broken') }}>
                  💥 LANCER LE VIREMENT (NON-ATOMIQUE)
                </button>
              )}

              {loading && <div className="text-neon-yellow text-center py-3 text-sm animate-pulse">⏳ Exécution en cours...</div>}

              {crashed && (
                <div className="flex gap-3 mt-3">
                  <button className="btn-dim flex-1 text-xs" onClick={reset}>🔄 RÉINITIALISER</button>
                  <button className="btn-green flex-1 text-xs" onClick={() => { reset(); setPhase('demo-atomic') }}>
                    → VOIR LA SOLUTION
                  </button>
                </div>
              )}

              <div className="mt-4 text-xs text-gray-600 leading-relaxed panel-dim rounded-lg p-3" style={{ background: 'var(--bg-terminal)' }}>
                <strong className="text-gray-500">SQL exécuté :</strong>
                <div className="mt-1 text-neon-cyan">UPDATE accounts SET balance = balance - 300 WHERE owner = &apos;Alice&apos;;</div>
                <div className="text-neon-red">-- 💥 CRASH ICI --</div>
                <div className="text-gray-700 line-through">UPDATE accounts SET balance = balance + 300 WHERE owner = &apos;Bob&apos;;</div>
              </div>
            </div>

            {/* Terminal log */}
            <div>
              <div className="text-xs tracking-widest text-gray-600 mb-3">JOURNAL DES TRANSACTIONS</div>
              <div className="terminal h-96" ref={logRef}>
                <div className="terminal-header">
                  <div className="terminal-dot bg-neon-red" />
                  <div className="terminal-dot bg-neon-yellow" />
                  <div className="terminal-dot bg-neon-green" />
                  <span className="text-gray-600 text-xs ml-2">bytebank@mainframe ~ tx_log</span>
                </div>
                <div className="p-2">
                  {logs.length === 0 && <div className="log-entry log-pending text-gray-600">En attente d&apos;opérations... <span className="animate-blink">█</span></div>}
                  {logs.map(l => (
                    <div key={l.id} className={`log-entry ${statusColor(l.status)}`}>
                      {l.msg}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PHASE: DEMO ATOMIC */}
        {phase === 'demo-atomic' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up">
            <div>
              <div className="text-xs tracking-widest text-neon-green mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-neon-green inline-block" />
                MODE ATOMIQUE (AVEC TRANSACTION SQL)
              </div>

              <div className="flex gap-4 mb-4">
                {[alice, bob].map(acc => acc && (
                  <div key={acc.id} className={`account-card flex-1 ${success ? 'panel-green' : rolledBack ? 'panel-blue' : 'panel-dim'}`}
                    style={{ background: 'var(--bg-card)' }}>
                    <div className="text-2xl mb-1">{acc.owner === 'Alice' ? '👩' : '👨'}</div>
                    <div className="text-xs text-gray-500 mb-1">{acc.owner}</div>
                    <div className={`text-2xl font-black ${success ? 'text-neon-green' : 'text-white'}`}>
                      ${acc.balance.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              {success && (
                <div className="panel-green rounded-lg p-3 mb-4 text-sm" style={{ background: 'rgba(0,255,136,0.05)' }}>
                  <div className="text-neon-green font-bold">✅ TRANSACTION ATOMIQUE RÉUSSIE</div>
                  <div className="text-gray-400 text-xs mt-1">Total : <span className="text-neon-green">${total.toLocaleString()}</span> — Cohérence maintenue !</div>
                </div>
              )}

              {rolledBack && (
                <div className="panel-blue rounded-lg p-3 mb-4 text-sm" style={{ background: 'rgba(0,170,255,0.05)' }}>
                  <div className="text-neon-blue font-bold">🔄 ROLLBACK AUTOMATIQUE</div>
                  <div className="text-gray-400 text-xs mt-1">Crash détecté → toutes les opérations annulées. Aucune donnée perdue.</div>
                </div>
              )}

              <div className="flex gap-3 mb-4">
                <button className="btn-green flex-1 py-2 text-xs" disabled={loading} onClick={() => call('atomic-success')}>
                  ⚡ VIREMENT ATOMIQUE (SUCCÈS)
                </button>
                <button className="btn-blue flex-1 py-2 text-xs" disabled={loading} onClick={() => call('atomic-rollback')}>
                  💥 CRASH → ROLLBACK
                </button>
              </div>

              {!success && !rolledBack && !loading && (
                <button className="btn-dim w-full text-xs py-2" onClick={reset}>🔄 RÉINITIALISER</button>
              )}
              {loading && <div className="text-neon-yellow text-center py-3 text-sm animate-pulse">⏳ Exécution...</div>}

              {(success || rolledBack) && (
                <button className="btn-green w-full mt-3 py-3 tracking-widest text-xs" onClick={() => setPhase('quiz')}>
                  → PASSER AU QUIZ ▶
                </button>
              )}

              <div className="mt-4 text-xs text-gray-600 leading-relaxed panel-dim rounded-lg p-3" style={{ background: 'var(--bg-terminal)' }}>
                <strong className="text-gray-500">SQL atomique :</strong>
                <div className="mt-1 text-neon-cyan">BEGIN;</div>
                <div className="text-neon-cyan">UPDATE accounts SET balance = balance - 300 WHERE owner = &apos;Alice&apos;;</div>
                <div className="text-neon-cyan">UPDATE accounts SET balance = balance + 300 WHERE owner = &apos;Bob&apos;;</div>
                <div className="text-neon-cyan">COMMIT; <span className="text-gray-600">-- ou ROLLBACK si erreur</span></div>
              </div>
            </div>

            <div>
              <div className="text-xs tracking-widest text-gray-600 mb-3">JOURNAL DES TRANSACTIONS</div>
              <div className="terminal h-96" ref={logRef}>
                <div className="terminal-header">
                  <div className="terminal-dot bg-neon-red" />
                  <div className="terminal-dot bg-neon-yellow" />
                  <div className="terminal-dot bg-neon-green" />
                  <span className="text-gray-600 text-xs ml-2">bytebank@mainframe ~ tx_log</span>
                </div>
                <div className="p-2">
                  {logs.length === 0 && <div className="log-entry log-pending text-gray-600">Prêt. Lancez une transaction... <span className="animate-blink">█</span></div>}
                  {logs.map(l => (
                    <div key={l.id} className={`log-entry ${statusColor(l.status)}`}>{l.msg}</div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PHASE: QUIZ */}
        {phase === 'quiz' && (
          <div className="max-w-xl mx-auto animate-slide-up">
            <div className="text-xs tracking-widest text-neon-green mb-6 text-center">
              QUIZ — Question {quizIdx + 1}/{QUIZ.length}
            </div>

            <div className="panel-green rounded-xl p-6 mb-4" style={{ background: 'var(--bg-card)' }}>
              <div className="text-white font-bold mb-5 leading-relaxed">{QUIZ[quizIdx].q}</div>
              <div className="space-y-2">
                {QUIZ[quizIdx].opts.map((opt, i) => (
                  <button key={i} className={`quiz-option ${quizAnswered !== null ? (i === QUIZ[quizIdx].correct ? 'correct' : i === quizAnswered && i !== QUIZ[quizIdx].correct ? 'wrong' : '') : ''}`}
                    onClick={() => handleQuiz(i)}>
                    <span className="text-gray-600 mr-2">{String.fromCharCode(65 + i)}.</span> {opt}
                  </button>
                ))}
              </div>

              {quizAnswered !== null && (
                <div className={`mt-4 p-3 rounded-lg text-sm ${quizAnswered === QUIZ[quizIdx].correct ? 'panel-green' : 'panel-red'}`}
                  style={{ background: quizAnswered === QUIZ[quizIdx].correct ? 'rgba(0,255,136,0.05)' : 'rgba(255,51,85,0.05)' }}>
                  <div className={`font-bold mb-1 ${quizAnswered === QUIZ[quizIdx].correct ? 'text-neon-green' : 'text-neon-red'}`}>
                    {quizAnswered === QUIZ[quizIdx].correct ? '✓ Correct !' : '✗ Incorrect'}
                  </div>
                  <div className="text-gray-400 text-xs leading-relaxed">{QUIZ[quizIdx].explain}</div>
                </div>
              )}
            </div>

            {quizAnswered !== null && (
              <button className="btn-green w-full py-3 tracking-widest text-xs" onClick={nextQuiz}>
                {quizIdx < QUIZ.length - 1 ? '→ QUESTION SUIVANTE' : '✓ TERMINER LE NIVEAU'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
