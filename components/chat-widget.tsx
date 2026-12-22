"use client"

// Chat button at the bottom right of every customer page. The answers come from
// lib/chat-engine.ts (a guided menu, not AI); prices come live from /api/pricing.

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Check, MessageCircle, Send, X } from "lucide-react"
import { openBookingModal } from "@/lib/booking-events"
import {
  type ChatButton,
  type ChatCard,
  type ChatReply,
  type ChatState,
  type Lang,
  type Pricing,
  conditionLabel,
  findChatService,
  greeting,
  reply,
  SIZE_LABELS,
} from "@/lib/chat-engine"
import { businessInfo } from "@/lib/site-info"

type Message = { id: number; from: "customer"; text: string } | ({ id: number; from: "shop" } & Omit<ChatReply, "state">)

const PRICE_MAX_AGE_MS = 60_000
const MAX_CHARS = 200
// Staff pages, and the internal test page
const HIDDEN_ON = ["/admin", "/test"]

async function loadPricing(): Promise<Pricing | null> {
  try {
    const res = await fetch("/api/pricing")
    if (!res.ok) return null
    const data = await res.json()
    return Array.isArray(data?.services) && data.services.length > 0
      ? { services: data.services, addOns: data.addOns || [], shopItems: data.shopItems || [] }
      : null
  } catch {
    return null
  }
}

