import { NextResponse } from "next/server"
import { upsertHubSpotContact } from "@/lib/hubspot"
import { upsertAirtableLead } from "@/lib/airtable"
import { normalizeReferralCode } from "@/lib/referral-code"

// Called when the customer finishes the details steps, before they pick a
// time. Also copies them into Airtable (Leads table) for dashboards. Saves them as a HubSpot contact so the lead isn't lost
// if they close the calendar without booking.
export async function POST(request: Request) {
  try {
    const body = await request.json()
    if (!body?.customerEmail || !body?.customerPhone) {
      return NextResponse.json({ error: "Missing email or phone." }, { status: 400 })
    }

    const lead = {
      customerName: String(body.customerName || ""),
      customerEmail: String(body.customerEmail),
      customerPhone: String(body.customerPhone),
      vehicle: body.vehicle,
      leadSource: body.leadSource && typeof body.leadSource === "object" ? body.leadSource : null,
      referralCode: normalizeReferralCode(body.referralCode),
    }
    const [contactId] = await Promise.all([
      upsertHubSpotContact(lead),
      upsertAirtableLead({ ...lead, status: "Lead" }),
    ])

    return NextResponse.json({ ok: true, synced: Boolean(contactId) })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save lead."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
