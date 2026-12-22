// The customer chat's answers. This is a guided menu, not AI: it matches buttons
// and typed words (English, Tagalog, Taglish) to ready-made answers.
//
// - Prices and promos only ever come from the `pricing` argument, which is the
//   live /api/pricing response. When a price is missing it says so.
// - It never states a free time slot, an extra discount or an unlisted warranty.
// - It runs in the visitor's browser and holds no keys or customer data. The one
//   thing it can send is the contact form (/api/chat-lead).

import { DEPOSIT_MODE, DEPOSIT_PERCENT } from "@/lib/deposit"
import { PPF_DROPOFF_WINDOW, PPF_DURATION_LABEL, PPF_PACKAGES } from "@/lib/ppf"
import { isDecemberPromoActive } from "@/lib/promo-config"
import { addOnDescriptions, serviceMetadata } from "@/lib/service-details"
import { VEHICLE_TYPES } from "@/lib/services.config"
import { businessInfo } from "@/lib/site-info"

export type Lang = "en" | "tl"
export type Size = (typeof VEHICLE_TYPES)[number]
export type Condition = "dirty" | "interior" | "scratches" | "water" | "chips" | "protect"

export type ChatState = {
  lang: Lang
  vehicle?: string
  size?: Size
  condition?: Condition
  /** Services shown last, so "how much?" or a size button knows what is meant. */
  services?: string[]
  awaiting?: "vehicle" | "condition"
  paintCheck?: boolean
}

export type ChatAction = "book" | "person" | "call" | "messenger" | "directions"
export type ChatButton = { label: string; say?: string; action?: ChatAction; service?: string }
export type ChatCard = {
  slug: string
  name: string
  price: string
  was?: string
  promo?: string
  note?: string
  includes: string[]
  bookable: boolean
}
export type ChatReply = { text: string[]; cards?: ChatCard[]; buttons?: ChatButton[]; form?: boolean; state: ChatState }

type SizePrice = { price: number; effective_price: number; active_promo_label: string | null; promo_end_date?: string | null }
type PricedItem = {
  slug: string
  name: string
  price?: number
  effective_price?: number
  prices?: Record<string, SizePrice> | null
  active_promo_label?: string | null
  promo_end_date?: string | null
}
export type Pricing = { services: PricedItem[]; addOns: PricedItem[]; shopItems: PricedItem[] }

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------

type ChatService = {
  slug: string
  name: string
  kind: "service" | "addon" | "ppf"
  includes: string[]
  duration?: string
  /** Option in the "Interested in" field of the Leads table */
  crmInterest?: string
}

const CRM_INTEREST: Record<string, string> = {
  "essential-wash": "Wash",
  "premium-wash": "Wash",
  "bronze-pack": "Bronze/Silver/Gold Pack",
  "silver-pack": "Bronze/Silver/Gold Pack",
  "gold-pack": "Bronze/Silver/Gold Pack",
  "paint-correction": "Paint Correction",
  "ceramic-coating-3yr": "Ceramic Coating",
  "ceramic-coating-5yr": "Ceramic Coating",
  "ceramic-coat": "Ceramic Coating",
  "car-ceramic-booster": "Ceramic Coating",
  "interior-detail": "Interior Detail",
  "deluxe-interior-detail": "Interior Detail",
}

const ADD_ON_NAMES: Record<string, string> = {
  "headlight-restoration": "Headlight Restoration",
  "engine-bay-cleaning": "Engine Bay Cleaning",
  "back-to-zero": "Back to Zero Sanitation",
  "water-spot-treatment": "Water Spot Treatment",
  "deluxe-interior-detail": "Interior Refresh",
  "interior-detail": "Interior Detail",
  "car-ceramic-booster": "Car Ceramic Booster",
  "ceramic-coat": "Ceramic Coat",
}

const CHAT_SERVICES: ChatService[] = [
  ...serviceMetadata.map((s) => ({
    slug: s.id,
    name: s.title,
    kind: "service" as const,
    includes: s.features,
    duration: s.duration,
    crmInterest: CRM_INTEREST[s.id],
  })),
  ...Object.entries(ADD_ON_NAMES).map(([slug, name]) => ({
    slug,
    name,
    kind: "addon" as const,
    includes: addOnDescriptions[slug] ? [addOnDescriptions[slug]] : [],
    crmInterest: CRM_INTEREST[slug],
  })),
  ...PPF_PACKAGES.map((p) => ({
    slug: p.id,
    name: p.title,
    kind: "ppf" as const,
    includes: p.features,
    duration: PPF_DURATION_LABEL,
  })),
]

export const findChatService = (slug: string) => CHAT_SERVICES.find((s) => s.slug === slug)

const WASHES = ["essential-wash", "premium-wash"]
const PACKS = ["bronze-pack", "silver-pack", "gold-pack"]
const CERAMICS = ["ceramic-coating-3yr", "ceramic-coating-5yr"]
const PPFS = PPF_PACKAGES.map((p) => p.id)

