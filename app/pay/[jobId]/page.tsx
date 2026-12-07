"use client"

// Payment page linked from the "Pay your down payment" email: /pay/rec…?t=token

import { Suspense, useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { DepositPayment, type DepositInfo } from "@/components/deposit-payment"

function PayContent() {
  const params = useParams<{ jobId: string }>()
  const search = useSearchParams()
  const jobId = params?.jobId || ""
  const token = search.get("t") || ""
  const [info, setInfo] = useState<DepositInfo | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    fetch(`/api/bookings/deposit?jobId=${encodeURIComponent(jobId)}&t=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data?.error || "We couldn't load this booking.")
        if (!cancelled) setInfo({ ...data, token })
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "We couldn't load this booking."))
    return () => {
      cancelled = true
    }
  }, [jobId, token])

  return (
    <main className="min-h-screen bg-[#0a0a0a] px-4 py-10">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 text-center">
          <a href="/" className="inline-block">
            <p className="text-xl font-black tracking-[0.14em] text-[#ED0407]">WAYNE&apos;S DETAILING</p>
            <p className="text-xs tracking-[0.2em] text-gray-300">GET IT DONE</p>
          </a>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-2xl text-gray-900">
          {error ? (
            <div className="space-y-3 text-center">
              <h1 className="text-xl font-bold text-gray-900">Something&apos;s not right</h1>
              <p className="text-gray-600">{error}</p>
              <p className="text-sm text-gray-500">Call or text 0917-376-3348 and we&apos;ll help.</p>
            </div>
          ) : !info ? (
            <div className="space-y-3">
              <div className="h-6 w-2/3 animate-pulse rounded bg-gray-100" />
              <div className="h-32 animate-pulse rounded-xl bg-gray-100" />
              <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
            </div>
          ) : (
            <DepositPayment info={info} />
          )}
        </div>
      </div>
    </main>
  )
}

export default function PayPage() {
  return (
    <Suspense fallback={null}>
      <PayContent />
    </Suspense>
  )
}
