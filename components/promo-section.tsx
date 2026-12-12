"use client"

import { motion } from "framer-motion"
import { Gift, CalendarClock, Percent } from "lucide-react"
import { decemberPromo, usePromoActive } from "@/lib/promo"
import { openBookingModal } from "@/lib/booking-events"

export function PromoSection() {
  const active = usePromoActive()
  if (!active) return null

  return (
    <section id="promo" className="py-16 bg-[#0A0A0A]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="relative overflow-hidden rounded-3xl border border-[#ED0407]/40 bg-gradient-to-br from-[#1A0505] via-[#111111] to-[#111111] p-8 md:p-12"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#ED0407]/20 blur-3xl" aria-hidden="true" />

          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#ED0407] px-4 py-1.5 text-xs font-bold tracking-widest uppercase text-white">
              <Gift className="w-4 h-4" /> December Promo
            </span>

            <h2 className="mt-5 text-3xl md:text-5xl font-black text-white">
              <span className="text-[#ED0407]">50% OFF</span>{" "}Bronze, Silver &amp; Gold
            </h2>
            <p className="mt-4 text-white/70 max-w-2xl">
              A full interior and exterior detail at our San Miguel, Pasig shop, at half the usual price. Every pack
              includes asphalt removal, Back to Zero sanitation, trim restoration and a precision wax &amp; buff.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="flex gap-4 rounded-2xl border border-[#2A2A2A] bg-[#0A0A0A]/60 p-5">
                <div className="w-11 h-11 shrink-0 rounded-xl bg-[#ED0407]/15 flex items-center justify-center">
                  <Percent className="w-5 h-5 text-[#ED0407]" />
                </div>
                <div>
                  <p className="text-white font-bold">Half price on every Bronze, Silver &amp; Gold pack</p>
                  <p className="text-white/60 text-sm">Silver adds water spot removal, Gold adds an engine bay wash</p>
                </div>
              </div>
              <div className="flex gap-4 rounded-2xl border border-[#2A2A2A] bg-[#0A0A0A]/60 p-5">
                <div className="w-11 h-11 shrink-0 rounded-xl bg-[#D4A843]/15 flex items-center justify-center">
                  <CalendarClock className="w-5 h-5 text-[#D4A843]" />
                </div>
                <div>
                  <p className="text-white font-bold">Ends December 31</p>
                  <p className="text-white/60 text-sm">Book online in about a minute</p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={() => openBookingModal()}
                className="inline-flex justify-center px-8 py-4 rounded-xl bg-[#ED0407] text-white font-bold hover:bg-[#ED0407]/90 transition-colors shadow-lg shadow-[#ED0407]/20"
              >
                Book your December slot
              </button>
              <p className="text-white/50 text-sm">Pick your pack and time in about a minute.</p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
