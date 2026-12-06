"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

// A swipeable row with Previous / Next buttons. Children are the cards (give them shrink-0 + a width).
export function ScrollCarousel({ children, label }: { children: ReactNode; label: string }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const update = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    setCanPrev(el.scrollLeft > 4)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    update()
    el.addEventListener("scroll", update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    Array.from(el.children).forEach((child) => observer.observe(child))
    return () => {
      el.removeEventListener("scroll", update)
      observer.disconnect()
    }
  }, [update, children])

  const scrollBy = (direction: 1 | -1) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: "smooth" })
  }

  const buttonClass =
    "w-12 h-12 rounded-full border border-[#2A2A2A] bg-[#111111] text-white flex items-center justify-center transition-colors hover:border-[#D4A843]/60 hover:text-[#D4A843] disabled:opacity-30 disabled:pointer-events-none"

  return (
    <div className="relative" role="region" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={trackRef}
        className="flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>

      {(canPrev || canNext) && (
        <div className="mt-6 flex items-center justify-center gap-4">
          <button type="button" className={buttonClass} onClick={() => scrollBy(-1)} disabled={!canPrev} aria-label="Previous">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button type="button" className={buttonClass} onClick={() => scrollBy(1)} disabled={!canNext} aria-label="Next">
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      )}
    </div>
  )
}
