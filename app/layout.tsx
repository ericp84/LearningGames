import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'ACID QUEST — Master Database Transactions',
  description: 'An interactive game to learn ACID database principles',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  )
}