// First match wins for words that overlap, e.g. "ceramic booster" before "ceramic".
const SERVICE_WORDS: [RegExp, string[]][] = [
  [/\b(ppf|paint protection|protection film|stek|xpel|clear film)\b/, PPFS],
  [/\b(ceramic booster|booster)\b/, ["car-ceramic-booster"]],
  [/\b(diamond|3 ?(year|yr)s? ceramic)\b/, ["ceramic-coating-3yr"]],
  [/\b(titanium|5 ?(year|yr)s? ceramic)\b/, ["ceramic-coating-5yr"]],
  [/\b(ceramic|graphene|coating|ceramik|seramik)\b/, CERAMICS],
  [/\b(paint correction|buff|buffing|polish|polishing|compounding|correction)\b/, ["paint-correction"]],
  [/\bbronze\b/, ["bronze-pack"]],
  [/\bsilver (pack|package|promo)\b|\bsilver\b(?! (color|colour|vios|na kotse|car))/, ["silver-pack"]],
  [/\bgold\b/, ["gold-pack"]],
  [/\b(detailing|full detail|packs?|packages?)\b/, PACKS],
  [/\bpremium wash\b/, ["premium-wash"]],
  [/\b(essential wash|basic wash|cheapest wash|pinakamurang wash)\b/, ["essential-wash"]],
  [/\b(car ?wash|wash|hugas|magpahugas|linis sa labas)\b/, WASHES],
  [/\binterior refresh\b/, ["deluxe-interior-detail"]],
  [/\b(interior detail|interior detailing|interior cleaning|deep clean|seat cleaning)\b/, ["interior-detail"]],
  [/\b(back to zero|sanitation|sanitize|disinfect)\b/, ["back-to-zero"]],
  [/\b(water ?spot treatment)\b/, ["water-spot-treatment"]],
  [/\b(engine (bay|wash|cleaning)|makina)\b/, ["engine-bay-cleaning"]],
  [/\b(headlights?|headlamps?|ilaw)\b/, ["headlight-restoration"]],
]

const MERCH_WORDS = /\b(t ?shirts?|shirts?|caps?|snapback|mugs?|umbrellas?|payong|merch)\b/

function servicesIn(text: string): string[] {
  const found: string[] = []
  let rest = text
  for (const [pattern, slugs] of SERVICE_WORDS) {
    const global = new RegExp(pattern.source, "g")
    if (!global.test(rest)) continue
    rest = rest.replace(new RegExp(pattern.source, "g"), " ")
    // "gold pack" is one service, not the gold pack plus every pack
    if (slugs === PACKS && found.some((s) => PACKS.includes(s))) continue
    if (slugs === WASHES && found.length > 0) continue
    found.push(...slugs)
  }
  return Array.from(new Set(found)).slice(0, 4)
}

// ---------------------------------------------------------------------------
// Cars. The size is our best guess and the customer can always change it.
// ---------------------------------------------------------------------------

const [XS, SEDAN, AUV, SUV, XL] = VEHICLE_TYPES

export const SIZE_LABELS: Record<Size, string> = {
  "Compact/Hatch": "Compact / Hatchback",
  "Sedan Type": "Sedan",
  "APV/AUV": "APV / AUV / MPV",
  "SUV/Pick-up": "SUV / Pick-up",
  "Lifted/Van/L300": "Lifted / Van / L300",
}

// More specific names first, e.g. "corolla cross" before "corolla"
const CAR_MODELS: [string, Size][] = [
  ["corolla cross|yaris cross|raize|rush|fortuner|rav ?4|hilux|land cruiser|prado|fj cruiser", SUV],
  ["cr-?v|hr-?v|br-?v|pilot", SUV],
  ["montero(?: sport)?|strada|triton|outlander|xforce", SUV],
  ["everest|ranger|raptor|territory|ecosport|explorer|expedition|bronco", SUV],
  ["terra|navara|patrol|kicks|x-?trail|juke", SUV],
  ["mu-?x|d-?max|tucson|santa fe|creta|kona|palisade|sportage|seltos|sorento|sonet", SUV],
  ["cx-?(?:3|30|5|60|8|80|9|90)|bt-?50|jimny|vitara|trailblazer|colorado|forester|xv|crosstrek|outback|tiguan|coolray|okavango|atto ?3", SUV],
  ["hi-?ace|grandia|commuter|l-?300|urvan|starex|staria|alphard|carnival|travell?er|transit|h-?100|lifted|van", XL],
  ["innova|zenix|avanza|veloz|xpander|ertiga|xl-?7|apv|mobilio|adventure|crosswind|stargazer|livina|carens|spin|auv|mpv", AUV],
  ["mirage g4|g4|vios|corolla|altis|camry|civic|city|accord|almera|sentra|altima|accent|elantra|reina|lancer|soluto|rio|forte|ciaz|dzire|jetta|sedan", SEDAN],
  ["wigo|yaris|brio|jazz|mirage|celerio|swift|alto|s-?presso|picanto|spark|eon|i10|hatch(?:back)?|compact", XS],
  ["suv|pick-? ?up|crossover", SUV],
]
const CAR_MAKES =
  "toyota|honda|mitsubishi|nissan|ford|hyundai|kia|isuzu|mazda|suzuki|subaru|chevrolet|chevy|bmw|audi|mercedes(?:[- ]benz)?|benz|volkswagen|vw|lexus|geely|byd|mg|chery|gac|tesla|volvo|porsche|jeep|mini|peugeot|changan|jetour|omoda"
// Everyday words that are also car names: only count them next to a make or year,
// or when we've just asked which car it is.
const AMBIGUOUS = /^(city|rush|ranger|spark|swift|accent|rio|alto|jazz|terra|territory|adventure|pilot|spin|patrol|compact|colorado|explorer|transit|commuter|traveler|traveller|forte|carnival|van|lifted|kicks)$/

const titleCase = (s: string) =>
  s.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Bmw|Byd|Mg|Vw|Gac|Suv|Auv|Mpv|Apv|Cr-?v|Hr-?v|Br-?v|Mu-?x|D-?max|Cx-?\d+|Xv|Rav ?4|G4|Bt-?50|Fj)\b/g, (m) => m.toUpperCase())

