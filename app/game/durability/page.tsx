'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'

type Log = { id: number; type: string; status: string; msg: string }
type Account = { id: string; owner: string; balance: number }

const QUIZ = [
  {
    q: 'Qu\'est-ce que la durabilité garantit dans une base de données ?',
    opts: ['Que les transactions sont rapides', 'Qu\'une transaction validée persiste même après un crash ou coupure de courant', 'Que deux transactions n\'entrent pas en conflit', 'Que les données restent cohérentes'],
    correct: 1,
    explain: 'La DURABILITÉ garantit que toute transaction ayant reçu un COMMIT est persistée de façon permanente — même si le serveur crashe immédiatement après. C\'est réalisé via des journaux (WAL) et des fsync sur disque.',
  },
  {
    q: 'Qu\'est-ce que le WAL (Write-Ahead Log) ?',
    opts: ['Un cache mémoire pour accélérer les lectures', 'Un journal sur disque qui enregistre les changements AVANT de modifier les données', 'Un mécanisme de verrous pour l\'isolation', 'Un index spécial pour les grosses tables'],
    correct: 1,
    explain: 'Le WAL (Write-Ahead Logging) est un journal sur disque physique. Chaque modification est d\'abord écrite dans ce log, puis dans les fichiers de données. En cas de crash, la base peut rejouer le WAL pour récupérer les données perdues.',
  },
  {
    q: 'Une donnée stockée UNIQUEMENT en RAM (mémoire vive) est-elle durable ?',
    opts: ['Oui, si elle est commitée', 'Non, la RAM est volatile — les données disparaissent au crash/redémarrage', 'Cela dépend du type de RAM', 'Oui si le serveur est stable'],
    correct: 1,
    explain: 'La RAM est volatile : son contenu est effacé à chaque coupure de courant ou redémarrage. Pour la durabilité, les données doivent être persistées sur un support non-volatile (disque dur, SSD) via fsync().',
  },
]

