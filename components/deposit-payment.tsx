"use client"

// Down payment screen: shows how much to pay, the GCash / RCBC QR codes, and a form
// for the payment reference. Used in the booking form (after picking a time) and on
// the /pay/[jobId] page linked from the "Pay your down payment" email.

import { useEffect, useState } from "react"
import { Check, Clock, Download, Upload } from "lucide-react"
import {
  CANCELLATION_POLICY,
  CONFIRMATION_PROMISE,
  DEPOSIT_PERCENT,
  PAYMENT_METHODS,
} from "@/lib/deposit"

export type DepositInfo = {
  jobId: string
  token: string
  jobNumber?: number | string | null
  totalAmount: number
  depositAmount: number
  holdExpiresIso: string | null
  serviceTitle?: string
  scheduleLabel?: string | null
  referenceSent?: boolean
  status?: string
}

const peso = (n: number) => `₱${Number(n || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 })}`

function useCountdown(iso: string | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  if (!iso) return null
  const ms = Date.parse(iso) - now
  if (!Number.isFinite(ms)) return null
  if (ms <= 0) return "0:00"
  const m = Math.floor(ms / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  return `${m}:${String(s).padStart(2, "0")}`
}

/** Shrinks a photo to a JPEG under ~1 MB before upload. */
async function compressImage(file: File): Promise<{ base64: string; contentType: string } | null> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL("image/jpeg", 0.82)
    return { base64: dataUrl.split(",")[1], contentType: "image/jpeg" }
  } catch {
    // Browser can't read it (e.g. HEIC on some phones): send as-is if small enough
    if (file.size > 3.5 * 1024 * 1024) return null
    const buf = await file.arrayBuffer()
    let binary = ""
    new Uint8Array(buf).forEach((b) => (binary += String.fromCharCode(b)))
    return { base64: btoa(binary), contentType: file.type || "image/jpeg" }
  }
}

