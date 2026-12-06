import { createClient } from "@supabase/supabase-js"

// Server-only access to the private public.app_settings table
// (see supabase/migrations/20261205_app_settings.sql).

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false } })
}

export async function getSetting(key: string): Promise<string | null> {
  const client = adminClient()
  if (!client) return null
  const { data, error } = await client.from("app_settings").select("value").eq("key", key).maybeSingle()
  if (error) {
    console.error(`[app-settings] read ${key} failed`, error.message)
    return null
  }
  return (data as { value: string } | null)?.value ?? null
}

export async function setSetting(key: string, value: string): Promise<boolean> {
  const client = adminClient()
  if (!client) return false
  const { error } = await client
    .from("app_settings")
    .upsert({ key, value, updated_at: new Date().toISOString() } as never)
  if (error) {
    console.error(`[app-settings] write ${key} failed`, error.message)
    return false
  }
  return true
}
