import { NextResponse } from "next/server"
import { fetchInstagramVideos, type InstagramVideo } from "@/lib/instagram"
import { workVideos, postUrl } from "@/lib/work-videos"

// Every video/reel on the Wayne's Detailing Instagram, newest first, for the "See Our Work" carousel.
// Checked again at most once an hour, so a new post shows up within about an hour.
// If Instagram isn't connected yet (or is down), falls back to the videos listed in lib/work-videos.ts.

export const revalidate = 3600

export async function GET() {
  const live = await fetchInstagramVideos(revalidate).catch((error) => {
    console.error("[instagram] fetch failed", error)
    return null
  })

  const fallback: InstagramVideo[] = workVideos
    .filter((v) => v.platform === "instagram")
    .map((v) => ({ id: v.id, permalink: postUrl(v), thumbnail: null, caption: "", timestamp: "" }))

  const videos = live && live.length ? live : fallback

  return NextResponse.json(
    { source: live && live.length ? "instagram" : "saved", videos },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  )
}
