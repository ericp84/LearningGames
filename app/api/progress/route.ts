import { NextResponse } from 'next/server'

// Progress is tracked client-side via localStorage.
// This endpoint exists only as a fallback for SSR.
export async function GET() {
  return NextResponse.json({ atomicity: false, consistency: false, isolation: false, durability: false })
}
