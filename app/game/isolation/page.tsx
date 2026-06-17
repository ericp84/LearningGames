'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

type Step = {
  tx: string; sql: string; type: string; note: string
  balance: { alice: number }
}
type Scenario = {
  title: string; problem: string; isolationLevel: string; steps: Step[]
}

const SCENARIOS = ['dirty-read', 'read-committed', 'serializable'] as const
type ScenarioKey = typeof SCENARIOS[number]

const LABELS: Record<ScenarioKey, { label: string; color: string; btn: string }> = {
  'dirty-read': { label: '💀 Lecture Sale', color: 'neon-red', btn: 'btn-red' },
  'read-committed': { label: '⚠️ Lecture Non-Répétable', color: 'neon-yellow', btn: 'btn-yellow' },
  'serializable': { label: '✅ Sérialisable (Solution)', color: 'neon-green', btn: 'btn-green' },
}

const QUIZ = [
  {
    q: 'Qu\'est-ce qu\'une "lecture sale" (dirty read) ?',
    opts: ['Lire des données corrompues par un virus', 'Lire des données non encore validées d\'une autre transaction', 'Lire la même donnée deux fois', 'Lire depuis un disque endommagé'],
    correct: 1,
    explain: 'Une lecture sale se produit quand une transaction lit des données modifiées par une autre transaction qui n\'a pas encore fait COMMIT. Si cette dernière fait ROLLBACK, les données lues n\'ont jamais existé !',
  },
  {
    q: 'Quel niveau d\'isolation empêche toutes les anomalies de concurrence ?',
    opts: ['READ UNCOMMITTED', 'READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE'],
    correct: 3,
    explain: 'SERIALIZABLE est le niveau d\'isolation le plus strict. Il garantit que les transactions s\'exécutent comme si elles étaient séquentielles, éliminant lectures sales, non-répétables et lectures fantômes.',
  },
  {
    q: 'Quel est le principal inconvénient d\'un niveau d\'isolation élevé ?',
    opts: ['Les données sont moins fiables', 'Les performances sont réduites (verrous, attentes)', 'Les transactions peuvent se perdre', 'Il n\'y a aucun inconvénient'],
    correct: 1,
    explain: 'Un niveau d\'isolation plus élevé nécessite plus de verrous et de coordination entre transactions, ce qui réduit la concurrence et les performances. C\'est le compromis classique : cohérence vs performance.',
  },
]

const TX_COLORS: Record<string, string> = {
  T1: 'text-neon-blue', T2: 'text-neon-yellow', SYS: 'text-neon-purple',
}

const TYPE_COLORS: Record<string, string> = {
  sql: 'text-neon-cyan', read: 'text-neon-green', write: 'text-neon-yellow',
  commit: 'text-neon-green', rollback: 'text-neon-purple', error: 'text-neon-red',
  'dirty-read': 'text-neon-red', warning: 'text-neon-yellow',
}

