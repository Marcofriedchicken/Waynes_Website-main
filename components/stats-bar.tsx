"use client"

import { useEffect, useRef, useState } from "react"
import { animate, motion, useInView, useReducedMotion } from "framer-motion"
import { businessInfo } from "@/lib/site-info"

// A stat value is built from parts: numbers count up from 0, text stays as is.
// "word" parts reveal letter by letter instead (for values that aren't numbers).
type Part =
  | { type: "num"; to: number; decimals?: number }
  | { type: "text"; text: string }
  | { type: "word"; text: string }

// Only facts customers can verify. Keep these true when things change.
const stats: { parts: Part[]; label: string; href?: string }[] = [
  {
    parts: [{ type: "num", to: 5, decimals: 1 }, { type: "text", text: "★" }],
    label: "Google Rating",
    href: businessInfo.googleReviewsUrl,
  },
  {
    parts: [{ type: "num", to: 7 }, { type: "text", text: " Days" }],
    label: "Open Every Week",
  },
  {
    parts: [
      { type: "num", to: 7 },
      { type: "text", text: "AM–" },
      { type: "num", to: 7 },
      { type: "text", text: "PM" },
    ],
    label: "Daily Hours",
  },
  { parts: [{ type: "word", text: "Pasig" }], label: "San Miguel Shop" },
]

const toText = (parts: Part[]) =>
  parts.map((p) => (p.type === "num" ? p.to.toFixed(p.decimals ?? 0) : p.text)).join("")

function CountUp({ to, decimals = 0, start, delay }: { to: number; decimals?: number; start: boolean; delay: number }) {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!start) return
    if (reduce) {
      setValue(to)
      return
    }
    const controls = animate(0, to, {
      duration: 1.6,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: setValue,
    })
    return () => controls.stop()
  }, [start, to, delay, reduce])

  return <span className="tabular-nums">{value.toFixed(decimals)}</span>
}

function LetterReveal({ text, start, delay }: { text: string; start: boolean; delay: number }) {
  const reduce = useReducedMotion()
  return (
    <span className="inline-flex overflow-hidden align-bottom pb-[0.12em] -mb-[0.12em]">
      {text.split("").map((ch, i) => (
        <motion.span
          key={i}
          className="inline-block"
          initial={reduce ? false : { y: "110%" }}
          animate={start || reduce ? { y: "0%" } : { y: "110%" }}
          transition={{ duration: 0.6, delay: delay + 0.25 + i * 0.07, ease: [0.16, 1, 0.3, 1] }}
        >
          {ch}
        </motion.span>
      ))}
    </span>
  )
}

function StatValue({ parts, start, delay }: { parts: Part[]; start: boolean; delay: number }) {
  return (
    <>
      {/* Screen readers get the final value straight away */}
      <span className="sr-only">{toText(parts)}</span>
      <span aria-hidden="true">
        {parts.map((p, i) =>
          p.type === "num" ? (
            <CountUp key={i} to={p.to} decimals={p.decimals} start={start} delay={delay} />
          ) : p.type === "word" ? (
            <LetterReveal key={i} text={p.text} start={start} delay={delay} />
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </span>
    </>
  )
}

export function StatsBar() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.4 })

  return (
    <section className="relative py-16 bg-gradient-to-r from-[#ED0407] to-[#ED0407]/90">
      {/* Subtle grid pattern */}
      <div className="absolute inset-0 opacity-10" style={{
        backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.1) 1px, transparent 1px),
                         linear-gradient(to bottom, rgba(255,255,255,0.1) 1px, transparent 1px)`,
        backgroundSize: '40px 40px'
      }} />
      <div ref={ref} className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((stat, index) => {
            const delay = index * 0.1
            const content = (
              <>
                <div className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-2 whitespace-nowrap">
                  <StatValue parts={stat.parts} start={inView} delay={delay} />
                </div>
                <div className="text-white/80 font-medium">
                  {stat.label}
                  {stat.href && <span className="block text-xs text-white/70 underline underline-offset-2 mt-1">See reviews</span>}
                </div>
              </>
            )
            return (
              <motion.div
                key={stat.label}
                className="text-center"
                initial={{ opacity: 0, y: 20 }}
                animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                transition={{ duration: 0.5, delay }}
              >
                {stat.href ? (
                  <a href={stat.href} target="_blank" rel="noopener noreferrer" className="block hover:opacity-90 transition-opacity">
                    {content}
                  </a>
                ) : (
                  content
                )}
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
