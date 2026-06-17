'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'

type Account = { id: string; owner: string; balance: number }
type Log = { id: number; type: string; status: string; msg: string }
type Rule = { id: string; label: string; desc: string }

const QUIZ = [
  {
    q: 'Qu\'est-ce que la "consistency" garantit dans une transaction ?',
    opts: ['Que la transaction est rapide', 'Que la base de données reste dans un état valide selon ses règles', 'Que deux transactions ne s\'exécutent pas simultanément', 'Que les données persistent après un crash'],
    correct: 1,
    explain: 'La CONSISTENCY garantit que chaque transaction mène la base de données d\'un état valide à un autre état valide, en respectant toutes les contraintes et règles définies (CHECK, FOREIGN KEY, UNIQUE, etc.).',
  },
  {
    q: 'Alice a $500. Elle tente de transférer $800. Que se passe-t-il avec la consistency activée ?',
    opts: ['Le solde d\'Alice passe à -$300', 'La transaction est rejetée, les comptes restent inchangés', 'Le transfert se fait partiellement ($500 seulement)', 'Une erreur fatale corrompt la base'],
    correct: 1,
    explain: 'La contrainte CHECK(balance >= 0) rejette la transaction avant qu\'elle ne soit exécutée. La base de données refuse tout état qui violerait ses règles.',
  },
  {
    q: 'Quel mécanisme SQL permet d\'enforcer des règles de consistency sur une colonne ?',
    opts: ['INDEX', 'CHECK CONSTRAINT', 'TRIGGER ONLY', 'VACUUM'],
    correct: 1,
    explain: 'Les contraintes CHECK permettent de définir des règles de validité sur les colonnes (ex: balance >= 0). Les FOREIGN KEYs, UNIQUE et NOT NULL sont aussi des outils de consistency.',
  },
]

const PRESET_TRANSFERS = [
  { from: 'Alice', to: 'Bob', amount: 200, label: 'Virement normal $200', shouldWork: true },
  { from: 'Alice', to: 'Bob', amount: 1500, label: 'Découvert : $1500 > solde Alice', shouldWork: false },
  { from: 'Bob', to: 'Charlie', amount: -50, label: 'Montant négatif : -$50', shouldWork: false },
  { from: 'Alice', to: 'Alice', amount: 100, label: 'Même compte source/destination', shouldWork: false },
  { from: 'Charlie', to: 'Alice', amount: 250, label: 'Virement total de Charlie', shouldWork: true },
  { from: 'Bob', to: 'Alice', amount: 15000, label: 'Dépasse la limite de $10 000', shouldWork: false },
]

