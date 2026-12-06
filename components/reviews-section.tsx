"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Quote, Star } from "lucide-react"
import { reviews, type Review } from "@/lib/reviews-data"
import { businessInfo } from "@/lib/site-info"
import { ScrollCarousel } from "@/components/scroll-carousel"

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

const LONG_REVIEW = 320

function ReviewCard({ review }: { review: Review }) {
  const [expanded, setExpanded] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const isLong = review.text.length > LONG_REVIEW

  const avatar =
    review.avatar && !avatarFailed ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={review.avatar}
        alt=""
        className="w-10 h-10 rounded-full object-cover"
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setAvatarFailed(true)}
      />
    ) : (
      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#ED0407] to-[#D4A843] flex items-center justify-center text-white font-bold text-sm">
        {getInitials(review.author_name)}
      </div>
    )

  return (
    <div className="snap-start shrink-0 w-[85%] sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] relative flex flex-col bg-gradient-to-br from-[#111111] to-[#0A0A0A] rounded-2xl p-6 border border-[#2A2A2A] hover:border-[#D4A843]/30 transition-all duration-300">
      <Quote className="absolute top-4 right-4 w-8 h-8 text-[#D4A843]/20" />

      <div className="flex items-center justify-between gap-4 mb-4 pr-10">
        <div className="flex gap-1" aria-label={`${review.rating} out of 5 stars`}>
          {Array.from({ length: Math.round(review.rating) }).map((_, i) => (
            <Star key={i} className="w-4 h-4 fill-[#D4A843] text-[#D4A843]" />
          ))}
        </div>
        <div className="text-white/50 text-sm uppercase tracking-[0.14em]">{review.date}</div>
      </div>

      <p className={`text-white/80 text-sm leading-relaxed whitespace-pre-line ${isLong && !expanded ? "line-clamp-6" : ""}`}>
        &quot;{review.text}&quot;
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="self-start mt-2 text-sm font-semibold text-[#D4A843] hover:underline"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}

      <div className="flex items-center gap-3 mt-auto pt-6">
        {avatar}
        <div>
          {review.profileUrl ? (
            <a href={review.profileUrl} target="_blank" rel="noopener noreferrer" className="text-white font-semibold hover:text-[#D4A843]">
              {review.author_name}
            </a>
          ) : (
            <div className="text-white font-semibold">{review.author_name}</div>
          )}
          <div className="text-white/50 text-sm">{review.source}</div>
        </div>
      </div>
    </div>
  )
}

export function ReviewsSection() {
  const visibleReviews = reviews
  const reviewsUrl = businessInfo.googleReviewsUrl

  const content = !visibleReviews.length ? (
    <motion.div
      className="rounded-2xl border border-[#2A2A2A] bg-gradient-to-br from-[#111111] to-[#0A0A0A] p-10"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
    >
      <div className="mb-6">
        <Quote className="w-10 h-10 text-[#D4A843]/20" />
      </div>
      <h3 className="text-3xl font-black text-white mb-4">Reviews coming soon</h3>
      <p className="text-white/60 max-w-2xl leading-relaxed">We&apos;d love to hear how we did.</p>
    </motion.div>
  ) : (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
    >
      <ScrollCarousel label="Customer reviews">
        {visibleReviews.map((review) => (
          <ReviewCard key={review.author_name} review={review} />
        ))}
      </ScrollCarousel>
    </motion.div>
  )

  return (
    <section id="reviews" className="py-24 bg-[#0A0A0A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <span className="text-[#D4A843] text-sm font-bold tracking-widest uppercase">
            Testimonials
          </span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-3 mb-4">
            What Our <span className="text-[#ED0407]">Clients</span> Say
          </h2>
          <p className="text-white/60 max-w-2xl mx-auto">
            Don&apos;t just take our word for it. Here&apos;s what our satisfied customers have to say.
          </p>
        </motion.div>

        {content}

        <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href={reviewsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-xl bg-[#ED0407] text-white font-bold hover:bg-[#ED0407]/90 transition-colors"
          >
            Leave us a Google review
          </a>
          <a
            href={reviewsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-xl border border-[#2A2A2A] text-white/80 font-bold hover:border-[#D4A843]/60 hover:text-white transition-colors"
          >
            See all reviews on Google
          </a>
        </div>
      </div>
    </section>
  )
}
