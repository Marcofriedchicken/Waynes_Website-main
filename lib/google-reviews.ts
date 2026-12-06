// Live Google rating + reviews (with reviewers' photos) through the Google Places API (New).
//
// Env: GOOGLE_PLACES_API_KEY — a Google Cloud API key with "Places API (New)" enabled.
//      GOOGLE_PLACE_ID (optional) — the shop's Place ID; looked up by name and address if not set.
//
// Google gives at most 5 reviews per request (it chooses which). The photos come from the
// shop's Google listing: a photo is attached to a review when the same person posted both.

import { businessInfo } from "@/lib/site-info"
import { reviews as savedReviews, type Review } from "@/lib/reviews-data"

export type DisplayReview = {
  author: string
  authorUrl?: string
  avatar?: string
  rating: number
  text: string
  date: string
  time: number
  photos: string[]
  source: string
}

export type ReviewsPayload = {
  source: "google" | "saved"
  rating: number | null
  count: number | null
  reviewsUrl: string
  reviews: DisplayReview[]
}

type PlaceReview = {
  rating?: number
  text?: { text?: string }
  originalText?: { text?: string }
  publishTime?: string
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string }
}

type PlacePhoto = {
  name: string
  authorAttributions?: { displayName?: string; uri?: string }[]
}

type PlaceDetails = {
  rating?: number
  userRatingCount?: number
  reviews?: PlaceReview[]
  photos?: PlacePhoto[]
  googleMapsLinks?: { reviewsUri?: string }
}

const API = "https://places.googleapis.com/v1"
const MAX_PHOTOS_PER_REVIEW = 4

const norm = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ")

function monthYear(time: number) {
  return new Date(time).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "Asia/Manila" })
}

async function resolvePlaceId(key: string, revalidate: number): Promise<string | null> {
  if (process.env.GOOGLE_PLACE_ID) return process.env.GOOGLE_PLACE_ID
  const res = await fetch(`${API}/places:searchText`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id" },
    body: JSON.stringify({ textQuery: `${businessInfo.name}, ${businessInfo.fullAddress}` }),
    next: { revalidate },
  })
  if (!res.ok) {
    console.error("[google-reviews] place lookup failed", res.status, await res.text().catch(() => ""))
    return null
  }
  const body = (await res.json()) as { places?: { id: string }[] }
  return body.places?.[0]?.id ?? null
}

async function photoUrl(key: string, photoName: string, revalidate: number): Promise<string | null> {
  const res = await fetch(`${API}/${photoName}/media?maxWidthPx=1200&skipHttpRedirect=true`, {
    headers: { "X-Goog-Api-Key": key },
    next: { revalidate },
  })
  if (!res.ok) return null
  const body = (await res.json()) as { photoUri?: string }
  return body.photoUri ?? null
}

export function fromSaved(review: Review): DisplayReview {
  const parsed = Date.parse(`1 ${review.date}`)
  return {
    author: review.author_name,
    rating: review.rating,
    text: review.text,
    date: review.date,
    time: Number.isNaN(parsed) ? 0 : parsed,
    photos: review.photos ?? [],
    source: review.source,
  }
}

async function fetchGoogle(revalidate: number) {
  const key = process.env.GOOGLE_PLACES_API_KEY
  if (!key) return null

  const placeId = await resolvePlaceId(key, revalidate)
  if (!placeId) return null

  const res = await fetch(`${API}/places/${placeId}?languageCode=en`, {
    headers: {
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "rating,userRatingCount,reviews,photos,googleMapsLinks",
    },
    next: { revalidate },
  })
  if (!res.ok) {
    console.error("[google-reviews] details failed", res.status, await res.text().catch(() => ""))
    return null
  }
  const place = (await res.json()) as PlaceDetails

  const reviews: DisplayReview[] = await Promise.all(
    (place.reviews ?? []).map(async (r) => {
      const author = r.authorAttribution?.displayName ?? "Google user"
      const theirPhotos = (place.photos ?? [])
        .filter((p) => p.authorAttributions?.some((a) => a.displayName && norm(a.displayName) === norm(author)))
        .slice(0, MAX_PHOTOS_PER_REVIEW)
      const photos = (await Promise.all(theirPhotos.map((p) => photoUrl(key, p.name, revalidate)))).filter(
        (u): u is string => Boolean(u),
      )
      const time = r.publishTime ? Date.parse(r.publishTime) : 0
      return {
        author,
        authorUrl: r.authorAttribution?.uri,
        avatar: r.authorAttribution?.photoUri,
        rating: r.rating ?? 5,
        text: (r.originalText?.text ?? r.text?.text ?? "").trim(),
        date: time ? monthYear(time) : "",
        time,
        photos,
        source: "Google Review",
      }
    }),
  )

  return {
    rating: place.rating ?? null,
    count: place.userRatingCount ?? null,
    reviewsUrl: place.googleMapsLinks?.reviewsUri ?? null,
    reviews,
  }
}

/** Google's live reviews merged with the ones saved in lib/reviews-data.ts, newest first, no duplicates. */
export async function getReviews(revalidate: number): Promise<ReviewsPayload> {
  const google = await fetchGoogle(revalidate).catch((error) => {
    console.error("[google-reviews] fetch failed", error)
    return null
  })

  const byAuthor = new Map<string, DisplayReview>()
  for (const r of google?.reviews ?? []) {
    if (r.text) byAuthor.set(norm(r.author), r)
  }
  for (const saved of savedReviews.map(fromSaved)) {
    const existing = byAuthor.get(norm(saved.author))
    if (!existing) byAuthor.set(norm(saved.author), saved)
    else if (!existing.photos.length && saved.photos.length) existing.photos = saved.photos
  }

  return {
    source: google ? "google" : "saved",
    rating: google?.rating ?? null,
    count: google?.count ?? null,
    reviewsUrl: google?.reviewsUrl ?? businessInfo.googleReviewsUrl,
    reviews: [...byAuthor.values()].sort((a, b) => b.time - a.time),
  }
}
