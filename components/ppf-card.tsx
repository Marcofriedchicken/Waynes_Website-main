"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import Image from "next/image"
import { PPF_SIZES, ppfPrice, type PpfPackage } from "@/lib/ppf"

interface PpfCardProps {
  pkg: PpfPackage
  pricedServices?: any[] | null
  index: number
  onBook: () => void
}

export function PpfCard({ pkg, pricedServices, index, onBook }: PpfCardProps) {
  const [hovered, setHovered] = useState(false)
  const [active, setActive] = useState(false)
  const lit = hovered || active
  const { accent } = pkg

  return (
    <motion.div
      className="group relative flex h-full cursor-pointer flex-col rounded-2xl bg-[#111111]"
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: index * 0.1 }}
      viewport={{ once: true }}
      whileHover={{ y: -8, scale: 1.02, transition: { duration: 0.15, ease: "easeOut" } }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => setActive((v) => !v)}
      style={{ boxShadow: "0 0 0 1px rgba(42, 42, 42, 1)" }}
    >
      {/* Glow border on hover / tap */}
      <div
        className={`pointer-events-none absolute inset-0 z-20 rounded-2xl transition-opacity duration-150 ease-out ${lit ? "opacity-100" : "opacity-0"}`}
        style={{ boxShadow: `0 0 48px ${accent}88, 0 0 88px ${accent}55, inset 0 0 0 2px ${accent}` }}
      />

      {/* Tier, film brand and thickness */}
      <div className="relative flex h-56 flex-col items-center justify-center gap-4 overflow-hidden rounded-t-2xl bg-gradient-to-b from-[#1d1d1d] to-[#111111] px-4">
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${lit ? "opacity-100" : "opacity-40"}`}
          style={{ background: `radial-gradient(circle at 50% 40%, ${accent}33 0%, transparent 65%)` }}
        />
        {/* Tier name sits above the brand so the order of the packages is clear */}
        <h3
          className="relative whitespace-nowrap text-center text-lg font-black uppercase tracking-[0.12em] text-[#ED0407] transition-colors duration-100 ease-out sm:text-xl"
          style={lit ? { color: accent, textShadow: `0 0 16px ${accent}99` } : undefined}
        >
          {pkg.name}
        </h3>
        <div className="relative flex items-center gap-3 transition-transform duration-200 ease-out group-hover:scale-105">
          <Image src={pkg.logo} alt={`${pkg.brand} logo`} width={690} height={178} className="h-12 w-auto object-contain" />
          {pkg.origin && (
            <span className="rounded-sm border-2 border-white px-1.5 py-0.5 text-xs font-extrabold tracking-wider text-white">
              {pkg.origin}
            </span>
          )}
        </div>
        <span className="relative text-4xl font-black tracking-tight text-white">{pkg.thickness}</span>
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-1 flex-col p-6">
        <p className="mb-3 text-base font-bold text-[#D4A843]">{pkg.tagline}</p>
        <p className="mb-5 text-sm leading-relaxed text-white/60">{pkg.description}</p>

        <ul className="mb-6 space-y-2.5">
          {pkg.features.map((feature) => (
            <li key={feature} className="flex items-start gap-3 text-sm text-white/80">
              <span
                className="mt-1 flex-shrink-0 transition-colors duration-100 ease-out"
                style={{ color: lit ? accent : undefined }}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
                  <path d="M5 0L6.12 3.88L10 5L6.12 6.12L5 10L3.88 6.12L0 5L3.88 3.88L5 0Z" />
                </svg>
              </span>
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        {/* Price per size */}
        <div data-nosnippet className="mb-5 mt-auto divide-y divide-white/10 border-y border-white/10">
          {PPF_SIZES.map(({ size, vehicles }) => (
            <div key={size} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/70">{size}</p>
                <p className="text-[11px] leading-snug text-white/50">{vehicles}</p>
              </div>
              <span className="shrink-0 text-xl font-bold text-[#D4A843]">
                ₱{ppfPrice(pkg, size, pricedServices).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
        <p className="mb-5 text-sm font-semibold text-[#D4A843]">Duration: 1 day</p>

        <motion.button
          onClick={(e) => {
            e.stopPropagation()
            onBook()
          }}
          className="w-full rounded-md bg-[#ED0407] py-3.5 text-sm font-bold tracking-wider text-white transition-colors duration-100 hover:bg-[#ED0407]/90"
          whileTap={{ scale: 0.98 }}
          aria-label={`Book ${pkg.name}, ${pkg.brand} ${pkg.thickness}`}
        >
          BOOK NOW
        </motion.button>
      </div>
    </motion.div>
  )
}
