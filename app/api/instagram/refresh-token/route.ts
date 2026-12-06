import { NextResponse } from "next/server"
import { getInstagramTokens, INSTAGRAM_TOKEN_KEY } from "@/lib/instagram"
import { setSetting } from "@/lib/app-settings"

// Weekly Vercel cron (vercel.json). Instagram access tokens expire 60 days after they were
// last renewed, so this renews the current one and saves the result in Supabase (app_settings).
// Test it by hand: Vercel dashboard → Settings → Cron Jobs → Run.

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const authorized = Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const tokens = await getInstagramTokens()
  if (!tokens.length) {
    return NextResponse.json({ ok: false, error: "INSTAGRAM_ACCESS_TOKEN is not set" }, { status: 500 })
  }

  // Try the saved token first, then the one in the environment variable.
  let renewed: { access_token: string; expires_in?: number } | null = null
  for (const token of tokens) {
    const res = await fetch(
      `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`,
      { cache: "no-store" },
    )
    const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: unknown }
    if (res.ok && body.access_token) {
      renewed = { access_token: body.access_token, expires_in: body.expires_in }
      break
    }
    console.error("[instagram] token refresh failed", res.status, body.error)
  }

  if (!renewed) {
    return NextResponse.json({ ok: false, error: "Instagram refused the refresh" }, { status: 502 })
  }

  const body = renewed
  const saved = await setSetting(INSTAGRAM_TOKEN_KEY, body.access_token)
  const expiresInDays = Math.round((body.expires_in ?? 0) / 86400)

  return NextResponse.json({ ok: true, saved, expiresInDays })
}
