"use client"

import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react"
import { addDays, BOOKING_WINDOW_DAYS, formatDateLong, formatTime12, Row, vehicleMakes, yearRange } from "./booking-modal"
import { getLeadSource } from "@/lib/lead-source"
import {
  manilaToday,
  PPF_DROPOFF_TIME,
  PPF_DURATION_LABEL,
  PPF_PACKAGES,
  PPF_PHONE,
  PPF_SIZES,
  ppfPrice,
  type PpfSize,
} from "@/lib/ppf"

// 1-3 are the visible steps; 4 is the "you're booked" screen
type Step = 1 | 2 | 3 | 4

const stepTitles: Record<Step, { title: string; subtitle: string }> = {
  1: { title: "BOOK YOUR PPF INSTALL", subtitle: "Contact Info" },
  2: { title: "VEHICLE & PPF PACKAGE", subtitle: "Choose Package" },
  3: { title: "PICK A DATE", subtitle: "Schedule" },
  4: { title: "YOU'RE BOOKED", subtitle: "Complete" },
}

type DayStatus = "loading" | "open" | "full" | "error"

const peso = (n: number) => `₱${n.toLocaleString()}`

export function PpfBookingModal({ initialPackageId, onClose }: { initialPackageId: string; onClose: () => void }) {
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [packageId, setPackageId] = useState(initialPackageId)
  const [make, setMake] = useState("")
  const [model, setModel] = useState("")
  const [year, setYear] = useState("")
  const [size, setSize] = useState<PpfSize | null>(null)
  const [date, setDate] = useState("")
  const [dayStatus, setDayStatus] = useState<DayStatus>("loading")
  const [pricedServices, setPricedServices] = useState<any[] | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [notice, setNotice] = useState("")
  const dateStripRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)

  const pkg = PPF_PACKAGES.find((p) => p.id === packageId) ?? PPF_PACKAGES[0]
  const sizeRow = PPF_SIZES.find((s) => s.size === size)
  const total = size ? ppfPrice(pkg, size, pricedServices) : 0
  const vehicle = { make, model, year, type: sizeRow ? `${sizeRow.size}: ${sizeRow.vehicles}` : "" }

  // No same-day PPF bookings, so dates start tomorrow
  const tomorrow = addDays(manilaToday(), 1)
  const dates = Array.from({ length: BOOKING_WINDOW_DAYS }, (_, i) => addDays(tomorrow, i))

  useEffect(() => {
    document.body.style.overflow = "hidden"
    fetch("/api/pricing")
      .then((res) => res.json())
      .then((data) => setPricedServices(data.services ?? null))
      .catch((err) => console.error("Failed to load pricing data:", err))
    return () => {
      document.body.style.overflow = "unset"
    }
  }, [])

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" })
    if (step === 3) setDate((d) => d || tomorrow)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  // Check the picked day still has a free bay
  useEffect(() => {
    if (step !== 3 || !date) return
    let cancelled = false
    setDayStatus("loading")
    setSubmitError("")
    fetch(`/api/availability?${new URLSearchParams({ date, serviceTitles: pkg.title })}`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error)
        // Plain "HH:MM" strings are returned when the calendar can't be reached
        const slot = (data.slots || []).find((s: any) => (s.time ?? s) === PPF_DROPOFF_TIME)
        if (!cancelled) setDayStatus(typeof slot === "string" || slot?.available ? "open" : "full")
      })
      .catch(() => !cancelled && setDayStatus("error"))
    return () => {
      cancelled = true
    }
  }, [step, date, pkg.title])

  const canProceed =
    step === 1
      ? phone.trim().length >= 10 && name.trim().length >= 2 && /\S+@\S+\.\S+/.test(email.trim())
      : step === 2
        ? make !== "" && make !== "Select make" && size !== null
        : dayStatus === "open" && !isSubmitting

  const customer = { customerName: name.trim(), customerEmail: email.trim(), customerPhone: phone.trim() }

  const handleContinue = () => {
    if (!canProceed) return
    // Save the lead right away so nobody is lost if they leave before booking
    fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...customer, leadSource: getLeadSource(), ...(step === 2 ? { vehicle } : {}) }),
    }).catch((err) => console.error("Lead capture failed:", err))
    setStep((s) => (s + 1) as Step)
  }

  const handleConfirm = async () => {
    if (!canProceed) return
    setIsSubmitting(true)
    setSubmitError("")
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...customer,
          serviceTitle: pkg.title,
          serviceTitles: [pkg.title],
          serviceBasePrice: total,
          totalAmount: total,
          vehicle,
          addons: [],
          appointmentDate: date,
          appointmentTime: PPF_DROPOFF_TIME,
          overnight: false,
          leadSource: getLeadSource(),
        }),
      })
      const result = await res.json().catch(() => null)
      if (!res.ok) throw new Error(result?.error || "Couldn't book this date. Please pick another.")
      if (result?.emailSent === false) {
        setNotice("You're booked. Your confirmation email may take a little longer to arrive.")
      }
      setStep(4)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Couldn't book this date. Please pick another.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputClass =
    "w-full px-4 py-4 text-lg border-2 border-[#D4A843] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4A843]/50 text-gray-900 placeholder-gray-400"
  const smallInputClass =
    "w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-[#D4A843] text-gray-900 bg-white placeholder-gray-400"
  const labelClass = "block text-xs font-bold text-gray-700 tracking-wider mb-2"
  const required = <span className="text-red-500">*</span>

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Book a PPF install">
      <motion.div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      />
      <motion.div
        ref={contentRef}
        className="relative max-h-[92vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-2xl"
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 border-b border-gray-100 bg-white p-6 pb-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xl font-black text-gray-900">{stepTitles[step].title}</h2>
            <button onClick={onClose} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200">
              <X className="h-5 w-5 text-gray-600" />
            </button>
          </div>
          {step < 4 && (
            <>
              <p className="text-sm text-gray-500">
                Step {step} of 3 — {stepTitles[step].subtitle}
              </p>
              <div className="mt-4 flex gap-2">
                {[1, 2, 3].map((s) => (
                  <div key={s} className={`h-1.5 flex-1 rounded-full transition-colors ${s <= step ? "bg-[#D4A843]" : "bg-gray-200"}`} />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="p-6">
          {/* Step 1: Contact details */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="rounded-lg border-2 border-[#D4A843]/30 bg-[#D4A843]/5 p-3">
                <p className="font-bold text-gray-900">{pkg.name}</p>
                <p className="text-sm text-gray-600">
                  {pkg.brand} {pkg.thickness} · full body
                </p>
              </div>
              <div>
                <label htmlFor="ppf-name" className="mb-2 block text-sm font-semibold text-gray-700">Name {required}</label>
                <input id="ppf-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" autoComplete="name" className={inputClass} />
              </div>
              <div>
                <label htmlFor="ppf-email" className="mb-2 block text-sm font-semibold text-gray-700">Email {required}</label>
                <input id="ppf-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" autoComplete="email" className={inputClass} />
              </div>
              <div>
                <label htmlFor="ppf-phone" className="mb-2 block text-sm font-semibold text-gray-700">Phone Number {required}</label>
                <input id="ppf-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0917 000 0000" autoComplete="tel" className={inputClass} />
              </div>
              <p className="text-center text-xs text-gray-500">By continuing you agree to receive texts & calls about our services.</p>
            </div>
          )}

          {/* Step 2: Vehicle, size, package */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-4">
                <h3 className="text-lg font-bold text-gray-900">Your vehicle</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ppf-make" className={labelClass}>MAKE {required}</label>
                    <select id="ppf-make" value={make} onChange={(e) => setMake(e.target.value)} className={`${smallInputClass} cursor-pointer border-[#D4A843]`}>
                      {vehicleMakes.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ppf-year" className={labelClass}>YEAR</label>
                    <select id="ppf-year" value={year} onChange={(e) => setYear(e.target.value)} className={`${smallInputClass} cursor-pointer`}>
                      <option value="">Select year</option>
                      {yearRange.map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="ppf-model" className={labelClass}>MODEL</label>
                  <input id="ppf-model" type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. Vios (optional)" className={smallInputClass} />
                </div>
                <div>
                  <p className={labelClass}>VEHICLE SIZE {required}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {PPF_SIZES.map((s) => (
                      <button
                        key={s.size}
                        type="button"
                        onClick={() => setSize(s.size)}
                        aria-pressed={size === s.size}
                        className={`rounded-xl border-2 p-3 text-center transition-all ${
                          size === s.size ? "border-[#D4A843] bg-[#D4A843]/10" : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <span className="block text-sm font-bold text-gray-900">{s.size}</span>
                        <span className="block text-[11px] leading-snug text-gray-600">{s.vehicles}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-gray-100 pt-6">
                <h3 className="text-lg font-bold text-gray-900">PPF package</h3>
                {PPF_PACKAGES.map((p) => {
                  const on = p.id === packageId
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPackageId(p.id)}
                      aria-pressed={on}
                      className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                        on ? "border-[#D4A843] bg-[#D4A843]/5" : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <span className="flex h-11 w-20 shrink-0 items-center justify-center rounded-lg bg-[#111111] px-2">
                        <img src={p.logo} alt={p.brand} className="max-h-6 w-full object-contain" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-gray-900">{p.name}</span>
                        <span className="block text-sm text-gray-600">
                          {p.thickness} · {size ? "" : "from "}
                          <span className="font-bold text-gray-900">{peso(ppfPrice(p, size ?? "Small", pricedServices))}</span>
                        </span>
                      </span>
                      {on && <Check className="h-5 w-5 shrink-0 text-[#D4A843]" />}
                    </button>
                  )
                })}
                <p className="text-sm text-gray-600">
                  Full-body installs only. For partial coverage or special requests, call{" "}
                  <a href={`tel:${PPF_PHONE.replace(/-/g, "")}`} className="font-semibold text-gray-900 underline">{PPF_PHONE}</a>.
                </p>
              </div>
            </div>
          )}

          {/* Step 3: Drop-off date */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="rounded-lg border-2 border-[#D4A843]/30 bg-[#D4A843]/5 p-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-bold text-gray-900">{pkg.title}</p>
                  <span className="font-bold text-gray-900">{peso(total)}</span>
                </div>
                <p className="mt-1 text-sm text-gray-600">{size} vehicle · {PPF_DURATION_LABEL}</p>
              </div>
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-gray-900">Pick a date</h3>
                  <div className="flex gap-2">
                    {[-1, 1].map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => dateStripRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" })}
                        aria-label={dir < 0 ? "Earlier dates" : "Later dates"}
                        className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-gray-200 text-gray-700 hover:border-[#D4A843]"
                      >
                        {dir < 0 ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </button>
                    ))}
                  </div>
                </div>
                <div ref={dateStripRef} className="flex snap-x gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]">
                  {dates.map((d) => {
                    const dt = new Date(`${d}T12:00:00Z`)
                    const on = d === date
                    const sub = `text-xs font-semibold uppercase ${on ? "text-gray-900" : "text-gray-500"}`
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDate(d)}
                        aria-pressed={on}
                        aria-label={formatDateLong(d)}
                        className={`w-[68px] shrink-0 snap-start rounded-2xl border-2 py-3 text-center text-gray-900 transition-all ${
                          on ? "border-[#D4A843] bg-[#D4A843]" : "border-gray-200 bg-white hover:border-[#D4A843]/60"
                        }`}
                      >
                        <div className={sub}>{dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</div>
                        <div className="text-2xl font-black leading-tight">{dt.getUTCDate()}</div>
                        <div className={sub}>{dt.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</div>
                      </button>
                    )
                  })}
                </div>
              </div>
              <div aria-live="polite" className="rounded-xl bg-gray-50 px-4 py-4 text-sm">
                <p className="font-bold text-gray-900">{date && formatDateLong(date)}</p>
                {dayStatus === "loading" && <p className="mt-1 text-gray-600">Checking this day…</p>}
                {dayStatus === "open" && (
                  <p className="mt-1 text-emerald-700">
                    Available. Drop off your car at {formatTime12(PPF_DROPOFF_TIME)}. The install takes 1 day.
                  </p>
                )}
                {dayStatus === "full" && <p className="mt-1 text-red-600">Fully booked. Please pick another date.</p>}
                {dayStatus === "error" && (
                  <p className="mt-1 text-red-600">Couldn&apos;t check this day. Pick another date or call {PPF_PHONE}.</p>
                )}
              </div>
              {submitError && <p className="text-sm text-red-600">{submitError}</p>}
            </div>
          )}

          {/* Done */}
          {step === 4 && (
            <div className="space-y-6 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
                <Check className="h-10 w-10 text-green-600" />
              </div>
              <div>
                <h3 className="mb-2 text-2xl font-bold text-gray-900">Booking Confirmed!</h3>
                <p className="text-gray-500">{notice || "We've emailed your confirmation. See you at the shop!"}</p>
              </div>
              <div className="space-y-3 rounded-xl bg-gray-50 p-4 text-left">
                <Row label="Package" value={pkg.title} />
                <Row label="Vehicle" value={[year, make, model].filter(Boolean).join(" ")} />
                <Row label="Size" value={size ?? ""} />
                <Row label="Drop-off" value={`${formatDateLong(date)} at ${formatTime12(PPF_DROPOFF_TIME)}`} />
                <Row label="Duration" value={PPF_DURATION_LABEL} />
                <Row label="Phone" value={phone} />
                <div className="flex justify-between border-t border-gray-200 pt-3 font-bold text-gray-900">
                  <span>Total</span>
                  <span>{peso(total)}</span>
                </div>
              </div>
              <p className="text-sm text-gray-500">Questions? Call us at {PPF_PHONE}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 border-t border-gray-100 bg-white p-6 pt-4">
          {step === 4 ? (
            <button onClick={onClose} className="w-full rounded-full bg-[#ED0407] py-4 text-lg font-bold text-white transition-all hover:bg-[#ED0407]/90">
              DONE
            </button>
          ) : (
            <div className="flex items-center gap-4">
              {step > 1 && (
                <button onClick={() => setStep((s) => (s - 1) as Step)} disabled={isSubmitting} className="flex items-center gap-1 font-medium text-gray-500 hover:text-gray-700">
                  <ChevronLeft className="h-4 w-4" />
                  BACK
                </button>
              )}
              <button
                onClick={step === 3 ? handleConfirm : handleContinue}
                disabled={!canProceed}
                className={`flex-1 rounded-full py-4 text-lg font-bold transition-all ${
                  canProceed ? "bg-[#D4A843] text-gray-900 hover:bg-[#D4A843]/90" : "cursor-not-allowed bg-gray-200 text-gray-400"
                }`}
              >
                {step === 1 ? "CONTINUE →" : step === 2 ? "PICK A DATE →" : isSubmitting ? "BOOKING..." : "BOOK PPF INSTALL →"}
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}
