// Shared HubSpot helpers used by /api/leads (early lead capture)
// and /api/bookings (confirmed Calendly booking -> deal).

type HubSpotContactInput = {
  customerName: string
  customerEmail: string
  customerPhone: string
  vehicle?: {
    make?: string
    model?: string
    year?: string
    type?: string
  }
  // Where the visitor came from (QR code, Facebook, ...), see lib/lead-source.ts
  leadSource?: {
    source?: string
    medium?: string
    campaign?: string
  } | null
  // The optional "send me reminders and promos" checkbox; undefined = not asked
  marketingConsent?: boolean
}

type HubSpotDealInput = HubSpotContactInput & {
  serviceTitle: string
  serviceTitles?: string[]
  addons: { name: string }[]
  totalAmount: number
  // ISO timestamp of the appointment start, if known
  appointmentStartIso?: string | null
}

const SERVICE_MAP: Record<string, string> = {
  "Essential Wash": "essential_wash",
  "Premium Wash": "premium_wash",
  "Bronze Pack": "bronze_pack",
  "Silver Pack": "silver_pack",
  "Gold Pack": "gold_pack",
  "Paint Correction": "paint_correction",
  "Diamond Ceramic": "diamond_ceramic",
  "Titanium Ceramic Shield": "titanium_ceramic_shield",
}

function getHeaders() {
  const token = process.env.HUBSPOT_ACCESS_TOKEN
  if (!token) return null
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  }
}

// Custom HubSpot properties for lead tracking. If they haven't been created in
// HubSpot yet, the write is retried without them so no lead is ever lost.
const TRACKING_KEYS = ["lead_source", "lead_medium", "lead_campaign"]

function trackingProperties(input: HubSpotContactInput): Record<string, string> {
  const src = input.leadSource
  if (!src?.source) return {}
  return {
    lead_source: String(src.source).slice(0, 100),
    lead_medium: String(src.medium || "").slice(0, 100),
    lead_campaign: String(src.campaign || "").slice(0, 100),
  }
}

// Custom contact properties for the booking form's consent checkbox:
//   marketing_consent       Single checkbox  ("true" / "false")
//   marketing_consent_date  Date picker      (YYYY-MM-DD, Manila date)
const CONSENT_KEYS = ["marketing_consent", "marketing_consent_date"]

function consentProperties(input: HubSpotContactInput): Record<string, string> {
  if (typeof input.marketingConsent !== "boolean") return {}
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
  return {
    marketing_consent: input.marketingConsent ? "true" : "false",
    marketing_consent_date: today,
  }
}

/**
 * Sends a create/update to HubSpot. If HubSpot says a custom property doesn't
 * exist yet, retries without the consent fields, then without the tracking
 * fields, so no lead is ever lost.
 */
async function hubspotWrite(
  url: string,
  method: "POST" | "PATCH",
  headers: Record<string, string>,
  properties: Record<string, string | number>,
) {
  let current = properties
  let res = await fetch(url, { method, headers, body: JSON.stringify({ properties: current }) })
  let data = await res.json().catch(() => ({}))
  for (const [label, keys] of [
    ["marketing_consent/marketing_consent_date", CONSENT_KEYS],
    ["lead_source/lead_medium/lead_campaign", TRACKING_KEYS],
  ] as const) {
    if (res.ok || !JSON.stringify(data).includes("PROPERTY_DOESNT_EXIST")) break
    if (!keys.some((k) => k in current)) continue
    console.warn(`⚠ HubSpot ${label} properties missing — saving without them`)
    current = Object.fromEntries(Object.entries(current).filter(([k]) => !(keys as readonly string[]).includes(k)))
    res = await fetch(url, { method, headers, body: JSON.stringify({ properties: current }) })
    data = await res.json().catch(() => ({}))
  }
  if (!res.ok) console.error("✗ HubSpot write failed:", res.status, JSON.stringify(data))
  return data as { id?: string }
}

