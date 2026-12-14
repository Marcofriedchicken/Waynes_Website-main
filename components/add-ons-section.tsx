"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Plus, Clock, CalendarCheck } from "lucide-react"
import { PromoRibbon } from "./promo-ribbon"
import { addonNeedsDeposit, DEPOSIT_PERCENT, DEPOSIT_LABELS_PUBLIC } from "@/lib/deposit"

// Short descriptions shown on each card. Names, prices and durations
// come live from /api/pricing (the admin pricing page).
const addOnDescriptions: Record<string, string> = {
  "headlight-restoration": "Removes yellowing and haze so your headlights look clear and shine brighter at night.",
  "engine-bay-cleaning": "Safe degrease and dressing of the engine bay for a clean, like-new look under the hood.",
  "back-to-zero": "Cabin sanitation that kills odors and germs on seats, vents and touch points.",
  "water-spot-treatment": "Lifts stubborn mineral water spots from paint and glass.",
  "deluxe-interior-detail": "Quick interior refresh: vacuum, wipe-down of panels and dashboard, and cabin dressing.",
  "interior-detail": "Full deep clean of seats, carpets, headliner, panels and dashboard.",
  "car-ceramic-booster": "Tops up your paint's ceramic protection for extra gloss and water beading.",
  "ceramic-coat": "A durable, glass-like shield to your paint that delivers deep, mirror-like gloss while repelling water, dirt, UV rays, and road grime.",
  "free-paint-check": "December promo: a free 10-minute check of your paint under a swirl light. No obligation.",
}

// Standalone washes shown first in this section. They are bookable services
// (not add-ons), so their cards say "Starting at" and open booking with the
// service selected. Prices come live from /api/pricing (Compact/Hatch size).
const washCards: { id: string; name: string; description: string; durationMinutes: number }[] = [
  {
    id: "essential-wash",
    name: "Essential Wash",
    description: "A quick, high-quality exterior wash that strips away dirt and buildup for a crisp, spotless finish.",
    durationMinutes: 35,
  },
  {
    id: "premium-wash",
    name: "Premium Wash",
    description: "Full interior and exterior cleaning in one visit: everything in the Essential Wash plus an interior refresh.",
    durationMinutes: 60,
  },
]

export type AddOnItem = {
  kind?: "service" | "addon"
  id: string
  name: string
  price: number
  originalPrice?: number
  variesBySize?: boolean
  durationMinutes: number
  promoDiscount?: string | null
  promoTitle?: string | null
  promoEndDate?: string | null
}

