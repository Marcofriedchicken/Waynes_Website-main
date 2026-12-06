import { NextResponse } from "next/server"
import { getReviews } from "@/lib/google-reviews"

// Google rating + reviews (merged with lib/reviews-data.ts) for "What Our Clients Say" and the stats bar.
// Checked again every 6 hours, so a new Google review shows up the same day.

export const revalidate = 21600

export async function GET() {
  const payload = await getReviews(revalidate)
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" },
  })
}
