"use client"

import { useEffect, useState } from "react"
import type { ReviewsPayload } from "@/lib/google-reviews"

// One shared request for the reviews section and the stats bar.
let pending: Promise<ReviewsPayload | null> | null = null

function load() {
  pending ??= fetch("/api/google-reviews")
    .then((res) => (res.ok ? (res.json() as Promise<ReviewsPayload>) : null))
    .catch(() => null)
  return pending
}

export function useReviews() {
  const [data, setData] = useState<ReviewsPayload | null>(null)
  useEffect(() => {
    let active = true
    load().then((payload) => active && setData(payload))
    return () => {
      active = false
    }
  }, [])
  return data
}