export default function IsolationPage() {
  const [currentScenario, setCurrentScenario] = useState<ScenarioKey>('dirty-read')
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [stepIdx, setStepIdx] = useState(-1)
  const [loading, setLoading] = useState(false)
  const [quizPhase, setQuizPhase] = useState(false)
  const [quizIdx, setQuizIdx] = useState(0)
  const [quizAnswered, setQuizAnswered] = useState<number | null>(null)
  const [quizScore, setQuizScore] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [seenScenarios, setSeenScenarios] = useState<Set<string>>(new Set())

  const loadScenario = async (key: ScenarioKey) => {
    setLoading(true)
    setStepIdx(-1)
    const r = await fetch('/api/isolation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'get-scenario', scenario: key }),
    })
    const d = await r.json()
    setScenario(d)
    setCurrentScenario(key)
    setLoading(false)
  }

  useEffect(() => { loadScenario('dirty-read') }, [])

  const nextStep = () => {
    if (!scenario) return
    const newIdx = stepIdx + 1
    setStepIdx(newIdx)
    if (newIdx === scenario.steps.length - 1) {
      setSeenScenarios(s => new Set([...s, currentScenario]))
    }
  }

  const handleScenarioChange = (key: ScenarioKey) => {
    loadScenario(key)
  }

  const handleQuiz = (idx: number) => {
    if (quizAnswered !== null) return
    setQuizAnswered(idx)
    if (idx === QUIZ[quizIdx].correct) setQuizScore(s => s + 1)
  }

  const nextQuiz = async () => {
    if (quizIdx < QUIZ.length - 1) { setQuizIdx(q => q + 1); setQuizAnswered(null) }
    else {
      await fetch('/api/isolation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }) })
      setCompleted(true)
    }
  }

  const currentStep = scenario && stepIdx >= 0 ? scenario.steps[stepIdx] : null
  const aliceBalance = currentStep ? currentStep.balance.alice : 1000
  const isFinished = scenario ? stepIdx === scenario.steps.length - 1 : false

  if (completed) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-dark)' }}>
        <div className="text-center max-w-md px-6">
          <div className="text-6xl mb-4">🔒</div>
          <div className="text-neon-yellow text-4xl font-black mb-2">NIVEAU COMPLÉTÉ !</div>
          <div className="text-gray-400 mb-2">Score : {quizScore}/{QUIZ.length} questions</div>
          <div className="text-gray-500 text-sm mb-8 panel-yellow rounded-lg p-4" style={{ background: 'var(--bg-card)' }}>
            <strong className="text-neon-yellow">Isolation maîtrisée.</strong> Vous comprenez maintenant les anomalies
            de concurrence (lectures sales, non-répétables) et comment les niveaux d&apos;isolation
            les préviennent, au prix d&apos;une certaine performance.
          </div>
          <Link href="/"><button className="btn-yellow tracking-widest text-sm">← RETOUR AU LOBBY</button></Link>
        </div>
      </div>
    )
  }

  if (quizPhase) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--bg-dark)' }}>
        <div className="border-b border-gray-800 px-6 py-4 flex items-center gap-4">
          <Link href="/" className="text-gray-600 hover:text-gray-400 text-sm">← Lobby</Link>
          <span className="text-neon-yellow font-black text-3xl">I</span>
          <div className="text-white font-bold">ISOLATION — Quiz</div>
        </div>
        <div className="max-w-xl mx-auto px-4 py-12">
          <div className="text-xs tracking-widest text-neon-yellow mb-6 text-center">QUIZ — Question {quizIdx + 1}/{QUIZ.length}</div>
          <div className="panel-yellow rounded-xl p-6 mb-4" style={{ background: 'var(--bg-card)' }}>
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
            <button className="btn-yellow w-full py-3 tracking-widest text-xs" onClick={nextQuiz}>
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
        <span className="text-neon-yellow font-black text-3xl">I</span>
        <div>
          <div className="text-xs tracking-widest text-neon-yellow">NIVEAU 3</div>
          <div className="text-white font-bold">ISOLATION — Sans Interférence</div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Scenario selector */}
        <div className="flex gap-3 mb-6 flex-wrap">
          {SCENARIOS.map(key => (
            <button key={key}
              onClick={() => handleScenarioChange(key)}
              className={`text-xs py-2 px-4 rounded transition-all ${currentScenario === key ? LABELS[key].btn : 'btn-dim'} ${seenScenarios.has(key) ? 'opacity-100' : ''}`}>
              {seenScenarios.has(key) ? '✓ ' : ''}{LABELS[key].label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Timeline */}
          <div>
            {scenario && (
              <div className="panel-dim rounded-xl overflow-hidden" style={{ background: 'var(--bg-card)' }}>
                <div className="border-b border-gray-800 px-4 py-3">
                  <div className={`text-xs font-bold text-${LABELS[currentScenario].color} mb-1`}>
                    {scenario.title}
                  </div>
                  <div className="text-gray-500 text-xs leading-relaxed">{scenario.problem}</div>
                  <div className={`mt-1 text-xs text-${LABELS[currentScenario].color}`}>
                    Niveau SQL : <strong>{scenario.isolationLevel}</strong>
                  </div>
                </div>

                {/* Two-column transaction timeline */}
                <div className="p-4">
                  <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
                    <div className="text-neon-blue text-center border-b border-blue-900 pb-1">TRANSACTION T1</div>
                    <div className="text-neon-yellow text-center border-b border-yellow-900 pb-1">TRANSACTION T2</div>
                  </div>

                  <div className="space-y-1">
                    {scenario.steps.map((step, i) => {
                      const isActive = i === stepIdx
                      const isPast = i < stepIdx
                      const isFuture = i > stepIdx
                      const isT1 = step.tx === 'T1'
                      const isSys = step.tx === 'SYS'

                      return (
                        <div key={i}
                          className={`grid grid-cols-2 gap-3 transition-all duration-300 ${isFuture ? 'opacity-20' : isPast ? 'opacity-50' : ''}`}>
                          {isSys ? (
                            <div className={`col-span-2 timeline-step ${isActive ? 'timeline-active' : ''} ${TYPE_COLORS[step.type] || 'text-gray-400'}`}>
                              <span className="text-neon-purple mr-2">SYS</span>
                              <span className="font-mono">{step.sql}</span>
                            </div>
                          ) : isT1 ? (
                            <>
                              <div className={`timeline-step ${isActive ? 'timeline-active' : ''} ${TYPE_COLORS[step.type] || 'text-gray-400'}`}>
                                <span className="font-mono text-xs">{step.sql}</span>
                              </div>
                              <div />
                            </>
                          ) : (
                            <>
                              <div />
                              <div className={`timeline-step ${isActive ? 'timeline-active' : ''} ${TYPE_COLORS[step.type] || 'text-gray-400'}`}>
                                <span className="font-mono text-xs">{step.sql}</span>
                              </div>
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="border-t border-gray-800 p-4 flex gap-3">
                  {stepIdx < (scenario.steps.length - 1) ? (
                    <button className={`${LABELS[currentScenario].btn} flex-1 py-2 text-xs`} onClick={nextStep} disabled={loading}>
                      ▶ ÉTAPE SUIVANTE ({stepIdx + 2}/{scenario.steps.length})
                    </button>
                  ) : (
                    <div className={`flex-1 text-center text-xs text-${LABELS[currentScenario].color} py-2`}>
                      ✓ Scénario terminé
                    </div>
                  )}
                  <button className="btn-dim px-4 py-2 text-xs" onClick={() => { setStepIdx(-1) }}>↺</button>
                </div>
              </div>
            )}
          </div>

          {/* Right: current step explanation + account state */}
          <div className="space-y-4">
            {/* Alice balance visual */}
            <div className="panel-dim rounded-xl p-4 text-center" style={{ background: 'var(--bg-card)' }}>
              <div className="text-xs text-gray-600 mb-2">COMPTE ALICE — ÉTAT VISIBLE</div>
              <div className="text-4xl font-black text-white mb-1">${aliceBalance.toLocaleString()}</div>
              {currentStep && (
                <div className={`text-xs ${TX_COLORS[currentStep.tx] || 'text-gray-500'}`}>
                  vu par {currentStep.tx}
                </div>
              )}
            </div>

            {/* Current step explanation */}
            {currentStep && (
              <div className={`panel-${currentStep.type === 'error' || currentStep.type === 'dirty-read' ? 'red' : currentStep.type === 'commit' ? 'green' : currentStep.type === 'rollback' ? 'purple' : 'dim'} rounded-xl p-4 animate-slide-up`}
                style={{ background: 'var(--bg-card)' }}>
                <div className={`text-xs font-bold mb-2 ${TX_COLORS[currentStep.tx] || 'text-gray-400'}`}>
                  {currentStep.tx} — Étape {stepIdx + 1}
                </div>
                <div className="font-mono text-xs text-neon-cyan bg-black bg-opacity-30 rounded p-2 mb-3">
                  {currentStep.sql}
                </div>
                <div className={`text-sm ${TYPE_COLORS[currentStep.type] || 'text-gray-300'} leading-relaxed`}>
                  {currentStep.note}
                </div>
              </div>
            )}

            {!currentStep && (
              <div className="panel-dim rounded-xl p-4 text-center text-gray-600 text-sm" style={{ background: 'var(--bg-card)' }}>
                Cliquez sur <strong>ÉTAPE SUIVANTE</strong> pour dérouler la simulation pas à pas
              </div>
            )}

            {/* Isolation levels explanation */}
            <div className="panel-dim rounded-xl p-4" style={{ background: 'var(--bg-card)' }}>
              <div className="text-xs tracking-widest text-gray-600 mb-3">NIVEAUX D&apos;ISOLATION SQL</div>
              <div className="space-y-1.5 text-xs">
                {[
                  { level: 'READ UNCOMMITTED', issues: 'lectures sales ✗', color: 'text-neon-red' },
                  { level: 'READ COMMITTED', issues: 'lectures non-répétables ✗', color: 'text-neon-yellow' },
                  { level: 'REPEATABLE READ', issues: 'lectures fantômes possibles', color: 'text-neon-blue' },
                  { level: 'SERIALIZABLE', issues: 'aucune anomalie ✓', color: 'text-neon-green' },
                ].map(l => (
                  <div key={l.level} className={`flex justify-between ${currentScenario === 'dirty-read' && l.level === 'READ UNCOMMITTED' ? 'opacity-100' : currentScenario === 'read-committed' && l.level === 'READ COMMITTED' ? 'opacity-100' : currentScenario === 'serializable' && l.level === 'SERIALIZABLE' ? 'opacity-100' : 'opacity-40'}`}>
                    <span className={l.color}>{l.level}</span>
                    <span className="text-gray-600">{l.issues}</span>
                  </div>
                ))}
              </div>
            </div>

            {seenScenarios.size >= 2 && (
              <button className="btn-yellow w-full py-3 tracking-widest text-xs" onClick={() => setQuizPhase(true)}>
                → PASSER AU QUIZ ▶
              </button>
            )}
            {seenScenarios.size < 2 && (
              <div className="text-center text-xs text-gray-600">
                Explorez {2 - seenScenarios.size} scénario(s) de plus pour débloquer le quiz
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
