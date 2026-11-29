// Remembers where a visitor came from (QR code, Facebook ad, Google, ...)
// so the lead and booking can be tagged with it in HubSpot and Airtable.
//
// Tag every link you share, e.g. the QR code:
//   https://waynesdetailing.vercel.app/?utm_source=qr&utm_medium=flyer&utm_campaign=december_promo

export type LeadSource = {
  source: string
  medium: string
  campaign: string
  referrer: string
  landingPage: string
}

const STORAGE_KEY = "wd_lead_source"

function read(): LeadSource | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as LeadSource) : null
  } catch {
    return null
  }
}

function write(value: LeadSource) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Storage can be blocked (private mode, in-app browsers); tracking is best-effort.
  }
}

function referrerHost(): string {
  try {
    if (!document.referrer) return ""
    const host = new URL(document.referrer).hostname.replace(/^www\./, "")
    return host === window.location.hostname ? "" : host
  } catch {
    return ""
  }
}

/** Call once on page load. A tagged link always wins over what was saved before. */
export function captureLeadSource() {
  if (typeof window === "undefined") return
  const params = new URLSearchParams(window.location.search)
  const source = params.get("utm_source") || ""
  const referrer = referrerHost()

  if (source) {
    write({
      source: source.toLowerCase(),
      medium: (params.get("utm_medium") || "").toLowerCase(),
      campaign: (params.get("utm_campaign") || "").toLowerCase(),
      referrer,
      landingPage: window.location.pathname + window.location.search,
    })
    return
  }

  // Untagged visit: keep an earlier tagged source, otherwise record the referrer.
  if (!read()) {
    write({
      source: referrer || "direct",
      medium: referrer ? "referral" : "",
      campaign: "",
      referrer,
      landingPage: window.location.pathname,
    })
  }
}

export function getLeadSource(): LeadSource | null {
  if (typeof window === "undefined") return null
  return read()
}
