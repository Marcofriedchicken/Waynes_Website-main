// Pulls every video/reel from the Wayne's Detailing Instagram (a Business or Creator account)
// through the official Instagram API with Instagram Login.
//
// Env: INSTAGRAM_ACCESS_TOKEN — a long-lived Instagram User access token (lasts 60 days).
//      /api/instagram/refresh-token (a weekly Vercel cron) renews it and saves the renewed
//      token in Supabase (app_settings), which is used from then on.

import { getSetting } from "@/lib/app-settings"
import type { InstagramVideo } from "@/lib/instagram-shared"

export type { InstagramVideo }

export const INSTAGRAM_TOKEN_KEY = "instagram_access_token"

/** The renewed token saved by the cron first, then the one in INSTAGRAM_ACCESS_TOKEN (e.g. a freshly pasted one). */
export async function getInstagramTokens(): Promise<string[]> {
  const tokens = [await getSetting(INSTAGRAM_TOKEN_KEY), process.env.INSTAGRAM_ACCESS_TOKEN]
  return [...new Set(tokens.filter((t): t is string => Boolean(t)))]
}

type MediaItem = {
  id: string
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM"
  permalink: string
  thumbnail_url?: string
  caption?: string
  timestamp: string
}

const FIELDS = "id,media_type,permalink,thumbnail_url,caption,timestamp"
const MAX_PAGES = 10 // up to 500 posts, far more than the account has

export async function fetchInstagramVideos(revalidateSeconds: number): Promise<InstagramVideo[] | null> {
  for (const token of await getInstagramTokens()) {
    const videos = await fetchWithToken(token, revalidateSeconds)
    if (videos) return videos
  }
  return null
}

async function fetchWithToken(token: string, revalidateSeconds: number): Promise<InstagramVideo[] | null> {
  const videos: InstagramVideo[] = []
  let url: string | null =
    `https://graph.instagram.com/me/media?fields=${FIELDS}&limit=50&access_token=${encodeURIComponent(token)}`

  for (let page = 0; url && page < MAX_PAGES; page++) {
    const res: Response = await fetch(url, { next: { revalidate: revalidateSeconds } })
    if (!res.ok) {
      console.error("[instagram] media request failed", res.status, await res.text().catch(() => ""))
      return videos.length ? videos : null
    }
    const body = (await res.json()) as { data?: MediaItem[]; paging?: { next?: string } }
    for (const item of body.data ?? []) {
      if (item.media_type !== "VIDEO") continue
      videos.push({
        id: item.id,
        permalink: item.permalink,
        thumbnail: item.thumbnail_url ?? null,
        caption: (item.caption ?? "").trim(),
        timestamp: item.timestamp,
      })
    }
    url = body.paging?.next ?? null
  }

  return videos
}