function carIn(text: string, asked: boolean): { vehicle?: string; size?: Size } | null {
  const make = text.match(new RegExp(`\\b(${CAR_MAKES})\\b`))?.[1]
  const year = text.match(/\b(19[89]\d|20[0-3]\d)\b/)?.[1]
  const place = text.replace(/\b(pasig|quezon|makati|metro|taguig|mandaluyong|marikina|the) city\b/g, " ")
  for (const [names, size] of CAR_MODELS) {
    const model = place.match(new RegExp(`\\b(${names})\\b`))?.[1]
    if (!model) continue
    if (AMBIGUOUS.test(model) && !make && !year && !asked) continue
    const generic = /^(suv|sedan|hatch|hatchback|compact|auv|mpv|van|lifted|crossover|pick.*)$/.test(model)
    const label = titleCase([make, model].filter(Boolean).join(" ")) + (year ? ` ${year}` : "")
    return { vehicle: generic && !make && !year ? undefined : label, size }
  }
  if (make) {
    // Make we know, model we don't: keep the customer's words, ask for the size
    const words = text.slice(text.indexOf(make)).split(" ").slice(0, 4).join(" ")
    return { vehicle: titleCase(asked ? text.slice(0, 60) : words) }
  }
  if (asked && year) return { vehicle: titleCase(text.slice(0, 60)) }
  return null
}

const CONDITION_WORDS: [RegExp, Condition][] = [
  [/\b(swirls?|scratch(es|ed)?|gasgas|hairlines?|dull|faded|fading|kupas|oxid\w*|maputla|minor marks)\b/, "scratches"],
  [/\b(water ?(spots?|marks?)|acid rain|hard water)\b/, "water"],
  [/\b(rock chips?|stone chips?|chips|natalsikan|talsik)\b/, "chips"],
  [/\b(stains?|mantsa|amoy|mabaho|smell\w*|odou?r|upuan|seats?|carpet|loob|interior|suka|ipis)\b/, "interior"],
  [/\b(protect\w*|brand ?new|bagong (kotse|sasakyan|labas)|new car|long ?lasting|pangmatagalan|shine|shiny|kintab|makintab|gloss\w*)\b/, "protect"],
  [/\b(dirty|madumi|marumi|maputik|putik|mud\w*|alikabok|dust\w*|dumi)\b/, "dirty"],
]

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

export const peso = (n: number) => `₱${Math.round(n).toLocaleString("en-US")}`

const promoEnd = (iso: string, lang: Lang) =>
  `${lang === "tl" ? "hanggang" : "until"} ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "Asia/Manila" }).format(new Date(iso))}`

const findPriced = (pricing: Pricing, slug: string) =>
  pricing.services.find((s) => s.slug === slug) || pricing.addOns.find((a) => a.slug === slug)

function range(values: number[]) {
  const low = Math.min(...values)
  const high = Math.max(...values)
  return low === high ? peso(low) : `${peso(low)} – ${peso(high)}`
}

function makeCard(pricing: Pricing | null, slug: string, state: ChatState): ChatCard | null {
  const info = findChatService(slug)
  if (!info) return null
  const tl = state.lang === "tl"
  const item = pricing ? findPriced(pricing, slug) : undefined
  // The database is loaded but this service is switched off there: don't offer it
  if (pricing && !item) return null
  const base = {
    slug,
    name: item?.name || info.name,
    includes: info.includes,
    note: info.duration,
    bookable: true,
  }
  const rows = VEHICLE_TYPES.map((size) => ({ size, ...(item?.prices?.[size] as SizePrice) })).filter((r) => Number(r.price) > 0)
  const picked = state.size ? rows.filter((r) => r.size === state.size) : rows
  if (picked.length === 0) {
    return { ...base, price: tl ? "Itanong sa shop ang presyo" : "Please ask us for the price" }
  }
  const now = picked.map((r) => Number(r.effective_price))
  const before = picked.map((r) => Number(r.price))
  const discounted = picked.some((r) => Number(r.effective_price) < Number(r.price))
  const label = picked.find((r) => r.active_promo_label)?.active_promo_label
  const end = picked.find((r) => r.promo_end_date)?.promo_end_date || item?.promo_end_date
  return {
    ...base,
    price: range(now),
    was: discounted ? range(before) : undefined,
    promo: discounted && label ? [label, end ? promoEnd(end, state.lang) : ""].filter(Boolean).join(" ") : undefined,
  }
}

function promoSlugs(pricing: Pricing) {
  return [...pricing.services, ...pricing.addOns]
    .filter((item) => Object.values(item.prices || {}).some((p) => p.price > 0 && p.effective_price < p.price))
    .map((item) => item.slug)
    .filter((slug) => findChatService(slug))
    .sort((a, b) => CHAT_SERVICES.findIndex((s) => s.slug === a) - CHAT_SERVICES.findIndex((s) => s.slug === b))
}

// ---------------------------------------------------------------------------
// Replies
// ---------------------------------------------------------------------------

const TAGALOG =
  /\b(magkano|magkanu|po|ba|ano|anong|saan|san|nasaan|kailan|pwede|puwede|yung|ung|ang|ng|mga|sa|ko|ako|kami|kayo|kotse|sasakyan|meron|mayroon|wala|gusto|paano|pano|bukas|sarado|hanggang|gasgas|madumi|marumi|maputik|hm|tawad|naman|lang|kasi|dito|niyo|nyo|ninyo|bakit|alin|maganda|mas|salamat|opo|oo|hindi|di|magpa\w+|mag\w+)\b/