export function ChatWidget() {
  const pathname = usePathname() || "/"
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [state, setState] = useState<ChatState>({ lang: "en" })
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const pricing = useRef<{ data: Pricing; at: number } | null>(null)
  const nextId = useRef(1)
  const logRef = useRef<HTMLDivElement | null>(null)
  const lastRef = useRef<HTMLDivElement | null>(null)
  const openerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  const add = useCallback((answer: ChatReply) => {
    const { state: newState, ...content } = answer
    setState(newState)
    setMessages((prev) => [...prev, { id: nextId.current++, from: "shop", ...content }])
  }, [])

  const start = () => {
    if (messages.length === 0) add(greeting(state.lang))
    setOpen(true)
  }
  const close = useCallback(() => {
    setOpen(false)
    // The button is drawn again first, then gets the focus back
    requestAnimationFrame(() => openerRef.current?.focus())
  }, [])

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close()
    window.addEventListener("keydown", onKey)
    // The chat covers the whole screen on phones: don't let the page scroll behind it
    const phone = window.matchMedia("(max-width: 639px)").matches
    const before = document.body.style.overflow
    if (phone) document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      if (phone) document.body.style.overflow = before
    }
  }, [open, close])

  // Show the start of the newest message, not its end: price cards can be tall
  useEffect(() => {
    if (!open || !logRef.current || !lastRef.current) return
    logRef.current.scrollTo({ top: lastRef.current.offsetTop - 12, behavior: "smooth" })
  }, [messages, open])

  const ask = async (input: string, shown: string) => {
    if (busy) return
    setBusy(true)
    setMessages((prev) => [...prev, { id: nextId.current++, from: "customer", text: shown }])
    if (!pricing.current || Date.now() - pricing.current.at > PRICE_MAX_AGE_MS) {
      const data = await loadPricing()
      pricing.current = data ? { data, at: Date.now() } : null
    }
    add(reply(input, state, pricing.current?.data ?? null))
    setBusy(false)
  }

  const book = (slug?: string) => {
    const service = slug ? findChatService(slug) : undefined
    setOpen(false)
    if (service?.kind === "addon") openBookingModal(service.slug)
    else openBookingModal(undefined, service?.slug)
  }

  const press = (button: ChatButton) => {
    if (button.say) return void ask(button.say, button.label)
    switch (button.action) {
      case "book":
        return book(button.service)
      case "person":
        return void ask("#person", button.label)
      case "call":
        window.location.href = `tel:${businessInfo.phone.replace(/\D/g, "")}`
        return
      case "messenger":
        window.open(businessInfo.messengerUrl, "_blank", "noopener,noreferrer")
        return
      case "directions":
        window.open(businessInfo.googleMapsDirectionsUrl, "_blank", "noopener,noreferrer")
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim().replace(/^#+/, "")
    if (!text || busy) return
    setDraft("")
    void ask(text, text)
  }

  if (HIDDEN_ON.some((path) => pathname.startsWith(path))) return null

  const tl = state.lang === "tl"

  if (!open) {
    return (
      <button
        ref={openerRef}
        type="button"
        onClick={start}
        aria-label="Open chat"
        className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex h-14 items-center gap-2 rounded-full bg-[#ED0407] px-4 text-white shadow-lg shadow-black/40 transition-colors hover:bg-[#C90306] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:right-6 sm:px-5"
      >
        <MessageCircle className="h-6 w-6" aria-hidden="true" />
        <span className="text-sm font-bold">Ask us</span>
      </button>
    )
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Chat with Wayne's Detailing"
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex h-dvh flex-col bg-[#111111] text-white outline-none sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[390px] sm:rounded-2xl sm:border sm:border-[#2A2A2A] sm:shadow-2xl sm:shadow-black/60"
    >
      <header className="flex items-center gap-3 border-b border-[#2A2A2A] px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">Wayne&apos;s Detailing</p>
          <p className="text-xs text-white/60">{tl ? "Automated assistant" : "Automated assistant, not a person"}</p>
        </div>
        <div className="flex overflow-hidden rounded-lg border border-[#2A2A2A] text-xs font-bold" role="group" aria-label="Language">
          {(["en", "tl"] as Lang[]).map((lang) => (
            <button
              key={lang}
              type="button"
              aria-pressed={state.lang === lang}
              aria-label={lang === "en" ? "English" : "Tagalog"}
              onClick={() => state.lang !== lang && add(greeting(lang))}
              className={`h-10 w-10 ${state.lang === lang ? "bg-[#D4A843] text-[#0A0A0A]" : "text-white/70 hover:text-white"}`}
            >
              {lang.toUpperCase()}
            </button>
          ))}
        </div>
        <button type="button" onClick={close} aria-label="Close chat" className="-mr-2 flex h-11 w-11 items-center justify-center text-white/70 hover:text-white">
          <X className="h-6 w-6" />
        </button>
      </header>

      <div ref={logRef} role="log" aria-live="polite" className="relative flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
        {messages.map((message, i) => {
          const last = i === messages.length - 1
          return (
            <div key={message.id} ref={last ? lastRef : undefined}>
              {message.from === "customer" ? (
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#ED0407] px-4 py-2.5 text-[15px] break-words">{message.text}</p>
              ) : (
                <div className="space-y-3">
                  <div className="w-fit max-w-[92%] space-y-2 rounded-2xl rounded-bl-sm bg-[#1E1E1E] px-4 py-3 text-[15px] leading-relaxed">
                    {message.text.map((line) => (
                      <p key={line} className="whitespace-pre-line">{line}</p>
                    ))}
                  </div>
                  {message.cards?.map((card) => <PriceCard key={card.slug} card={card} tl={tl} onBook={() => book(card.slug)} />)}
                  {message.form && <ContactForm key={message.id} state={state} tl={tl} />}
                  {last && message.buttons && (
                    <div className="flex flex-wrap gap-2">
                      {message.buttons.map((button) => (
                        <button
                          key={button.label}
                          type="button"
                          disabled={busy}
                          onClick={() => press(button)}
                          className={`min-h-11 rounded-full border px-4 py-2 text-left text-sm font-semibold transition-colors disabled:opacity-50 ${
                            button.action === "book"
                              ? "border-[#D4A843] bg-[#D4A843] text-[#0A0A0A] hover:bg-[#D4A843]/90"
                              : "border-[#D4A843]/60 text-white hover:bg-[#D4A843]/15"
                          }`}
                        >
                          {button.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-[#2A2A2A] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {/* 16px text stops iPhones from zooming in */}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={MAX_CHARS}
          aria-label={tl ? "I-type ang tanong" : "Type a question"}
          placeholder={tl ? "Hal. Magkano ceramic sa Vios?" : "e.g. How much is ceramic for a Vios?"}
          className="h-12 min-w-0 flex-1 rounded-xl border border-[#2A2A2A] bg-[#0A0A0A] px-4 text-base text-white placeholder:text-white/45 focus:border-[#D4A843] focus:outline-none"
        />
        <button type="submit" disabled={busy || !draft.trim()} aria-label="Send" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#ED0407] text-white disabled:opacity-40">
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  )
}

function PriceCard({ card, tl, onBook }: { card: ChatCard; tl: boolean; onBook: () => void }) {
  return (
    <div className="rounded-2xl border border-[#2A2A2A] bg-[#0A0A0A] p-4">
      <p className="font-bold">{card.name}</p>
      <p className="mt-1 text-lg font-black text-[#D4A843]">
        {card.price}
        {card.was && <s className="ml-2 text-sm font-normal text-white/50">{card.was}</s>}
      </p>
      {card.promo && <p className="text-sm font-semibold text-[#FF6B6D]">{card.promo}</p>}
      {card.includes.length > 0 && (
        <details className="mt-2 text-sm text-white/75">
          <summary className="cursor-pointer py-1 text-white/90">
            {tl ? "Ano'ng kasama" : "What's included"}
            {card.note ? ` · ${card.note}` : ""}
          </summary>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {card.includes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
      <button type="button" onClick={onBook} className="mt-3 h-11 w-full rounded-xl bg-[#D4A843] text-sm font-bold text-[#0A0A0A] hover:bg-[#D4A843]/90">
        {tl ? "I-book ito" : "Book this"}
      </button>
    </div>
  )
}

function ContactForm({ state, tl }: { state: ChatState; tl: boolean }) {
  // What they were asking about when the form appeared
  const [about] = useState(state)
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState("")
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle")
  const [error, setError] = useState("")

  const problems: Record<string, string> = {
    name: tl ? "Pakilagay ang pangalan." : "Please enter your name.",
    phone: tl ? "Pakilagay ang tamang mobile number, hal. 0917 123 4567." : "Please enter a valid mobile number, e.g. 0917 123 4567.",
    consent: tl ? "Paki-tick ang box para makontak namin kayo." : "Please tick the box so we may contact you.",
    limit: tl ? `Masyadong maraming request. Tumawag po sa ${businessInfo.phone}.` : `Too many requests. Please call ${businessInfo.phone}.`,
    failed: tl ? `Hindi na-save. Tumawag po sa ${businessInfo.phone}.` : `That didn't save. Please call ${businessInfo.phone}.`,
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (status !== "idle") return
    if (!consent) return setError(problems.consent)
    setStatus("sending")
    setError("")
    try {
      const res = await fetch("/api/chat-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          consent,
          website,
          vehicle: [about.vehicle, about.size && `(${SIZE_LABELS[about.size]})`].filter(Boolean).join(" "),
          condition: conditionLabel(about.condition),
          services: about.services,
          paintCheck: about.paintCheck,
        }),
      })
      if (res.ok) return setStatus("sent")
      const data = await res.json().catch(() => null)
      setError(problems[data?.error] || problems.failed)
    } catch {
      setError(problems.failed)
    }
    setStatus("idle")
  }

  if (status === "sent") {
    return (
      <p role="status" className="flex items-start gap-2 rounded-2xl border border-[#2A2A2A] bg-[#0A0A0A] p-4 text-[15px]">
        <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#D4A843]" aria-hidden="true" />
        {tl ? "Salamat po! Natanggap namin ang number ninyo at kokontakin kayo ng staff." : "Thank you! We have your number, and our staff will contact you."}
      </p>
    )
  }

  const field = "h-12 w-full rounded-xl border border-[#2A2A2A] bg-[#111111] px-4 text-base text-white placeholder:text-white/45 focus:border-[#D4A843] focus:outline-none"
  return (
    <form onSubmit={send} noValidate className="space-y-3 rounded-2xl border border-[#2A2A2A] bg-[#0A0A0A] p-4">
      <label className="block text-sm font-semibold">
        {tl ? "Pangalan" : "Name"}
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className={`${field} mt-1`} />
      </label>
      <label className="block text-sm font-semibold">
        Mobile number
        <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} type="tel" inputMode="tel" autoComplete="tel" placeholder="0917 123 4567" className={`${field} mt-1`} />
      </label>
      <input value={website} onChange={(e) => setWebsite(e.target.value)} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="flex cursor-pointer items-start gap-3 text-sm text-white/80">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#D4A843]" />
        {tl
          ? "Pumapayag akong kontakin ng Wayne's Detailing tungkol sa tanong na ito."
          : "I agree that Wayne's Detailing may contact me about this request."}
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-[#FF6B6D]">{error}</p>}
      <button type="submit" disabled={status === "sending"} className="h-12 w-full rounded-xl bg-[#ED0407] font-bold disabled:opacity-50">
        {status === "sending" ? (tl ? "Sine-save…" : "Saving…") : tl ? "Kontakin ninyo ako" : "Contact me"}
      </button>
    </form>
  )
}