export default function DurabilityPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [storageType, setStorageType] = useState<'memory' | 'disk'>('memory')
  const [committed, setCommitted] = useState(false)
  const [crashed, setCrashed] = useState(false)
  const [lost, setLost] = useState(false)
  const [recovered, setRecovered] = useState(false)
  const [loading, setLoading] = useState(false)
  const [quizPhase, setQuizPhase] = useState(false)
  const [quizIdx, setQuizIdx] = useState(0)
  const [quizAnswered, setQuizAnswered] = useState<number | null>(null)
  const [quizScore, setQuizScore] = useState(0)
  const [completedGame, setCompletedGame] = useState(false)
  const [bothTested, setBothTested] = useState(false)
  const [memTested, setMemTested] = useState(false)
  const [diskTested, setDiskTested] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const r = await fetch('/api/durability')
    const d = await r.json()
    setAccounts(d.accounts ?? [])
    setLogs((d.logs ?? []).reverse())
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight }, [logs])

  const callApi = async (action: string) => {
    setLoading(true)
    const r = await fetch('/api/durability', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, storageType, amount: 25000 }),
    })
    const d = await r.json()
    setAccounts(d.accounts ?? accounts)
    setLogs((d.logs ?? []).reverse())
    setLoading(false)
    return d
  }

  const deposit = async () => {
    const d = await callApi('deposit')
    if (d.committed) setCommitted(true)
    setCrashed(false); setLost(false); setRecovered(false)
  }

  const crash = async () => {
    const d = await callApi('crash')
    setCrashed(true)
    if (d.lost) { setLost(true); setCommitted(false); if (storageType === 'memory') setMemTested(true) }
    if (d.recovered) { setRecovered(true); if (storageType === 'disk') setDiskTested(true) }
    if (memTested || diskTested) setBothTested(memTested && diskTested || (storageType === 'memory' ? diskTested : memTested))
  }

  const reset = async () => {
    await callApi('reset')
    setCommitted(false); setCrashed(false); setLost(false); setRecovered(false)
  }

  const handleQuiz = (idx: number) => {
    if (quizAnswered !== null) return
    setQuizAnswered(idx)
    if (idx === QUIZ[quizIdx].correct) setQuizScore(s => s + 1)
  }

  const nextQuiz = async () => {
    if (quizIdx < QUIZ.length - 1) { setQuizIdx(q => q + 1); setQuizAnswered(null) }
    else {
      await fetch('/api/durability', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }) })
      setCompletedGame(true)
    }
  }

  const vault = accounts.find(a => a.owner === 'Vault')
  const statusColor = (s: string) => {
    if (s === 'sql') return 'log-sql'
    if (s === 'success') return 'log-success'
    if (s === 'error') return 'log-error'
    if (s === 'warning') return 'log-warning'
    if (s === 'rollback') return 'log-rollback'
    return 'log-info'
  }

  if (completedGame) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-dark)' }}>
        <div className="text-center max-w-lg px-6">
          <div className="text-6xl mb-4">🏆</div>
          <div className="text-neon-purple text-4xl font-black mb-2">ACID QUEST — COMPLÉTÉ !</div>
          <div className="text-gray-400 mb-6">Score final : {quizScore}/{QUIZ.length}</div>
          <div className="grid grid-cols-2 gap-3 mb-8 text-sm">
            {[
              { l: 'A', name: 'Atomicity', color: 'neon-green', desc: 'Tout ou Rien' },
              { l: 'C', name: 'Consistency', color: 'neon-blue', desc: 'Règles Maintenues' },
              { l: 'I', name: 'Isolation', color: 'neon-yellow', desc: 'Sans Interférence' },
              { l: 'D', name: 'Durability', color: 'neon-purple', desc: 'Persist Forever' },
            ].map(p => (
              <div key={p.l} className={`panel-${p.color === 'neon-green' ? 'green' : p.color === 'neon-blue' ? 'blue' : p.color === 'neon-yellow' ? 'yellow' : 'purple'} rounded-lg p-3`}
                style={{ background: 'var(--bg-card)' }}>
                <div className={`text-2xl font-black text-${p.color}`}>{p.l}</div>
                <div className="text-white text-xs font-bold">{p.name}</div>
                <div className="text-gray-500 text-xs">{p.desc}</div>
                <div className="text-neon-green text-xs mt-1">✓ Maîtrisé</div>
              </div>
            ))}
          </div>
          <Link href="/"><button className="btn-purple tracking-widest text-sm">← RETOUR AU LOBBY</button></Link>
        </div>
      </div>
    )
  }

  if (quizPhase) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--bg-dark)' }}>
        <div className="border-b border-gray-800 px-6 py-4 flex items-center gap-4">
          <Link href="/" className="text-gray-600 hover:text-gray-400 text-sm">← Lobby</Link>
          <span className="text-neon-purple font-black text-3xl">D</span>
          <div className="text-white font-bold">DURABILITY — Quiz Final</div>
        </div>
        <div className="max-w-xl mx-auto px-4 py-12">
          <div className="text-xs tracking-widest text-neon-purple mb-6 text-center">QUIZ FINAL — Question {quizIdx + 1}/{QUIZ.length}</div>
          <div className="panel-purple rounded-xl p-6 mb-4" style={{ background: 'var(--bg-card)' }}>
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
            <button className="btn-purple w-full py-3 tracking-widest text-xs" onClick={nextQuiz}>
              {quizIdx < QUIZ.length - 1 ? '→ QUESTION SUIVANTE' : '🏆 TERMINER ACID QUEST !'}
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
        <span className="text-neon-purple font-black text-3xl">D</span>
        <div>
          <div className="text-xs tracking-widest text-neon-purple">NIVEAU 4</div>
          <div className="text-white font-bold">DURABILITY — Persiste pour Toujours</div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Controls */}
          <div className="space-y-4">
            {/* Storage type selector */}
            <div className="panel-dim rounded-xl p-4" style={{ background: 'var(--bg-card)' }}>
              <div className="text-xs tracking-widest text-gray-600 mb-3">TYPE DE STOCKAGE</div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => { setStorageType('memory'); reset() }}
                  className={`py-3 rounded-lg border text-sm transition-all ${storageType === 'memory' ? 'panel-red text-neon-red' : 'panel-dim text-gray-500 hover:text-gray-300'}`}
                  style={{ background: storageType === 'memory' ? 'rgba(255,51,85,0.08)' : 'var(--bg-terminal)' }}>
                  <div className="text-2xl mb-1">💾</div>
                  <div className="font-bold text-xs">RAM (volatile)</div>
                  <div className="text-xs opacity-70">perdu au crash</div>
                </button>
                <button
                  onClick={() => { setStorageType('disk'); reset() }}
                  className={`py-3 rounded-lg border text-sm transition-all ${storageType === 'disk' ? 'panel-green text-neon-green' : 'panel-dim text-gray-500 hover:text-gray-300'}`}
                  style={{ background: storageType === 'disk' ? 'rgba(0,255,136,0.08)' : 'var(--bg-terminal)' }}>
                  <div className="text-2xl mb-1">📀</div>
                  <div className="font-bold text-xs">SQLite + WAL</div>
                  <div className="text-xs opacity-70">durable sur disque</div>
                </button>
              </div>
            </div>

            {/* Vault */}
            <div className={`vault ${crashed ? (lost ? 'panel-red' : recovered ? 'panel-green' : 'panel-dim') : committed ? (storageType === 'disk' ? 'panel-green' : 'panel-yellow') : 'panel-purple'}`}
              style={{ background: 'var(--bg-card)' }}>
              <div className="text-4xl mb-2">
                {crashed ? (lost ? '💀' : recovered ? '✅' : '💥') : committed ? '🔐' : '🏦'}
              </div>
              <div className="text-xs text-gray-500 mb-1 tracking-wider">BYTEBANK VAULT</div>
              <div className={`text-4xl font-black mb-2 ${lost ? 'text-neon-red' : recovered ? 'text-neon-green' : committed ? 'text-neon-green' : 'text-white'}`}>
                ${(vault?.balance ?? 50000).toLocaleString()}
              </div>
              <div className="text-xs">
                {!committed && !crashed && <span className="text-gray-500">Solde initial</span>}
                {committed && !crashed && <span className={storageType === 'disk' ? 'text-neon-green' : 'text-neon-yellow'}>✓ +$25,000 {storageType === 'disk' ? 'committé sur disque' : 'en mémoire seulement'}</span>}
                {crashed && lost && <span className="text-neon-red">❌ DONNÉES PERDUES — RAM effacée !</span>}
                {crashed && recovered && <span className="text-neon-green">✅ RÉCUPÉRÉ depuis le WAL !</span>}
              </div>
            </div>

            {/* Action buttons */}
            <div className="space-y-2">
              <button className="btn-purple w-full py-3 text-xs tracking-widest" disabled={loading || committed} onClick={deposit}>
                💰 DÉPOSER $25,000 {storageType === 'memory' ? '(EN RAM)' : '(SUR DISQUE)'}
              </button>
              <button className="btn-red w-full py-3 text-xs tracking-widest" disabled={loading || !committed || crashed} onClick={crash}>
                💥 SIMULER UN CRASH SERVEUR
              </button>
              <button className="btn-dim w-full py-2 text-xs" onClick={reset} disabled={loading}>
                🔄 RÉINITIALISER
              </button>
            </div>

            {/* WAL explanation */}
            <div className="panel-dim rounded-xl p-4 text-xs text-gray-600" style={{ background: 'var(--bg-terminal)' }}>
              <div className="text-gray-500 font-bold mb-2">Comment fonctionne le WAL ?</div>
              <div className="space-y-1">
                <div><span className="text-neon-cyan">1.</span> Transaction exécutée</div>
                <div><span className="text-neon-cyan">2.</span> Changements écrits dans le WAL (disque)</div>
                <div><span className="text-neon-cyan">3.</span> fsync() — garantit l&apos;écriture physique</div>
                <div><span className="text-neon-cyan">4.</span> COMMIT retourné au client</div>
                <div><span className="text-neon-cyan">5.</span> Si crash → le WAL est rejoué au redémarrage</div>
              </div>
            </div>

            {(memTested || diskTested) && (
              <div className="text-center">
                {!bothTested && !memTested && <div className="text-xs text-gray-600">Testez aussi le mode RAM pour comparer</div>}
                {!bothTested && !diskTested && <div className="text-xs text-gray-600">Testez aussi le mode Disque pour comparer</div>}
                {(bothTested || (memTested && diskTested) || (memTested || diskTested)) && (
                  <button className="btn-purple w-full py-3 tracking-widest text-xs mt-2" onClick={() => setQuizPhase(true)}>
                    → QUIZ FINAL ▶
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Terminal log */}
          <div>
            <div className="text-xs tracking-widest text-gray-600 mb-3">JOURNAL SYSTÈME</div>
            <div className="terminal" style={{ height: '520px' }} ref={logRef}>
              <div className="terminal-header">
                <div className="terminal-dot bg-neon-red" />
                <div className="terminal-dot bg-neon-yellow" />
                <div className="terminal-dot bg-neon-green" />
                <span className="text-gray-600 text-xs ml-2">bytebank@mainframe ~ durability_log</span>
              </div>
              <div className="p-2">
                {logs.length === 0 && (
                  <div className="p-2">
                    <div className="log-entry log-pending text-gray-600">Système prêt. <span className="animate-blink">█</span></div>
                    <div className="log-entry text-gray-700 mt-4">
                      Testez la différence entre :<br />
                      1. Stockage RAM → 💥 crash → données perdues<br />
                      2. SQLite WAL → 💥 crash → données récupérées<br />
                    </div>
                  </div>
                )}
                {logs.map(l => (
                  <div key={l.id} className={`log-entry ${statusColor(l.status)}`}>{l.msg}</div>
                ))}
              </div>
            </div>

            {/* Comparison table */}
            <div className="mt-4 panel-dim rounded-xl overflow-hidden" style={{ background: 'var(--bg-card)' }}>
              <div className="text-xs tracking-widest text-gray-600 px-4 py-2 border-b border-gray-800">
                COMPARAISON APRÈS CRASH
              </div>
              <div className="grid grid-cols-2 gap-0">
                <div className="p-3 border-r border-gray-800">
                  <div className="text-neon-red text-xs font-bold mb-2">💾 RAM (Non-durable)</div>
                  <div className="text-xs text-gray-600 space-y-1">
                    <div>• Rapide ✓</div>
                    <div>• Crash → tout perdu ✗</div>
                    <div>• Redémarrage → données effacées ✗</div>
                    <div>• Non-durable ✗</div>
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-neon-green text-xs font-bold mb-2">📀 SQLite WAL (Durable)</div>
                  <div className="text-xs text-gray-600 space-y-1">
                    <div>• Légèrement plus lent</div>
                    <div>• Crash → WAL replay ✓</div>
                    <div>• Redémarrage → données OK ✓</div>
                    <div>• DURABLE ✓</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