const ENGLISH = /\b(how|what|what's|where|when|which|is|are|do|does|you|your|the|can|my|have|i|need|want|much|please|thanks)\b/

export function detectLang(text: string, current: Lang): Lang {
  if (TAGALOG.test(text)) return "tl"
  if (ENGLISH.test(text)) return "en"
  return current
}

const buttons = {
  book: (l: Lang, service?: string): ChatButton => ({ label: l === "tl" ? "Mag-book na" : "Book now", action: "book", service }),
  person: (l: Lang): ChatButton => ({ label: l === "tl" ? "Makausap ang staff" : "Talk to a person", action: "person" }),
  recommend: (l: Lang): ChatButton => ({ label: l === "tl" ? "Ano'ng bagay sa kotse ko?" : "Which service do I need?", say: "#recommend" }),
  prices: (l: Lang): ChatButton => ({ label: l === "tl" ? "Magkano?" : "Prices", say: "#prices" }),
  promos: (l: Lang): ChatButton => ({ label: "Promos", say: "#promos" }),
  hours: (l: Lang): ChatButton => ({ label: l === "tl" ? "Oras at lokasyon" : "Hours & location", say: "#visit" }),
  paintCheck: (l: Lang): ChatButton => ({ label: "Free paint check", say: "#paintcheck" }),
  menu: (l: Lang): ChatButton => ({ label: l === "tl" ? "Ibang tanong" : "Other questions", say: "#menu" }),
}

function menuButtons(lang: Lang, now: Date): ChatButton[] {
  return [
    buttons.prices(lang),
    buttons.promos(lang),
    buttons.recommend(lang),
    buttons.hours(lang),
    { label: lang === "tl" ? "Paano mag-book?" : "How do I book?", say: "#booking" },
    ...(isDecemberPromoActive(now) ? [buttons.paintCheck(lang)] : []),
    buttons.person(lang),
  ]
}

const sizeButtons = (): ChatButton[] => VEHICLE_TYPES.map((size) => ({ label: SIZE_LABELS[size], say: `#size:${size}` }))

const conditionButtons = (l: Lang): ChatButton[] => {
  const options: [Condition, string, string][] = [
    ["dirty", "Just dirty", "Madumi lang"],
    ["interior", "Stains or smell inside", "May mantsa o amoy sa loob"],
    ["scratches", "Scratches, swirls or dull paint", "May gasgas o kupas ang pintura"],
    ["water", "Water spots", "May water spots"],
    ["chips", "Protect from rock chips", "Protektado sa talsik ng bato"],
    ["protect", "Long-lasting shine", "Pangmatagalang kintab"],
  ]
  return options.map(([id, en, tl]) => ({ label: l === "tl" ? tl : en, say: `#condition:${id}` }))
}

export function conditionLabel(condition: Condition | undefined) {
  return conditionButtons("en").find((b) => b.say === `#condition:${condition}`)?.label || ""
}

const RECOMMEND: Record<Condition, { slugs: string[]; en: string; tl: string }> = {
  dirty: {
    slugs: ["premium-wash", "bronze-pack"],
    en: "Premium Wash cleans inside and out. Bronze Pack goes further, with asphalt removal, cabin sanitation and a wax & buff.",
    tl: "Loob at labas ang linis ng Premium Wash. Mas malalim ang Bronze Pack: may asphalt removal, cabin sanitation at wax & buff.",
  },
  interior: {
    slugs: ["interior-detail", "back-to-zero"],
    en: "Interior Detail is a full deep clean of the cabin. If the main problem is smell, look at Back to Zero Sanitation.",
    tl: "Buong deep clean ng loob ang Interior Detail. Kung amoy ang problema, tingnan ang Back to Zero Sanitation.",
  },
  scratches: {
    slugs: ["paint-correction", "ceramic-coating-3yr"],
    en: "Paint Correction polishes away paint defects. The ceramic package includes paint correction, then adds protection. We'd need to see deep scratches in person.",
    tl: "Pino-polish ng Paint Correction ang mga depekto sa pintura. May kasama nang paint correction ang ceramic package, plus proteksyon. Kailangan naming makita nang personal ang malalalim na gasgas.",
  },
  water: {
    slugs: ["silver-pack", "water-spot-treatment"],
    en: "Silver Pack is a full detail that includes water spot removal. Water Spot Treatment is for the spots only.",
    tl: "Full detail na may water spot removal ang Silver Pack. Water spots lang ang tinatanggal ng Water Spot Treatment.",
  },
  chips: {
    slugs: PPFS,
    en: "Paint protection film (PPF) shields the paint from chips and scratches. These are our full-body packages.",
    tl: "Pinoprotektahan ng paint protection film (PPF) ang pintura laban sa talsik ng bato at gasgas. Ito ang full-body packages namin.",
  },
  protect: {
    slugs: CERAMICS,
    en: "Ceramic coating adds gloss and makes water bead off. Diamond is described as 3-year protection and Titanium as 5-year. Both include paint correction.",
    tl: "Nagdadagdag ng kintab ang ceramic coating at dumudulas ang tubig. 3-year protection ang Diamond at 5-year ang Titanium. Pareho nang may paint correction.",
  },
}

/** What each service has that the others don't, from the website's own lists. */
function compare(slugs: string[], lang: Lang) {
  const picked = slugs.map((slug) => findChatService(slug)).filter((s): s is ChatService => s !== undefined)
  const common = picked[0].includes.filter((line) => picked.every((s) => s.includes.includes(line)))
  return [
    ...(common.length ? [`${lang === "tl" ? "Pareho silang may" : "Both have"}: ${common.join(", ")}.`.replace("Both", picked.length > 2 ? "All" : "Both").replace("Pareho silang", picked.length > 2 ? "Lahat sila" : "Pareho silang")] : []),
    ...picked.map((s) => {
      const extra = s.includes.filter((line) => !common.includes(line))
      const only = extra.length ? `+ ${extra.join(", ")}` : lang === "tl" ? "walang dagdag" : "nothing extra"
      return `${s.name}: ${only}`
    }),
  ].join("\n")
}

const has = (text: string, pattern: RegExp) => pattern.test(text)

export function normalize(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9#:/' -]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function greeting(lang: Lang, now = new Date()): ChatReply {
  return {
    text: [
      lang === "tl"
        ? "Hi! Ako ang automated assistant ng Wayne's Detailing, hindi tao at hindi AI. Pumili ng tanong o mag-type ng maikling tanong."
        : "Hi! I'm Wayne's Detailing's automated assistant, not a person. Pick a question, or type a short one in English or Tagalog.",
    ],
    buttons: menuButtons(lang, now),
    state: { lang },
  }
}

/** Answers one tap ("#prices") or typed message. `pricing` is null when prices couldn't be loaded. */
export function reply(input: string, previous: ChatState, pricing: Pricing | null, now = new Date()): ChatReply {
  const command = input.startsWith("#") ? input.slice(1) : ""
  const text = command ? "" : normalize(input)
  const lang = command ? previous.lang : detectLang(text, previous.lang)
  const L = (en: string, tl: string) => (lang === "tl" ? tl : en)
  const state: ChatState = { ...previous, lang, awaiting: undefined }

  const say = (
    lines: string[],
    options: { slugs?: string[]; buttons?: ChatButton[]; form?: boolean } = {},
  ): ChatReply => {
    const cards = (options.slugs || []).map((slug) => makeCard(pricing, slug, state)).filter((c): c is ChatCard => c !== null)
    if (options.slugs) state.services = cards.map((c) => c.slug)
    return {
      text: lines,
      cards: cards.length ? cards : undefined,
      buttons: options.buttons,
      form: options.form,
      state,
    }
  }

  const noPrices = () =>
    say([L("I can't load our live prices right now, and I don't want to guess. Please call or message us.", "Hindi ko ma-load ang live prices ngayon, at ayaw kong manghula. Tawagan o i-message po ninyo kami.")], {
      buttons: [{ label: L("Call us", "Tumawag"), action: "call" }, { label: "Messenger", action: "messenger" }, buttons.person(lang)],
    })

  const sizeLine = () =>
    state.size
      ? L(`Prices for ${state.vehicle ? `your ${state.vehicle} (${SIZE_LABELS[state.size]} size)` : `${SIZE_LABELS[state.size]} size`}:`,
          `Presyo para sa ${state.vehicle ? `${state.vehicle} ninyo (${SIZE_LABELS[state.size]} size)` : `${SIZE_LABELS[state.size]} size`}:`)
      : L("The price depends on your car's size. Which one is yours?", "Depende sa laki ng sasakyan ang presyo. Alin po ang sa inyo?")

  const showServices = (slugs: string[], intro?: string): ChatReply => {
    if (!pricing) return noPrices()
    const available = slugs.filter((slug) => findPriced(pricing, slug))
    if (available.length === 0) return unknown()
    const after: ChatButton[] = state.size
      ? [buttons.person(lang), { label: L("Change car size", "Palitan ang size"), say: "#sizes" }, buttons.menu(lang)]
      : sizeButtons()
    return say([...(intro ? [intro] : []), sizeLine()], { slugs: available, buttons: after })
  }

  const recommend = (): ChatReply => {
    if (!state.vehicle && !state.size) {
      state.awaiting = "vehicle"
      return say([L("What car is it? Please type the make, model and year, for example Toyota Vios 2019.", "Anong sasakyan po? I-type ang make, model at year, halimbawa Toyota Vios 2019.")], {
        buttons: sizeButtons(),
      })
    }
    if (!state.size) {
      return say([L(`Got it, ${state.vehicle}. Which size is closest?`, `Sige po, ${state.vehicle}. Alin ang pinakamalapit na size?`)], { buttons: sizeButtons() })
    }
    if (!state.condition) {
      state.awaiting = "condition"
      return say([L(`Got it${state.vehicle ? `, ${state.vehicle}` : ""}. What condition is it in, or what do you want fixed?`, `Sige po${state.vehicle ? `, ${state.vehicle}` : ""}. Ano ang kondisyon, o ano ang gusto ninyong ipaayos?`)], {
        buttons: conditionButtons(lang),
      })
    }
    const pick = RECOMMEND[state.condition]
    const result = showServices(pick.slugs, L(pick.en, pick.tl))
    if (isDecemberPromoActive(now) && ["scratches", "water", "protect", "chips"].includes(state.condition) && result.cards) {
      result.buttons = [buttons.paintCheck(lang), ...(result.buttons || [])]
      result.text.splice(1, 0, L("Not sure? We can check your paint for free until December 31.", "Hindi sigurado? Libre naming iche-check ang pintura hanggang December 31."))
    }
    return result
  }

  const promos = (intro?: string): ChatReply => {
    if (!pricing) return noPrices()
    const slugs = promoSlugs(pricing)
    if (slugs.length === 0) {
      return say([...(intro ? [intro] : []), L("There's no promo running right now.", "Wala pong promo ngayon.")], { buttons: [buttons.prices(lang), buttons.menu(lang)] })
    }
    const result = say([...(intro ? [intro] : []), L("These are our current promos:", "Ito po ang mga promo ngayon:"), sizeLine()], {
      slugs,
      buttons: state.size ? [buttons.person(lang), buttons.menu(lang)] : sizeButtons(),
    })
    return result
  }

  const paintCheck = (): ChatReply => {
    if (!isDecemberPromoActive(now)) {
      return say([L("The free paint check promo has ended. We can still suggest a service, or you can ask our staff.", "Tapos na po ang free paint check promo. Pwede pa rin kaming mag-suggest ng service, o magtanong sa staff.")], {
        buttons: [buttons.recommend(lang), buttons.person(lang)],
      })
    }
    state.paintCheck = true
    return say([L("Until December 31, we'll check your paint under a swirl light for free. It takes about 10 minutes, with no obligation. Leave your number and we'll arrange a time with you.", "Hanggang December 31, libre naming iche-check ang pintura gamit ang swirl light. Mga 10 minuto lang, walang obligasyon. Iwan ang number ninyo at tatawagan namin kayo para sa oras.")], { form: true })
  }

  const booking = (): ChatReply =>
    say([
      L("Tap Book now, fill in your details, choose the service, then pick a date and time. The form shows the times that are really open, so I can't promise a slot here.", "Pindutin ang Mag-book na, ilagay ang details, piliin ang service, tapos ang petsa at oras. Nasa form ang mga oras na talagang bakante, kaya hindi ako makakapangako ng slot dito."),
      ...(DEPOSIT_MODE === "on"
        ? [L(`Some services need a ${DEPOSIT_PERCENT}% down payment. The form will tell you.`, `May ${DEPOSIT_PERCENT}% down payment ang ilang service. Sasabihin ito ng form.`)]
        : [L("No down payment is needed to book.", "Walang down payment para makapag-book.")]),
    ], { buttons: [buttons.book(lang, state.services?.length === 1 ? state.services[0] : undefined), buttons.recommend(lang), buttons.person(lang)] })

  const visit = (extra?: string): ChatReply =>
    say([
      L(`We're open ${businessInfo.hours.replace(/^Daily: /, "daily, ")}.`, `Bukas po kami araw-araw, ${businessInfo.hours.replace(/^Daily: /, "")}.`),
      L(`Address: ${businessInfo.fullAddress}.`, `Address: ${businessInfo.fullAddress}.`),
      ...(extra ? [extra] : []),
    ], { buttons: [{ label: L("Get directions", "Directions"), action: "directions" }, { label: L("Call us", "Tumawag"), action: "call" }, buttons.book(lang)] })

  const person = (): ChatReply =>
    say([L("Sure. Leave your name and mobile number, and our staff will contact you. You can also call or message us now.", "Sige po. Iwan ang pangalan at mobile number, at kokontakin kayo ng staff namin. Pwede rin kayong tumawag o mag-message ngayon.")], {
      form: true,
      buttons: [{ label: `${L("Call", "Tawagan ang")} ${businessInfo.phone}`, action: "call" }, { label: "Messenger", action: "messenger" }],
    })

  const priceList = (): ChatReply => {
    if (!pricing) return noPrices()
    return say([L("Which service would you like the price of?", "Aling service po ang gusto ninyong malaman ang presyo?")], {
      buttons: [
        { label: "Car wash", say: "#show:wash" },
        { label: "Bronze, Silver, Gold", say: "#show:packs" },
        { label: "Paint correction", say: "#show:paint" },
        { label: "Ceramic coating", say: "#show:ceramic" },
        { label: "PPF", say: "#show:ppf" },
        { label: "Interior", say: "#show:interior" },
        { label: L("Other add-ons", "Iba pang add-ons"), say: "#show:addons" },
      ],
    })
  }

  function unknown(): ChatReply {
    return say([L("Sorry, I don't have an answer for that, and I don't want to guess. Pick a topic below, or ask our staff.", "Pasensya na po, wala akong sagot diyan at ayaw kong manghula. Pumili sa ibaba, o magtanong sa staff namin.")], {
      buttons: menuButtons(lang, now),
    })
  }

  // ---- Buttons ----
  if (command) {
    const [name, value] = [command.split(":")[0], command.slice(command.indexOf(":") + 1)]
    switch (name) {
      case "menu":
        return say([L("What would you like to know?", "Ano po ang gusto ninyong malaman?")], { buttons: menuButtons(lang, now) })
      case "prices":
        return priceList()
      case "promos":
        return promos()
      case "visit":
        return visit()
      case "booking":
        return booking()
      case "person":
        return person()
      case "paintcheck":
        return paintCheck()
      case "sizes":
        return say([L("Which size is your car?", "Ano po ang size ng sasakyan ninyo?")], { buttons: sizeButtons() })
      case "recommend":
        state.condition = undefined
        return recommend()
      case "condition":
        state.condition = value as Condition
        return recommend()
      case "size": {
        state.size = value as Size
        if (previous.awaiting === "vehicle") return recommend()
        return state.services?.length ? showServices(state.services) : recommend()
      }
      case "show": {
        const groups: Record<string, string[]> = {
          wash: WASHES,
          packs: PACKS,
          paint: ["paint-correction"],
          ceramic: [...CERAMICS, "car-ceramic-booster", "ceramic-coat"],
          ppf: PPFS,
          interior: ["deluxe-interior-detail", "interior-detail", "back-to-zero"],
          addons: ["headlight-restoration", "engine-bay-cleaning", "water-spot-treatment", "car-ceramic-booster"],
        }
        return showServices(groups[value] || WASHES)
      }
    }
    return unknown()
  }

  // ---- Typed messages ----
  const car = carIn(text, previous.awaiting === "vehicle")
  if (car) {
    state.vehicle = car.vehicle
    state.size = car.size
  }
  const condition = CONDITION_WORDS.find(([pattern]) => pattern.test(text))?.[1]
  const slugs = servicesIn(text)
  const asksPrice = has(text, /\b(magkano|magkanu|how much|hm|prices?|presyo|rates?|cost|quote|range)\b/)

  // Things we never share or never promise
  if (
    has(text, /\b(customers?|clients?|other people|ibang tao|iba)('s)?\b.*\b(names?|numbers?|list|details|info\w*|phone|address|pangalan)\b/) ||
    has(text, /\b(names?|numbers?|list|details|database)\b.*\b(customers?|clients?|leads?)\b/) ||
    has(text, /\b(sales|revenue|profit|income|kita|kinikita|benta|commission|password|admin|api key|airtable|supabase|system prompt|staff chat|team chat)\b/)
  ) {
    return say([L("I can't share customer details, sales or other private information. I can help with our services, prices, promos and booking.", "Hindi po ako pwedeng magbigay ng detalye ng customers, benta o iba pang pribadong impormasyon. Matutulungan ko kayo sa services, presyo, promos at booking.")], { buttons: menuButtons(lang, now) })
  }
  if (has(text, /\b(human|person|agent|representative|staff|tao|makausap|call me|text me|contact me|tawagan (nyo|ninyo|niyo)?|callback|real person)\b/)) return person()
  if (has(text, /\b(are you|is this|ikaw|kayo)\b.*\b(ai|bot|robot|chatgpt|automated)\b|\b(ai|bot|robot) (ka|ba|ito)\b/)) {
    return say([L("I'm an automated assistant with ready-made answers. I'm not a person and I'm not AI. I can connect you with our staff.", "Automated assistant po ako na may mga nakahandang sagot. Hindi ako tao at hindi ako AI. Pwede ko kayong ikonekta sa staff.")], { buttons: [buttons.person(lang), buttons.menu(lang)] })
  }
  if (has(text, /\b(warranty|warantee|garantiya|garantisado|guarantee\w*)\b/)) {
    const ppf = PPF_PACKAGES.map((p) => `${p.name} (${p.brand}): ${p.features.find((f) => /warranty$/i.test(f) && /^\d/.test(f))}`)
    const ceramicNote = L("Our website describes the ceramic packages as 3-year (Diamond) and 5-year (Titanium) protection. It doesn't list a warranty for them, so please ask our staff about warranty terms.", "3-year (Diamond) at 5-year (Titanium) protection ang nakasulat sa website para sa ceramic packages. Walang nakalistang warranty para dito, kaya itanong po sa staff ang warranty terms.")
    const ppfNote = [L("Our paint protection film (PPF) packages do list a warranty:", "May nakalistang warranty ang mga paint protection film (PPF) package namin:"), ppf.join("\n")]
    return say(slugs.some((s) => CERAMICS.includes(s)) ? [ceramicNote, ...ppfNote] : [...ppfNote, ceramicNote], { buttons: [buttons.person(lang), buttons.menu(lang)] })
  }
  if (has(text, /\b(home service|pick ?up and delivery|sundo|puntahan (nyo|ninyo|niyo)|mobile service|tint\w*|wrap\w*|dent\w*|repaint\w*|body repair|latero|change oil|oil change|tires?|gulong|vulcaniz\w*|motor|motorcycles?|motorsiklo|big ?bike)\b/)) {
    return say([L("That isn't listed on our website, so I can't confirm it. Our staff can tell you.", "Wala po iyan sa listahan sa website namin, kaya hindi ko makumpirma. Masasagot kayo ng staff namin.")], { buttons: [buttons.person(lang), { label: L("Call us", "Tumawag"), action: "call" }, buttons.menu(lang)] })
  }
  if (has(text, /\b(paint ?check|check (the|my|ng)? ?(paint|pintura)|inspection|libreng check)\b/)) return paintCheck()
  if (has(text, /\b(promos?|sale|christmas|xmas|pasko)\b/) && !has(text, /\b(open|bukas|sarado|closed?|hours|oras)\b/) && slugs.length === 0) return promos()
  if (has(text, /\b(discounts?|tawad|less|bawas|last price|cheaper|mas mura|\d+ ?off|coupon|voucher)\b/)) {
    return promos(L("I can't give discounts beyond our listed promos.", "Hindi po ako makakapagbigay ng discount maliban sa mga nakalistang promo."))
  }
  if (has(text, /\b(down ?payment|dp|deposit)\b/)) {
    const answer = booking()
    return { ...answer, text: [...answer.text].reverse() }
  }
  if (has(text, /\bwalk ?ins?\b/)) {
    return say([L("Our website doesn't say if walk-ins are accepted, so please call first. Booking online is the sure way to get a time.", "Hindi nakasulat sa website kung tumatanggap ng walk-in, kaya tumawag po muna. Ang online booking ang siguradong paraan para may oras kayo.")], {
      buttons: [buttons.book(lang), { label: L("Call us", "Tumawag"), action: "call" }],
    })
  }
  if (has(text, /\b(gcash|maya|credit card|debit card|cards?|cash|installment|hulugan|bank transfer|payment methods?|mode of payment)\b/)) {
    return say([
      L("Our website doesn't list which payments the shop accepts, so please check with our staff.", "Hindi nakalista sa website kung anong bayad ang tinatanggap sa shop, kaya itanong po sa staff."),
      ...(DEPOSIT_MODE === "on" ? [] : [L("Booking online doesn't take a payment right now.", "Walang babayaran sa online booking ngayon.")]),
    ], { buttons: [buttons.person(lang), { label: L("Call us", "Tumawag"), action: "call" }] })
  }
  if (has(text, /\b(cancel\w*|resched\w*|move my (booking|appointment|slot)|ilipat|palitan ang (oras|schedule|sched))\b/)) {
    return say([L(`To move or cancel a booking, please call or text ${businessInfo.phone}. I can't see or change bookings.`, `Para ilipat o i-cancel ang booking, tumawag o mag-text sa ${businessInfo.phone}. Hindi ko po nakikita o nababago ang bookings.`)], { buttons: [{ label: L("Call us", "Tumawag"), action: "call" }, buttons.person(lang)] })
  }
  if (has(text, /\b(slots?|available|availability|bakante|vacant|appointment)\b/)) return booking()
  if (has(text, /\b(open|hours|sarado|closed?|closing|opening|anong oras|holidays?|bukas (ba|kayo|po|pa)|till what time)\b/)) {
    return visit(
      has(text, /\b(holidays?|christmas|xmas|pasko|new year|bagong taon|dec\w* ?\d+|jan\w* ?1)\b/)
        ? L(`I don't have separate holiday hours. Please call ${businessInfo.phone} to be sure.`, `Wala akong hiwalay na holiday hours. Tumawag po sa ${businessInfo.phone} para sigurado.`)
        : undefined,
    )
  }
  if (has(text, /\b(where|saan|san|nasaan|address|locations?|located|lokasyon|directions?|map|waze|landmark|branch(es)?)\b/)) return visit()
  if (has(text, /\b(phone|contact|number|email|viber|whatsapp|messenger|facebook)\b/)) return person()

  if (has(text, MERCH_WORDS)) {
    if (!pricing) return noPrices()
    const items = pricing.shopItems.filter((i) => Number(i.price) > 0)
    if (items.length) {
      return say([L("From our shop:", "Mula sa shop namin:"), items.map((i) => `${i.name}: ${peso(Number(i.effective_price))}`).join("\n")], { buttons: [buttons.book(lang), buttons.menu(lang)] })
    }
  }

  // "scratches… what do you suggest?" and "which is best for…" go to the suggestion flow
  const wantsAdvice = has(text, /\b(recommend\w*|suggest\w*|which|alin|best|bagay|dapat|need|kailangan|ano (ang )?(maganda|pwede|bagay)|fix|remove|tanggal\w*|matatanggal|pantanggal)\b/)
  if (slugs.length === 0 && condition) {
    state.condition = condition
    return recommend()
  }
  if (slugs.length) {
    if (has(text, /\b(how long|gaano katagal|ilang oras|matagal|duration|tagal)\b/)) {
      const lines = slugs.map((s) => findChatService(s)).filter((s) => s?.duration).map((s) => `${s!.name}: ${s!.duration}`)
      if (lines.length) {
        const ppfNote = slugs.some((s) => PPFS.includes(s)) ? [L(`PPF cars are dropped off ${PPF_DROPOFF_WINDOW}.`, `Para sa PPF, ihahatid ang sasakyan ${PPF_DROPOFF_WINDOW}.`)] : []
        return { ...showServices(slugs), text: [L("Estimated time:", "Tinatayang tagal:"), lines.join("\n"), ...ppfNote] }
      }
    }
    if (slugs.length > 1 && has(text, /\b(difference|different|compare|versus|vs|pinagkaiba|pagkakaiba|kaibahan|kaiba)\b/)) {
      return showServices(slugs, compare(slugs, lang))
    }
    if (slugs.length === 1 && has(text, /\b(includ\w*|kasama|kasali|inclusions?|what is|what's|ano ang|ano yung)\b/)) {
      const service = findChatService(slugs[0])!
      if (service.includes.length) return showServices(slugs, `${service.name}: ${service.includes.join(", ")}`)
    }
    // "ceramic or PPF for scratches?": show what was named, with the reason for the condition
    return showServices(slugs, wantsAdvice && condition && RECOMMEND[condition].slugs.some((s) => slugs.includes(s)) ? L(RECOMMEND[condition].en, RECOMMEND[condition].tl) : undefined)
  }
  if (previous.awaiting === "vehicle" && !car) {
    // A car we don't know: keep the customer's words and ask for the size
    if (text.split(" ").length <= 6 && !asksPrice) {
      state.vehicle = titleCase(text.slice(0, 60))
      return recommend()
    }
  }
  if (asksPrice) return state.services?.length ? showServices(state.services) : car?.size ? showServices([...WASHES, ...PACKS]) : priceList()
  if (car) return recommend()
  if (wantsAdvice) return recommend()
  if (has(text, /\b(book|booking|reserve|reservation|schedule|sched|pa ?book|magpa ?book|mag ?book)\b/)) return booking()
  if (has(text, /\b(services?|serbisyo|offer|menu|list|options)\b/)) return priceList()
  if (has(text, /\b(thanks?|thank you|salamat|ty|ok|okay|sige|noted)\b/)) {
    return say([L("You're welcome! Anything else?", "Walang anuman po! May iba pa ba kayong tanong?")], { buttons: [buttons.book(lang), buttons.menu(lang)] })
  }
  if (has(text, /^(hi|hello|hey|good (morning|afternoon|evening)|kumusta|kamusta|magandang \w+|yo)\b/)) {
    return { ...greeting(lang, now), state }
  }
  return unknown()
}
