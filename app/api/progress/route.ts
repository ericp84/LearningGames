import { NextResponse } from 'next/server'
import { getAllProgress } from '@/lib/db'

export async function GET() {
  try {
    return NextResponse.json(getAllProgress())
  } catch {
    return NextResponse.json({ atomicity: false, consistency: false, isolation: false, durability: false })
  }
}