export function DepositPayment({ info, onSubmitted }: { info: DepositInfo; onSubmitted?: () => void }) {
  const [methodId, setMethodId] = useState<string>(PAYMENT_METHODS[0].id)
  const [reference, setReference] = useState("")
  const [payerName, setPayerName] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState(Boolean(info.referenceSent))
  const countdown = useCountdown(done ? null : info.holdExpiresIso)
  const expired = !done && countdown === "0:00"
  const method = PAYMENT_METHODS.find((m) => m.id === methodId) ?? PAYMENT_METHODS[0]
  const balance = Math.max(info.totalAmount - info.depositAmount, 0)

  const canSubmit = reference.trim().length >= 4 && payerName.trim().length >= 2 && !submitting && !expired

  const submit = async () => {
    if (!canSubmit) return
    setSubmitting(true)
    setError("")
    try {
      let screenshot: { base64: string; contentType: string } | null = null
      if (file) {
        screenshot = await compressImage(file)
        if (!screenshot) throw new Error("That photo is too large. Please attach a smaller screenshot, or leave it out.")
      }
      const res = await fetch("/api/bookings/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: info.jobId,
          token: info.token,
          method: methodId,
          reference: reference.trim(),
          payerName: payerName.trim(),
          ...(screenshot ? { screenshot } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || "Couldn't send your reference. Please try again.")
      setDone(true)
      onSubmitted?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send your reference. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (info.status === "Booked") {
    return (
      <div className="space-y-4 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
          <Check className="w-10 h-10 text-green-600" />
        </div>
        <h3 className="text-2xl font-bold text-gray-900">You&apos;re booked!</h3>
        <p className="text-gray-500">We&apos;ve received your down payment and emailed your confirmation.</p>
      </div>
    )
  }

  if (done) {
    return (
      <div className="space-y-5 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
          <Check className="w-10 h-10 text-green-600" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-gray-900 mb-2">Payment received. We&apos;re checking it.</h3>
          <p className="text-gray-600">
            Your slot is held for you. {CONFIRMATION_PROMISE}{" "}You&apos;ll get a &quot;Booking Confirmed&quot; email as soon as
            it&apos;s checked.
          </p>
        </div>
        <div className="bg-gray-50 rounded-xl p-4 text-left space-y-2 text-sm">
          {info.serviceTitle && <Line label="Service" value={info.serviceTitle} />}
          {info.scheduleLabel && <Line label="Schedule" value={info.scheduleLabel} />}
          <Line label={`Down payment (${DEPOSIT_PERCENT}%)`} value={peso(info.depositAmount)} />
          <Line label="Balance to pay at the shop" value={peso(balance)} bold />
        </div>
        <p className="text-sm text-gray-400">Questions? Call or text 0917-376-3348</p>
      </div>
    )
  }

  if (expired || info.status === "Expired" || info.status === "Cancelled") {
    return (
      <div className="space-y-4 text-center">
        <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
          <Clock className="w-10 h-10 text-amber-600" />
        </div>
        <h3 className="text-2xl font-bold text-gray-900">The hold on this slot has ended</h3>
        <p className="text-gray-600">
          If you already paid, don&apos;t worry: call or text <strong>0917-376-3348</strong> with your reference number and
          we&apos;ll sort out your booking.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-gray-900">Pay {DEPOSIT_PERCENT}% to lock your slot</h3>
        <p className="text-sm text-gray-500">
          This service needs a down payment. Pay the amount below, then enter your reference number.
        </p>
      </div>

      <div className="rounded-xl border-2 border-[#D4A843]/40 bg-[#D4A843]/5 p-4 space-y-2 text-sm">
        {info.serviceTitle && <Line label="Service" value={info.serviceTitle} />}
        {info.scheduleLabel && <Line label="Schedule" value={info.scheduleLabel} />}
        <Line label="Total" value={peso(info.totalAmount)} />
        <div className="flex justify-between items-baseline border-t border-[#D4A843]/30 pt-2">
          <span className="font-bold text-gray-900">Down payment ({DEPOSIT_PERCENT}%)</span>
          <span className="text-2xl font-black text-[#D4A843]">{peso(info.depositAmount)}</span>
        </div>
        <Line label="Balance to pay at the shop" value={peso(balance)} />
      </div>

      {countdown && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
          <Clock className="w-4 h-4 shrink-0" />
          Slot held for {countdown}. Send your reference before then, or the slot is released.
        </p>
      )}

      {/* Payment method + QR */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Payment method">
          {PAYMENT_METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={methodId === m.id}
              onClick={() => setMethodId(m.id)}
              className={`rounded-xl border-2 px-3 py-3 text-sm font-bold transition-all ${
                methodId === m.id ? "border-[#D4A843] bg-[#D4A843]/10 text-gray-900" : "border-gray-200 text-gray-600 hover:border-gray-300"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-gray-200 p-4 text-center">
          <img src={method.qrImage} alt={`${method.label} QR code`} className="mx-auto w-full max-w-[240px] h-auto rounded-lg" />
          <p className="mt-3 font-bold text-gray-900">{method.accountName}</p>
          <p className="text-xs text-gray-500">{method.accountHint}</p>
          <a
            href={method.qrImage}
            download={`waynes-detailing-${method.id.toLowerCase().replace(/[^a-z]+/g, "-")}-qr.jpg`}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:border-[#D4A843]"
          >
            <Download className="w-3.5 h-3.5" /> Save QR image
          </a>
          <p className="mt-2 text-[11px] text-gray-400">On your phone? Save the QR, then use &quot;Upload QR&quot; in your GCash or bank app.</p>
        </div>
      </div>

      {/* Reference form */}
      <div className="space-y-3 pt-2 border-t border-gray-100">
        <h4 className="font-bold text-gray-900">After paying, enter your details</h4>
        <div>
          <label htmlFor="dp-ref" className="block text-xs font-bold text-gray-700 tracking-wider mb-1">
            REFERENCE NUMBER <span className="text-red-500">*</span>
          </label>
          <input
            id="dp-ref"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. 1234 567 891011"
            inputMode="text"
            autoComplete="off"
            maxLength={40}
            className="w-full px-4 py-3 border-2 border-[#D4A843] rounded-xl focus:outline-none text-gray-900 placeholder-gray-400 tracking-wider"
          />
          <p className="mt-1 text-[11px] text-gray-400">Shown on your {method.label} receipt as &quot;Ref No.&quot;</p>
        </div>
        <div>
          <label htmlFor="dp-name" className="block text-xs font-bold text-gray-700 tracking-wider mb-1">
            NAME ON THE ACCOUNT YOU PAID FROM <span className="text-red-500">*</span>
          </label>
          <input
            id="dp-name"
            value={payerName}
            onChange={(e) => setPayerName(e.target.value)}
            placeholder="e.g. Juan Dela Cruz"
            autoComplete="name"
            maxLength={80}
            className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-[#D4A843] text-gray-900 placeholder-gray-400"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-700 tracking-wider mb-1">SCREENSHOT OF RECEIPT (OPTIONAL)</label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 px-4 py-3 text-sm text-gray-600 hover:border-[#D4A843]">
            <Upload className="w-4 h-4" />
            <span className="truncate">{file ? file.name : "Attach a photo"}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="button"
          onClick={submit}
          disabled={!canSubmit}
          className={`w-full py-4 rounded-full font-bold text-lg transition-all ${
            canSubmit ? "bg-[#D4A843] hover:bg-[#D4A843]/90 text-gray-900" : "bg-gray-200 text-gray-400 cursor-not-allowed"
          }`}
        >
          {submitting ? "SENDING..." : "I'VE PAID, SEND REFERENCE →"}
        </button>
        <p className="text-xs text-gray-500">{CONFIRMATION_PROMISE}</p>
        <p className="text-xs text-gray-400">{CANCELLATION_POLICY}</p>
        <p className="text-xs text-gray-400">We&apos;ve also emailed you this page, so you can finish later from your inbox.</p>
      </div>
    </div>
  )
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-gray-500">{label}</span>
      <span className={`text-right ${bold ? "font-bold text-[#D4A843]" : "font-semibold text-gray-900"}`}>{value}</span>
    </div>
  )
}