export default function ConsistencyPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [rules, setRules] = useState<Rule[]>([])
  const [loading, setLoading] = useState(false)
  const [lastResult, setLastResult] = useState<{ success: boolean; violations: string[] } | null>(null)
  const [from, setFrom] = useState('Alice')
  const [to, setTo] = useState('Bob')
  const [amount, setAmount] = useState(200)
  const [quizPhase, setQuizPhase] = useState(false)
  const [quizIdx, setQuizIdx] = useState(0)
  const [quizAnswered, setQuizAnswered] = useState<number | null>(null)
  const [quizScore, setQuizScore] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [triedCount, setTriedCount] = useState(0)
  const logRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const r = await fetch('/api/consistency')
    const d = await r.json()
    setAccounts(d.accounts ?? [])
    setLogs((d.logs ?? []).reverse())
    setRules(d.rules ?? [])
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight }, [logs])

  const transfer = async () => {
    setLoading(true)
    setLastResult(null)
    const r = await fetch('/api/consistency', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'transfer', from, to, amount }),
    })
    const d = await r.json()
    setAccounts(d.accounts ?? accounts)
    setLogs((d.logs ?? []).reverse())
    setLastResult({ success: d.success, violations: d.violations ?? [] })
    setTriedCount(c => c + 1)
    setLoading(false)
  }

  const applyPreset = (p: typeof PRESET_TRANSFERS[0]) => {
    setFrom(p.from); setTo(p.to); setAmount(p.amount)
    setLastResult(null)
  }

  const reset = async () => {
    setLoading(true)
    const r = await fetch('/api/consistency', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset' }) })
    const d = await r.json()
    setAccounts(d.accounts ?? [])
    setLogs([])
    setLastResult(null)
    setLoading(false)
  }

  const handleQuiz = (idx: number) => {
    if (quizAnswered !== null) return
    setQuizAnswered(idx)
    if (idx === QUIZ[quizIdx].correct) setQuizScore(s => s + 1)
  }

  const nextQuiz = async () => {
    if (quizIdx < QUIZ.length - 1) { setQuizIdx(q => q + 1); setQuizAnswered(null) }
    else {
      await fetch('/api/consistency', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }) })
      setCompleted(true)
    }
  }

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
          <div className="text-6xl mb-4">⚖️</div>
          <div className="text-neon-blue text-4xl font-black mb-2">NIVEAU COMPLÉTÉ !</div>
          <div className="text-gray-400 mb-2">Score : {quizScore}/{QUIZ.length} questions</div>
          <div className="text-gray-500 text-sm mb-8 panel-blue rounded-lg p-4" style={{ background: 'var(--bg-card)' }}>
            <strong className="text-neon-blue">Consistency maîtrisée.</strong> Vous savez maintenant que les contraintes
            de la base de données (CHECK, FOREIGN KEY, UNIQUE) protègent l&apos;intégrité des données
            en rejetant toute transaction qui violerait les règles métier.
          </div>
          <Link href="/"><button className="btn-blue tracking-widest text-sm">← RETOUR AU LOBBY</button></Link>
        </div>
      </div>
    )
  }

  if (quizPhase) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--bg-dark)' }}>
        <div className="border-b border-gray-800 px-6 py-4 flex items-center gap-4">
          <Link href="/" className="text-gray-600 hover:text-gray-400 text-sm">← Lobby</Link>
          <span className="text-neon-blue font-black text-3xl">C</span>
          <div className="text-white font-bold">CONSISTENCY — Quiz</div>
        </div>
        <div className="max-w-xl mx-auto px-4 py-12">
          <div className="text-xs tracking-widest text-neon-blue mb-6 text-center">
            QUIZ — Question {quizIdx + 1}/{QUIZ.length}
          </div>
          <div className="panel-blue rounded-xl p-6 mb-4" style={{ background: 'var(--bg-card)' }}>
            <div className="text-white font-bold mb-5 leading-relaxed">{QUIZ[quizIdx].q}</div>
            <div className="space-y-2">
              {QUIZ[quizIdx].opts.map((opt, i) => (
                <button key={i}
                  className={`quiz-option ${quizAnswered !== null ? (i === QUIZ[quizIdx].correct ? 'correct' : i === quizAnswered && i !== QUIZ[quizIdx].correct ? 'wrong' : '') : ''}`}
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
            <button className="btn-blue w-full py-3 tracking-widest text-xs" onClick={nextQuiz}>
              {quizIdx < QUIZ.length - 1 ? '→ QUESTION SUIVANTE' : '✓ TERMINER LE NIVEAU'}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-dark)' }}>
      <div className="border-b border-gray-800 px-6 py-4 flex items-center gap-4">
        <Link href="/" className="text-gray-600 hover:text-gray-400 text-sm">← Lobby</Link>
        <span className="text-neon-blue font-black text-3xl">C</span>
        <div>
          <div className="text-xs tracking-widest text-neon-blue">NIVEAU 2</div>
          <div className="text-white font-bold">CONSISTENCY — Les Règles Tiennent</div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Left: Rules + accounts */}
          <div className="space-y-4">
            <div className="panel-blue rounded-xl p-4" style={{ background: 'var(--bg-card)' }}>
              <div className="text-xs tracking-widest text-neon-blue mb-3">⚖️ CONTRAINTES BYTEBANK</div>
              {rules.map(r => (
                <div key={r.id} className="mb-2 text-xs">
                  <div className="text-neon-green flex items-center gap-1"><span>✓</span><span className="font-bold">{r.label}</span></div>
                  <div className="text-gray-600 ml-4">{r.desc}</div>
                </div>
              ))}
            </div>

            <div>
              <div className="text-xs tracking-widest text-gray-600 mb-2">COMPTES</div>
              <div className="space-y-2">
                {accounts.map(a => (
                  <div key={a.id} className="account-card panel-dim" style={{ background: 'var(--bg-card)' }}>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400 text-sm">{a.owner === 'Alice' ? '👩' : a.owner === 'Bob' ? '👨' : '👤'} {a.owner}</span>
                      <span className={`font-black text-lg ${a.balance === 0 ? 'text-neon-red' : a.balance < 100 ? 'text-neon-yellow' : 'text-white'}`}>
                        ${a.balance.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <button className="btn-dim w-full mt-2 text-xs py-2" onClick={reset} disabled={loading}>
                🔄 RÉINITIALISER
              </button>
            </div>
          </div>

          {/* Middle: Transfer form + presets */}
          <div className="space-y-4">
            <div className="panel-blue rounded-xl p-4" style={{ background: 'var(--bg-card)' }}>
              <div className="text-xs tracking-widest text-neon-blue mb-3">🔄 TESTER UN TRANSFERT</div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">De :</label>
                  <select value={from} onChange={e => setFrom(e.target.value)}
                    className="w-full bg-bg-terminal border border-gray-700 text-white rounded px-2 py-1.5 text-sm font-mono"
                    style={{ background: 'var(--bg-terminal)' }}>
                    {accounts.map(a => <option key={a.id} value={a.owner}>{a.owner} (${a.balance})</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">À :</label>
                  <select value={to} onChange={e => setTo(e.target.value)}
                    className="w-full border border-gray-700 text-white rounded px-2 py-1.5 text-sm font-mono"
                    style={{ background: 'var(--bg-terminal)' }}>
                    {accounts.map(a => <option key={a.id} value={a.owner}>{a.owner} (${a.balance})</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Montant ($) :</label>
                  <input type="number" value={amount} onChange={e => setAmount(Number(e.target.value))}
                    className="w-full border border-gray-700 text-white rounded px-2 py-1.5 text-sm font-mono"
                    style={{ background: 'var(--bg-terminal)' }} />
                </div>
                <button className="btn-blue w-full py-2.5 tracking-widest text-xs" onClick={transfer} disabled={loading}>
                  {loading ? '⏳ VÉRIFICATION...' : '⚖️ EXÉCUTER LE TRANSFERT'}
                </button>
              </div>

              {lastResult && (
                <div className={`mt-3 p-3 rounded-lg text-xs ${lastResult.success ? 'panel-green' : 'panel-red'}`}
                  style={{ background: lastResult.success ? 'rgba(0,255,136,0.05)' : 'rgba(255,51,85,0.05)' }}>
                  {lastResult.success ? (
                    <div className="text-neon-green font-bold">✅ Transfert validé — Cohérence maintenue !</div>
                  ) : (
                    <>
                      <div className="text-neon-red font-bold mb-2">❌ Transaction rejetée — Violations détectées :</div>
                      {lastResult.violations.map((v, i) => <div key={i} className="text-neon-red">{v}</div>)}
                    </>
                  )}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs tracking-widest text-gray-600 mb-2">SCÉNARIOS PRÉDÉFINIS</div>
              <div className="space-y-1.5">
                {PRESET_TRANSFERS.map((p, i) => (
                  <button key={i} onClick={() => applyPreset(p)}
                    className={`w-full text-left px-3 py-2 rounded text-xs border transition-all ${p.shouldWork ? 'border-green-900 hover:border-neon-green text-gray-400 hover:text-neon-green' : 'border-red-900 hover:border-neon-red text-gray-400 hover:text-neon-red'}`}
                    style={{ background: 'var(--bg-card)' }}>
                    {p.shouldWork ? '✓' : '✗'} {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Terminal log */}
          <div>
            <div className="text-xs tracking-widest text-gray-600 mb-3">JOURNAL SQL</div>
            <div className="terminal" style={{ height: '420px' }} ref={logRef}>
              <div className="terminal-header">
                <div className="terminal-dot bg-neon-red" />
                <div className="terminal-dot bg-neon-yellow" />
                <div className="terminal-dot bg-neon-green" />
                <span className="text-gray-600 text-xs ml-2">bytebank ~ consistency_log</span>
              </div>
              <div className="p-2">
                {logs.length === 0 && <div className="log-entry log-pending text-gray-600">Lancez un transfert... <span className="animate-blink">█</span></div>}
                {logs.map(l => (
                  <div key={l.id} className={`log-entry ${statusColor(l.status)}`}>{l.msg}</div>
                ))}
              </div>
            </div>

            {triedCount >= 2 && (
              <button className="btn-blue w-full mt-4 py-3 tracking-widest text-xs" onClick={() => setQuizPhase(true)}>
                → PASSER AU QUIZ ▶
              </button>
            )}
            {triedCount < 2 && (
              <div className="text-center text-xs text-gray-600 mt-3">
                Testez au moins 2 transferts pour débloquer le quiz
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