function formatDuration(totalMinutes: number) {
  if (!totalMinutes) return ""
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} mins`
  if (minutes === 0) return `${hours} hr${hours > 1 ? "s" : ""}`
  return `${hours} hr${hours > 1 ? "s" : ""} ${minutes} mins`
}

function formatPromoEndDate(endDate?: string | null) {
  if (!endDate) return ""
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(endDate))
}

interface AddOnsSectionProps {
  onBookAddOn: (addOnId: string) => void
  onBookService: (serviceId: string) => void
}

export function AddOnsSection({ onBookAddOn, onBookService }: AddOnsSectionProps) {
  const [addOns, setAddOns] = useState<AddOnItem[]>([])
  const [loading, setLoading] = useState(true)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/pricing")
        const data = await res.json()
        const washes: AddOnItem[] = washCards.flatMap((wash) => {
          const svc = (data.services || []).find((s: any) => s.slug === wash.id)
          const pricing = svc?.prices?.["Compact/Hatch"]
          if (!svc || !pricing) return []
          return [{
            kind: "service" as const,
            id: wash.id,
            name: wash.name,
            price: pricing.effective_price ?? pricing.price ?? 0,
            originalPrice: pricing.price,
            durationMinutes: wash.durationMinutes,
            promoDiscount: pricing.active_promo_label,
            promoTitle: pricing.promo_label,
            promoEndDate: pricing.promo_end_date,
          }]
        })
        setAddOns([
          ...washes,
          ...(data.addOns || []).map((addon: any) => ({
            kind: "addon" as const,
            id: addon.slug,
            name: addon.name,
            price: addon.effective_price ?? addon.price ?? 0,
            originalPrice: addon.price,
            variesBySize:
              Boolean(addon.prices) &&
              new Set(Object.values(addon.prices).map((p: any) => p?.price)).size > 1,
            durationMinutes: addon.duration_minutes ?? 0,
            promoDiscount: addon.active_promo_label,
            promoTitle: addon.promo_label,
            promoEndDate: addon.promo_end_date,
          })),
        ])
      } catch (err) {
        console.error("Failed to load add-ons:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (!loading && addOns.length === 0) return null

  return (
    <section id="add-ons" className="py-20 bg-[#0A0A0A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <span className="text-[#D4A843] text-sm font-bold tracking-[0.2em] uppercase">Extras</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-4 mb-4">
            Special <span className="text-[#ED0407]">Services</span>
          </h2>
          <p className="text-white/50 max-w-2xl mx-auto">
            Quick washes, plus extras you can add to any service when you book.
          </p>
        </motion.div>

        {loading ? (
          <div className="text-center text-white/50">Loading special services...</div>
        ) : (
          <div className="flex flex-wrap justify-center gap-6">
            {addOns.map((addon, index) => (
              <motion.div
                key={addon.id}
                className="group relative flex w-full flex-col rounded-2xl border border-white/10 bg-[#141414] p-6 sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] xl:w-[calc(25%-18px)]"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.05 }}
                viewport={{ once: true }}
                whileHover={{ scale: 1.02 }}
                onMouseEnter={() => setHoveredId(addon.id)}
                onMouseLeave={() => setHoveredId((id) => (id === addon.id ? null : id))}
                onClick={() => setActiveId((id) => (id === addon.id ? null : addon.id))}
              >
                {/* Gold glow border on hover (same as shop cards) */}
                <div
                  className="absolute -inset-px rounded-2xl transition-opacity duration-150 pointer-events-none z-20"
                  style={{
                    opacity: hoveredId === addon.id || activeId === addon.id ? 1 : 0,
                    boxShadow: "0 0 18px rgba(212, 168, 67, 0.35), 0 0 28px rgba(212, 168, 67, 0.2), inset 0 0 0 1px rgba(212, 168, 67, 0.75)",
                  }}
                />
                {addon.promoDiscount && (
                  <PromoRibbon
                    title={addon.promoTitle || "SALE"}
                    discount={addon.promoDiscount}
                    endDate={formatPromoEndDate(addon.promoEndDate)}
                  />
                )}
                <h3 className="text-xl font-bold text-white pr-16">{addon.name}</h3>
                <p className="text-white/60 text-sm mt-2 flex-1">
                  {addon.kind === "service"
                    ? washCards.find((w) => w.id === addon.id)?.description
                    : addOnDescriptions[addon.id] || "Add this to any service when you book."}
                </p>

                <div className="mt-5 flex flex-col gap-4">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-2 whitespace-nowrap">
                      {addon.promoDiscount && addon.originalPrice != null && addon.originalPrice !== addon.price && (
                        <span className="text-sm text-white/40 line-through">₱{addon.originalPrice.toLocaleString()}</span>
                      )}
                      {addon.kind === "service" ? (
                        <span className="text-xs font-bold uppercase tracking-wider text-white/50">Starting at</span>
                      ) : (
                        addon.variesBySize && addon.price > 0 && (
                          <span className="text-xs font-bold uppercase tracking-wider text-white/50">From</span>
                        )
                      )}
                      <span className="text-2xl font-black text-[#D4A843]">
                        {addon.kind === "service"
                          ? `₱${addon.price.toLocaleString()}`
                          : addon.price === 0 ? "FREE" : `+₱${addon.price.toLocaleString()}`}
                      </span>
                    </div>
                    {addon.durationMinutes > 0 && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-white/50">
                        <Clock className="w-3.5 h-3.5" /> {formatDuration(addon.durationMinutes)}
                      </p>
                    )}
                    {addon.kind !== "service" && DEPOSIT_LABELS_PUBLIC && addonNeedsDeposit(addon.name) && (
                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                        {DEPOSIT_PERCENT}% down payment to book
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => (addon.kind === "service" ? onBookService(addon.id) : onBookAddOn(addon.id))}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-full bg-[#D4A843] px-5 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#D4A843]/90 transition-colors"
                  >
                    {addon.kind === "service" ? (
                      <>
                        <CalendarCheck className="w-4 h-4" /> BOOK NOW
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" /> ADD & BOOK
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
