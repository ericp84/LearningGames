'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'

type Log = { type: string; status: string; msg: string }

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
    opts: ['Oui, si elle est committée', 'Non, la RAM est volatile — les données disparaissent au crash/redémarrage', 'Cela dépend du type de RAM', 'Oui si le serveur est stable'],
    correct: 1,
    explain: 'La RAM est volatile : son contenu est effacé à chaque coupure de courant ou redémarrage. Pour la durabilité, les données doivent être persistées sur un support non-volatile (disque dur, SSD) via fsync().',
  },
]

const statusColor = (s: string) => {
  if (s === 'sql') return 'log-sql'
  if (s === 'success') return 'log-success'
  if (s === 'error') return 'log-error'
  if (s === 'warning') return 'log-warning'
  if (s === 'rollback') return 'log-rollback'
  return 'log-info'
}

export default function DurabilityPage() {
  const [balance, setBalance] = useState(50000)
  const [memoryBalance, setMemoryBalance] = useState<number | null>(null)
  const [logs, setLogs] = useState<Log[]>([])
  const [storageType, setStorageType] = useState<'memory' | 'disk'>('memory')
  const [committed, setCommitted] = useState(false)
  const [lost, setLost] = useState(false)
  const [recovered, setRecovered] = useState(false)
  const [loading, setLoading] = useState(false)
  const [quizPhase, setQuizPhase] = useState(false)
  const [quizIdx, setQuizIdx] = useState(0)
  const [quizAnswered, setQuizAnswered] = useState<number | null>(null)
  const [quizScore, setQuizScore] = useState(0)
  const [completedGame, setCompletedGame] = useState(false)
  const [memTested, setMemTested] = useState(false)
  const [diskTested, setDiskTested] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)

  const callApi = async (action: string) => {
    setLoading(true)
    const r = await fetch('/api/durability', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, storageType, balance, memoryBalance, amount: 25000 }),
    })
    const d = await r.json()
    if (action === 'reset') {
      setBalance(50000); setMemoryBalance(null); setLogs([])
      setCommitted(false); setLost(false); setRecovered(false)
    } else {
      if (d.balance !== undefined) setBalance(d.balance)
      if ('memoryBalance' in d) setMemoryBalance(d.memoryBalance)
      setLogs(prev => [...prev, ...d.logs])
      if (d.committed) setCommitted(true)
      if (d.lost) { setLost(true); setMemTested(true) }
      if (d.recovered) { setRecovered(true); setDiskTested(true) }
    }
    setLoading(false)
  }

  const handleQuiz = (idx: number) => {
    if (quizAnswered !== null) return
    setQuizAnswered(idx)
    if (idx === QUIZ[quizIdx].correct) setQuizScore(s => s + 1)
  }

  const nextQuiz = () => {
    if (quizIdx < QUIZ.length - 1) { setQuizIdx(q => q + 1); setQuizAnswered(null) }
    else {
      if (typeof window !== 'undefined') {
        const p = JSON.parse(localStorage.getItem('acid-progress') || '{}')
        localStorage.setItem('acid-progress', JSON.stringify({ ...p, durability: true }))
      }
      setCompletedGame(true)
    }
  }

  const displayBalance = storageType === 'memory' && memoryBalance !== null && committed && !lost
    ? memoryBalance
    : balance

  if (completedGame) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-dark)' }}>
        <div className="text-center max-w-lg px-6">
          <div className="text-6xl mb-4">🏆</div>
          <div className="text-neon-purple text-4xl font-black mb-2">ACID QUEST — COMPLÉTÉ !</div>
          <div className="text-gray-400 mb-6">Score final : {quizScore}/{QUIZ.length}</div>
          <div className="grid grid-cols-2 gap-3 mb-8 text-sm">
            {[
              { l: 'A', name: 'Atomicity', color: 'green', desc: 'Tout ou Rien' },
              { l: 'C', name: 'Consistency', color: 'blue', desc: 'Règles Maintenues' },
              { l: 'I', name: 'Isolation', color: 'yellow', desc: 'Sans Interférence' },
              { l: 'D', name: 'Durability', color: 'purple', desc: 'Persist Forever' },
            ].map(p => (
              <div key={p.l} className={`panel-${p.color} rounded-lg p-3`} style={{ background: 'var(--bg-card)' }}>
                <div className={`text-2xl font-black text-neon-${p.color}`}>{p.l}</div>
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
          <Link href="/" className="text-gray-600 text-sm">← Lobby</Link>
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
        <Link href="/" className="text-gray-600 text-sm">← Lobby</Link>
        <span className="text-neon-purple font-black text-3xl">D</span>
        <div>
          <div className="text-xs tracking-widest text-neon-purple">NIVEAU 4</div>
          <div className="text-white font-bold">DURABILITY — Persiste pour Toujours</div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="panel-dim rounded-xl p-4" style={{ background: 'var(--bg-card)' }}>
              <div className="text-xs tracking-widest text-gray-600 mb-3">TYPE DE STOCKAGE</div>
              <div className="grid grid-cols-2 gap-3">
                {(['memory', 'disk'] as const).map(type => (
                  <button key={type} onClick={() => { setStorageType(type); callApi('reset') }}
                    className={`py-3 rounded-lg border text-sm transition-all ${storageType === type ? (type === 'memory' ? 'panel-red text-neon-red' : 'panel-green text-neon-green') : 'panel-dim text-gray-500 hover:text-gray-300'}`}
                    style={{ background: storageType === type ? (type === 'memory' ? 'rgba(255,51,85,0.08)' : 'rgba(0,255,136,0.08)') : 'var(--bg-terminal)' }}>
                    <div className="text-2xl mb-1">{type === 'memory' ? '💾' : '📀'}</div>
                    <div className="font-bold text-xs">{type === 'memory' ? 'RAM (volatile)' : 'SQLite + WAL'}</div>
                    <div className="text-xs opacity-70">{type === 'memory' ? 'perdu au crash' : 'durable sur disque'}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className={`vault ${lost ? 'panel-red' : recovered ? 'panel-green' : committed ? (storageType === 'disk' ? 'panel-green' : 'panel-yellow') : 'panel-purple'}`}
              style={{ background: 'var(--bg-card)' }}>
              <div className="text-4xl mb-2">{lost ? '💀' : recovered ? '✅' : committed ? '🔐' : '🏦'}</div>
              <div className="text-xs text-gray-500 mb-1 tracking-wider">BYTEBANK VAULT</div>
              <div className={`text-4xl font-black mb-2 ${lost ? 'text-neon-red' : recovered ? 'text-neon-green' : committed ? 'text-neon-green' : 'text-white'}`}>
                ${displayBalance.toLocaleString()}
              </div>
              <div className="text-xs">
                {!committed && !lost && !recovered && <span className="text-gray-500">Solde initial</span>}
                {committed && !lost && !recovered && <span className={storageType === 'disk' ? 'text-neon-green' : 'text-neon-yellow'}>+$25,000 {storageType === 'disk' ? 'committé sur disque' : 'en mémoire seulement'}</span>}
                {lost && <span className="text-neon-red">❌ DONNÉES PERDUES — RAM effacée !</span>}
                {recovered && <span className="text-neon-green">✅ RÉCUPÉRÉ depuis le WAL !</span>}
              </div>
            </div>

            <div className="space-y-2">
              <button className="btn-purple w-full py-3 text-xs tracking-widest" disabled={loading || committed} onClick={() => callApi('deposit')}>
                💰 DÉPOSER $25,000 {storageType === 'memory' ? '(EN RAM)' : '(SUR DISQUE)'}
              </button>
              <button className="btn-red w-full py-3 text-xs tracking-widest" disabled={loading || !committed || lost || recovered} onClick={() => callApi('crash')}>
                💥 SIMULER UN CRASH SERVEUR
              </button>
              <button className="btn-dim w-full py-2 text-xs" onClick={() => callApi('reset')} disabled={loading}>
                🔄 RÉINITIALISER
              </button>
            </div>

            <div className="panel-dim rounded-xl p-4 text-xs text-gray-600" style={{ background: 'var(--bg-terminal)' }}>
              <div className="text-gray-500 font-bold mb-2">Comment fonctionne le WAL ?</div>
              {['Transaction exécutée', 'Changements écrits dans le WAL (disque)', 'fsync() — garantit l\'écriture physique', 'COMMIT retourné au client', 'Si crash → WAL rejoué au redémarrage'].map((s, i) => (
                <div key={i}><span className="text-neon-cyan">{i + 1}.</span> {s}</div>
              ))}
            </div>

            {(memTested || diskTested) && (
              <button className="btn-purple w-full py-3 tracking-widest text-xs" onClick={() => setQuizPhase(true)}>
                → QUIZ FINAL ▶
              </button>
            )}
          </div>

          <div>
            <div className="text-xs tracking-widest text-gray-600 mb-3">JOURNAL SYSTÈME</div>
            <div className="terminal" style={{ height: '380px' }} ref={logRef}>
              <div className="terminal-header">
                <div className="terminal-dot bg-neon-red" /><div className="terminal-dot bg-neon-yellow" /><div className="terminal-dot bg-neon-green" />
                <span className="text-gray-600 text-xs ml-2">bytebank@mainframe ~ durability_log</span>
              </div>
              <div className="p-2">
                {logs.length === 0 && (
                  <div className="p-2 text-gray-700 text-xs">
                    Testez la différence :<br /><br />
                    1. RAM → 💥 crash → données perdues<br />
                    2. SQLite WAL → 💥 crash → données récupérées
                  </div>
                )}
                {logs.map((l, i) => <div key={i} className={`log-entry ${statusColor(l.status)}`}>{l.msg}</div>)}
              </div>
            </div>

            <div className="mt-4 panel-dim rounded-xl overflow-hidden" style={{ background: 'var(--bg-card)' }}>
              <div className="text-xs tracking-widest text-gray-600 px-4 py-2 border-b border-gray-800">COMPARAISON APRÈS CRASH</div>
              <div className="grid grid-cols-2">
                <div className="p-3 border-r border-gray-800">
                  <div className="text-neon-red text-xs font-bold mb-2">💾 RAM (Non-durable)</div>
                  <div className="text-xs text-gray-600 space-y-1">
                    <div>• Rapide ✓</div><div>• Crash → tout perdu ✗</div><div>• Non-durable ✗</div>
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-neon-green text-xs font-bold mb-2">📀 SQLite WAL (Durable)</div>
                  <div className="text-xs text-gray-600 space-y-1">
                    <div>• Légèrement plus lent</div><div>• Crash → WAL replay ✓</div><div>• DURABLE ✓</div>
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