function contactProperties(input: HubSpotContactInput) {
  const props: Record<string, string> = {
    firstname: input.customerName?.trim().split(" ")[0] || "",
    lastname: input.customerName?.trim().split(" ").slice(1).join(" ") || "",
    email: input.customerEmail,
    phone: input.customerPhone,
  }
  if (input.vehicle?.make) props.car_make = input.vehicle.make
  if (input.vehicle?.model) props.car_model = input.vehicle.model
  if (input.vehicle?.year) props.car_year = input.vehicle.year
  return { ...props, ...consentProperties(input) }
}

/**
 * Finds a contact by email and updates it, or creates a new one.
 * Returns the contact id, or null if HubSpot isn't configured / the call failed.
 */
export async function upsertHubSpotContact(input: HubSpotContactInput): Promise<string | null> {
  const headers = getHeaders()
  if (!headers || !input.customerEmail) return null

  try {
    const searchRes = await fetch("https://api.hubapi.com/crm/v3/objects/contacts/search", {
      method: "POST",
      headers,
      body: JSON.stringify({
        filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: input.customerEmail }] }],
        properties: ["email", "lead_source"],
      }),
    })
    const searchData = await searchRes.json()
    const existingId: string | undefined = searchData.results?.[0]?.id
    const existingSource: string | null | undefined = searchData.results?.[0]?.properties?.lead_source

    if (existingId) {
      // Keep the source that first brought this person in; only fill it if it's blank
      // (e.g. contacts created before tracking started).
      await hubspotWrite(
        `https://api.hubapi.com/crm/v3/objects/contacts/${existingId}`,
        "PATCH",
        headers,
        existingSource ? contactProperties(input) : { ...contactProperties(input), ...trackingProperties(input) },
      )
      return existingId
    }

    const contactData = await hubspotWrite("https://api.hubapi.com/crm/v3/objects/contacts", "POST", headers, {
      ...contactProperties(input),
      ...trackingProperties(input),
    })
    return contactData.id || null
  } catch (err) {
    console.error("HubSpot contact upsert failed:", err)
    return null
  }
}

/** Creates a deal for a confirmed booking and links it to the contact. */
export async function syncBookingToHubSpot(input: HubSpotDealInput) {
  const headers = getHeaders()
  if (!headers) return

  try {
    const contactId = await upsertHubSpotContact(input)

    // Add-ons-only bookings have no service, so the "service" field is left empty
    const isAddOnOnly = Array.isArray(input.serviceTitles) && input.serviceTitles.length === 0
    const firstService = input.serviceTitles?.[0] || input.serviceTitle
    const properties: Record<string, string | number> = {
      dealname: `${input.customerName} — ${input.serviceTitle}`,
      amount: input.totalAmount,
      dealstage: "appointmentscheduled",
      pipeline: "default",
      customer_name: input.customerName,
      customer_email: input.customerEmail,
      customer_phone: input.customerPhone,
      // HubSpot's "service" field holds one value, so it gets the first pick;
      // the deal name and "addons" field list everything.
      ...(isAddOnOnly
        ? {}
        : { service: SERVICE_MAP[firstService] || firstService.toLowerCase().replace(/ /g, "_") }),
      addons: [
        ...(input.serviceTitles && input.serviceTitles.length > 1 ? input.serviceTitles.slice(1) : []),
        ...input.addons.map((a) => a.name),
      ].join(", "),
      car_make: input.vehicle?.make || "",
      car_model: input.vehicle?.model || "",
      car_year: input.vehicle?.year || "",
      ...trackingProperties(input),
    }
    if (input.appointmentStartIso) {
      properties.closedate = input.appointmentStartIso
    }

    const dealData = await hubspotWrite("https://api.hubapi.com/crm/v3/objects/deals", "POST", headers, properties)

    if (contactId && dealData.id) {
      await fetch(
        `https://api.hubapi.com/crm/v3/objects/deals/${dealData.id}/associations/contacts/${contactId}/3`,
        { method: "PUT", headers },
      )
    }

    console.log("✓ HubSpot synced - deal:", dealData.id || JSON.stringify(dealData))
  } catch (err) {
    console.error("HubSpot sync failed:", err)
  }
}
