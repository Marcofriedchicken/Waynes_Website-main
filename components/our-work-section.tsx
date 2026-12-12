"use client"

import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { Instagram } from "lucide-react"
import { businessInfo } from "@/lib/site-info"
import { workVideos, embedUrl, postUrl, type WorkVideo } from "@/lib/work-videos"
import { ScrollCarousel } from "@/components/scroll-carousel"

function TikTokIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.6c.27 0 .53.04.77.12V9.77a5.68 5.68 0 0 0-.77-.05 5.69 5.69 0 1 0 5.69 5.69V9.01a7.34 7.34 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.25-1.48z" />
    </svg>
  )
}

// Only load a video's embed when its card is close to being seen: the section is
// within ~800px of the screen vertically AND the card is within ~2 cards of the
// visible part of the carousel. Instagram/TikTok embeds are heavy, so loading all
// of them on page open slows the homepage down. Once loaded, a card stays loaded.
function useNearView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const card = ref.current
    const track = card?.parentElement
    if (!card || !track || near) return
    if (typeof IntersectionObserver === "undefined") {
      setNear(true)
      return
    }

    let sectionNear = false
    let cardNear = false
    const check = () => {
      if (sectionNear && cardNear) setNear(true)
    }

    const sectionObserver = new IntersectionObserver(
      ([entry]) => {
        sectionNear = entry.isIntersecting
        check()
      },
      { rootMargin: "800px 0px" },
    )
    const cardObserver = new IntersectionObserver(
      ([entry]) => {
        cardNear = entry.isIntersecting
        check()
      },
      { root: track, rootMargin: "0px 650px" },
    )
    sectionObserver.observe(track)
    cardObserver.observe(card)
    return () => {
      sectionObserver.disconnect()
      cardObserver.disconnect()
    }
  }, [near])

  return { ref, near }
}

function VideoCard({ video }: { video: WorkVideo }) {
  const platform = video.platform === "instagram" ? "Instagram" : "TikTok"
  const { ref, near } = useNearView<HTMLDivElement>()
  return (
    <div ref={ref} className="snap-start shrink-0 w-[300px] rounded-2xl overflow-hidden border border-[#2A2A2A] bg-[#111111]">
      {near ? (
        <iframe
          src={embedUrl(video)}
          title={`Wayne's Detailing ${platform} video`}
          className="w-full h-[540px] block bg-black"
          scrolling="no"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <div className="w-full h-[540px] bg-[#0d0d0d] flex items-center justify-center" aria-hidden="true">
          <div className="w-10 h-10 rounded-full border-2 border-white/10 border-t-[#D4A843] animate-spin" />
        </div>
      )}
      <a
        href={postUrl(video)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 py-3 text-sm font-semibold text-white/70 hover:text-[#D4A843] transition-colors border-t border-[#2A2A2A]"
      >
        {video.platform === "instagram" ? <Instagram className="w-4 h-4" /> : <TikTokIcon />}
        Watch on {platform}
      </a>
    </div>
  )
}

export function OurWorkSection() {
  if (!workVideos.length) return null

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
          {workVideos.map((video) => (
            <VideoCard key={`${video.platform}-${video.id}`} video={video} />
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
