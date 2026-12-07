"use client"

// Owners' "Review payment" page, opened from the "Deposit to check" email:
// /review/rec…?k=key. Shows the payment to look for, then one tap to confirm or cancel.

import { Suspense, useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { Check, X } from "lucide-react"

type Details = {
  jobId: string
  jobNumber: number | null
  status: string | { name?: string }
  confirmationSent: boolean
  customerName: string
  customerPhone: string
  customerEmail: string
  serviceTitle: string
  scheduleLabel: string
  totalAmount: number
  depositAmount: number
  depositPaid: number | null
  paymentMethod: string | { name?: string }
  paymentReference: string
  payerName: string
  screenshotUrl: string | null
}

const peso = (n: number) => `₱${Number(n || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 })}`
const nameOf = (v: string | { name?: string } | undefined) => (typeof v === "string" ? v : v?.name || "")

function ReviewContent() {
  const params = useParams<{ jobId: string }>()
  const key = useSearchParams().get("k") || ""
  const jobId = params?.jobId || ""
  const [d, setD] = useState<Details | null>(null)
  const [error, setError] = useState("")
  const [amount, setAmount] = useState("")
  const [busy, setBusy] = useState<"" | "confirm" | "cancel">("")
  const [confirmCancel, setConfirmCancel] = useState(false)

  useEffect(() => {
    fetch(`/api/bookings/review?jobId=${encodeURIComponent(jobId)}&k=${encodeURIComponent(key)}`, { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(data?.error || "Couldn't load this booking.")
        setD(data)
        setAmount(String(data.depositPaid ?? data.depositAmount ?? ""))
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't load this booking."))
  }, [jobId, key])

  const act = async (action: "confirm" | "cancel") => {
    setBusy(action)
    setError("")
    try {
      const r = await fetch("/api/bookings/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, k: key, action, depositPaid: Number(amount) }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data?.error || "Something went wrong.")
      setD(data)
      setConfirmCancel(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.")
    } finally {
      setBusy("")
    }
  }

  const status = d ? nameOf(d.status) : ""
  const method = d ? nameOf(d.paymentMethod) : ""

  return (
    <main className="min-h-screen bg-[#0a0a0a] px-4 py-10">
      <div className="mx-auto max-w-lg">
        <p className="mb-6 text-center text-xl font-black tracking-[0.14em] text-[#ED0407]">WAYNE&apos;S DETAILING</p>
        <div className="rounded-2xl bg-white p-6 shadow-2xl space-y-5 text-gray-900">
          {!d && !error && <div className="h-64 animate-pulse rounded-xl bg-gray-100" />}
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {d && (
            <>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#D4A843]">Review payment · Job #{d.jobNumber ?? "?"}</p>
                <h1 className="text-2xl font-black text-gray-900">{d.customerName}</h1>
                <p className="text-sm text-gray-500">
                  {d.serviceTitle} · {d.scheduleLabel}
                </p>
                <p className="text-sm text-gray-500">
                  {d.customerPhone} · {d.customerEmail}
                </p>
              </div>

              {status === "Booked" && d.confirmationSent ? (
                <div className="rounded-xl bg-green-50 p-4 text-green-800">
                  <p className="flex items-center gap-2 font-bold">
                    <Check className="w-5 h-5" /> Confirmed. The customer got their confirmation email.
                  </p>
                  <p className="mt-1 text-sm">Down payment received: {peso(d.depositPaid ?? d.depositAmount)} · Balance at the shop: {peso(d.totalAmount - (d.depositPaid ?? d.depositAmount))}</p>
                </div>
              ) : status === "Cancelled" ? (
                <div className="rounded-xl bg-gray-100 p-4 text-gray-700">
                  <p className="flex items-center gap-2 font-bold">
                    <X className="w-5 h-5" /> Cancelled. The slot is free again.
                  </p>
                  <p className="mt-1 text-sm">Remember to message the customer if you haven&apos;t.</p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border-2 border-[#D4A843] bg-[#D4A843]/5 p-4 space-y-1 text-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Look for this payment in your {method || "GCash / bank"} app</p>
                    <p className="text-2xl font-black text-gray-900 tracking-wider">{d.paymentReference || "No reference sent yet"}</p>
                    <p>
                      <span className="text-gray-500">Amount: </span>
                      <strong>{peso(d.depositAmount)}</strong>
                    </p>
                    <p>
                      <span className="text-gray-500">From: </span>
                      <strong>{d.payerName || "—"}</strong>
                    </p>
                    {d.screenshotUrl && (
                      <a href={d.screenshotUrl} target="_blank" rel="noreferrer" className="inline-block pt-1 font-semibold text-[#b08a2e] underline">
                        View their screenshot
                      </a>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">Only confirm once you see the money in your app. Don&apos;t go by the screenshot alone.</p>

                  <div>
                    <label htmlFor="amt" className="block text-xs font-bold tracking-wider text-gray-700 mb-1">
                      AMOUNT YOU RECEIVED (₱)
                    </label>
                    <input
                      id="amt"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                      className="w-full rounded-xl border-2 border-gray-200 px-4 py-3 text-lg text-gray-900 focus:border-[#D4A843] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(busy) || !(Number(amount) > 0)}
                    onClick={() => act("confirm")}
                    className="w-full rounded-full bg-green-600 py-4 text-lg font-bold text-white hover:bg-green-700 disabled:bg-gray-200 disabled:text-gray-400"
                  >
                    {busy === "confirm" ? "CONFIRMING..." : "✓ PAYMENT FOUND – CONFIRM BOOKING"}
                  </button>
                  <p className="-mt-2 text-center text-xs text-gray-500">Sends the customer their &quot;Booking Confirmed&quot; email.</p>

                  {!confirmCancel ? (
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => setConfirmCancel(true)}
                      className="w-full rounded-full border-2 border-gray-300 py-3 font-bold text-gray-700 hover:border-red-400 hover:text-red-600"
                    >
                      Can&apos;t find it – cancel &amp; free the slot
                    </button>
                  ) : (
                    <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4 space-y-3">
                      <p className="text-sm text-red-800">
                        Cancel this booking and free the slot? Message the customer first if you think they paid. No email is sent to
                        them automatically.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => act("cancel")}
                          disabled={Boolean(busy)}
                          className="flex-1 rounded-full bg-red-600 py-3 font-bold text-white hover:bg-red-700"
                        >
                          {busy === "cancel" ? "CANCELLING..." : "Yes, cancel"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancel(false)}
                          className="flex-1 rounded-full border-2 border-gray-300 py-3 font-bold text-gray-700"
                        >
                          Keep it
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  )
}

export default function ReviewPage() {
  return (
    <Suspense fallback={null}>
      <ReviewContent />
    </Suspense>
  )
}
