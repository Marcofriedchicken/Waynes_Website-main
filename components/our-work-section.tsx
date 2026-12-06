"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Instagram, Play } from "lucide-react"
import { businessInfo } from "@/lib/site-info"
import { workVideos, embedUrl, postUrl } from "@/lib/work-videos"
import { instagramEmbedUrl, type InstagramVideo } from "@/lib/instagram-shared"
import { ScrollCarousel } from "@/components/scroll-carousel"

function TikTokIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.6c.27 0 .53.04.77.12V9.77a5.68 5.68 0 0 0-.77-.05 5.69 5.69 0 1 0 5.69 5.69V9.01a7.34 7.34 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.25-1.48z" />
    </svg>
  )
}

type Card =
  | { kind: "tiktok"; key: string; embed: string; link: string }
  | { kind: "instagram"; key: string; embed: string; link: string; thumbnail: string | null; caption: string }

// TikTok videos stay as listed in lib/work-videos.ts; Instagram videos come in automatically.
const tiktokCards: Card[] = workVideos
  .filter((v) => v.platform === "tiktok")
  .map((v) => ({ kind: "tiktok", key: `tiktok-${v.id}`, embed: embedUrl(v), link: postUrl(v) }))

const savedInstagramCards: Card[] = workVideos
  .filter((v) => v.platform === "instagram")
  .map((v) => ({ kind: "instagram", key: `ig-${v.id}`, embed: embedUrl(v), link: postUrl(v), thumbnail: null, caption: "" }))

function toCard(video: InstagramVideo): Card {
  return {
    kind: "instagram",
    key: `ig-${video.id}`,
    embed: instagramEmbedUrl(video.permalink),
    link: video.permalink,
    thumbnail: video.thumbnail,
    caption: video.caption,
  }
}

function VideoCard({ card }: { card: Card }) {
  // Instagram videos with a cover image load the player only when tapped, so a long list stays fast.
  const [playing, setPlaying] = useState(false)
  const showCover = card.kind === "instagram" && card.thumbnail && !playing
  const platform = card.kind === "instagram" ? "Instagram" : "TikTok"

  return (
    <div className="snap-start shrink-0 w-[300px] rounded-2xl overflow-hidden border border-[#2A2A2A] bg-[#111111]">
      {showCover ? (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group relative block w-full h-[540px] bg-black"
          aria-label="Play video"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={card.thumbnail!}
            alt={card.caption ? card.caption.slice(0, 120) : "Wayne's Detailing video"}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          <span className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="w-16 h-16 rounded-full bg-[#ED0407] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Play className="w-7 h-7 text-white fill-white ml-1" />
            </span>
          </span>
          {card.caption && (
            <span className="absolute bottom-0 inset-x-0 p-4 pt-10 text-left text-sm text-white/90 bg-gradient-to-t from-black/90 to-transparent line-clamp-3">
              {card.caption}
            </span>
          )}
        </button>
      ) : (
        <iframe
          src={card.embed}
          title={`Wayne's Detailing ${platform} video`}
          className="w-full h-[540px] block bg-black"
          loading="lazy"
          scrolling="no"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
        />
      )}
      <a
        href={card.link}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 py-3 text-sm font-semibold text-white/70 hover:text-[#D4A843] transition-colors border-t border-[#2A2A2A]"
      >
        {card.kind === "instagram" ? <Instagram className="w-4 h-4" /> : <TikTokIcon />}
        Watch on {platform}
      </a>
    </div>
  )
}

export function OurWorkSection() {
  const [instagramCards, setInstagramCards] = useState<Card[]>(savedInstagramCards)

  useEffect(() => {
    let active = true
    fetch("/api/instagram")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { source: string; videos: InstagramVideo[] } | null) => {
        if (active && data?.source === "instagram" && data.videos.length) setInstagramCards(data.videos.map(toCard))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const cards = [...tiktokCards, ...instagramCards]
  if (!cards.length) return null

  return (
    <section id="our-work" className="py-24 bg-[#0A0A0A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <span className="text-[#D4A843] text-sm font-bold tracking-widest uppercase">Before &amp; After</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-3 mb-4">
            See Our <span className="text-[#ED0407]">Work</span>
          </h2>
          <p className="text-white/60 max-w-2xl mx-auto">
            Real cars, real transformations. Watch what we do from start to finish.
          </p>
        </motion.div>

        <ScrollCarousel label="Our work videos">
          {cards.map((card) => (
            <VideoCard key={card.key} card={card} />
          ))}
        </ScrollCarousel>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href={businessInfo.tiktokUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-xl bg-[#ED0407] text-white font-bold hover:bg-[#ED0407]/90 transition-colors"
          >
            More on TikTok
          </a>
          <a
            href={businessInfo.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-xl border border-[#2A2A2A] text-white/80 font-bold hover:border-[#D4A843]/60 hover:text-white transition-colors"
          >
            Follow on Instagram
          </a>
        </div>
      </div>
    </section>
  )
}
