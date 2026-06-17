'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

type Progress = { atomicity: boolean; consistency: boolean; isolation: boolean; durability: boolean }

const LEVELS = [
  {
    key: 'atomicity' as const,
    letter: 'A',
    name: 'ATOMICITY',
    tagline: 'Tout ou Rien',
    desc: 'Une transaction doit réussir entièrement ou ne pas avoir lieu du tout. Pas de demi-mesure.',
    color: 'neon-green',
    borderClass: 'panel-green',
    btnClass: 'btn-green',
    icon: '⚡',
    unlocked: true,
  },
  {
    key: 'consistency' as const,
    letter: 'C',
    name: 'CONSISTENCY',
    tagline: 'Les Règles Tiennent',
    desc: 'La base de données doit rester dans un état valide avant et après chaque transaction.',
    color: 'neon-blue',
    borderClass: 'panel-blue',
    btnClass: 'btn-blue',
    icon: '⚖️',
    unlocked: false,
  },
  {
    key: 'isolation' as const,
    letter: 'I',
    name: 'ISOLATION',
    tagline: 'Pas d\'Interférence',
    desc: 'Les transactions concurrentes s\'exécutent comme si elles étaient seules.',
    color: 'neon-yellow',
    borderClass: 'panel-yellow',
    btnClass: 'btn-yellow',
    icon: '🔒',
    unlocked: false,
  },
  {
    key: 'durability' as const,
    letter: 'D',
    name: 'DURABILITY',
    tagline: 'Persiste pour Toujours',
    desc: 'Une transaction validée résiste aux crashes, coupures de courant et redémarrages.',
    color: 'neon-purple',
    borderClass: 'panel-purple',
    btnClass: 'btn-purple',
    icon: '💾',
    unlocked: false,
  },
]

export default function Home() {
  const [progress, setProgress] = useState<Progress>({ atomicity: false, consistency: false, isolation: false, durability: false })
  const [glitch, setGlitch] = useState(false)

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('acid-progress') || '{}')
      setProgress(p => ({ ...p, ...stored }))
    } catch { /* ignore */ }
    const id = setInterval(() => {
      setGlitch(true)
      setTimeout(() => setGlitch(false), 300)
    }, 4000)
    return () => clearInterval(id)
  }, [])

  const isUnlocked = (key: keyof Progress, idx: number) => {
    if (idx === 0) return true
    const keys: (keyof Progress)[] = ['atomicity', 'consistency', 'isolation', 'durability']
    return progress[keys[idx - 1]]
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-dark)' }}>
      {/* Header */}
      <div className="text-center pt-16 pb-8 px-4">
        <div className="mb-2 text-xs tracking-[0.4em] text-gray-500 uppercase">ByteBank Mainframe v4.2.1</div>

        <h1 className={`text-6xl font-black tracking-tight mb-2 ${glitch ? 'animate-glitch' : ''}`}
          style={{ letterSpacing: '-0.02em' }}>
          <span className="text-neon-green">A</span>
          <span className="text-neon-blue">C</span>
          <span className="text-neon-yellow">I</span>
          <span className="text-neon-purple">D</span>
          <span className="text-white ml-4">QUEST</span>
        </h1>

        <div className="text-gray-400 text-sm tracking-widest uppercase mb-6">
          Maîtrisez les Transactions de Base de Données
        </div>

        <div className="max-w-2xl mx-auto panel-dim rounded-lg p-4 text-sm text-gray-500 leading-relaxed"
          style={{ background: 'var(--bg-terminal)' }}>
          <span className="text-neon-green">$</span>{' '}
          <span className="text-gray-300">
            ALERTE CRITIQUE : ByteBank traite 10 millions de transactions par jour.
            Une corruption de données peut coûter des millions.
            Votre mission : maîtriser les 4 propriétés ACID pour protéger l&apos;intégrité du système.
          </span>
          <span className="text-neon-green animate-blink">█</span>
        </div>
      </div>

      {/* Level Grid */}
      <div className="max-w-5xl mx-auto px-6 pb-16 grid grid-cols-1 md:grid-cols-2 gap-6">
        {LEVELS.map((level, idx) => {
          const unlocked = isUnlocked(level.key, idx)
          const completed = progress[level.key]

          return (
            <div key={level.key}
              className={`rounded-xl p-6 transition-all duration-300 ${
                unlocked ? level.borderClass : 'panel-dim'
              } ${!unlocked ? 'opacity-50' : 'hover:scale-[1.01]'}`}
              style={{ background: 'var(--bg-card)' }}>

              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className={`level-badge text-${level.color} font-black`}
                    style={{ fontSize: '3rem', lineHeight: 1 }}>
                    {level.letter}
                  </div>
                  <div>
                    <div className={`text-xs tracking-[0.25em] text-${level.color} mb-1`}>
                      {level.icon} {level.name}
                    </div>
                    <div className="text-white font-bold text-lg">{level.tagline}</div>
                  </div>
                </div>
                <div className="text-right">
                  {completed ? (
                    <span className="text-neon-green text-xs border border-neon-green rounded px-2 py-1">
                      ✓ COMPLÉTÉ
                    </span>
                  ) : unlocked ? (
                    <span className="text-gray-500 text-xs">DISPONIBLE</span>
                  ) : (
                    <span className="text-gray-600 text-xs">🔒 VERROUILLÉ</span>
                  )}
                </div>
              </div>

              <p className="text-gray-400 text-sm mb-5 leading-relaxed">{level.desc}</p>

              {unlocked ? (
                <Link href={`/game/${level.key}`}>
                  <button className={`${level.btnClass} w-full text-center tracking-widest uppercase text-xs py-3`}>
                    {completed ? '▶ REJOUER' : '▶ COMMENCER'}
                  </button>
                </Link>
              ) : (
                <button className="btn-dim w-full tracking-widest uppercase text-xs py-3" disabled>
                  🔒 TERMINEZ LE NIVEAU PRÉCÉDENT
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* ACID legend bar */}
      <div className="border-t border-gray-800 py-6">
        <div className="max-w-5xl mx-auto px-6 flex flex-wrap justify-center gap-8 text-xs text-gray-600">
          <span><span className="text-neon-green">A</span>tomicity — Tout ou Rien</span>
          <span><span className="text-neon-blue">C</span>onsistency — Règles Maintenues</span>
          <span><span className="text-neon-yellow">I</span>solation — Sans Interférence</span>
          <span><span className="text-neon-purple">D</span>urability — Persiste Après Crash</span>
        </div>
      </div>
    </div>
  )
}
