"use client"

import { motion } from "framer-motion"

type Member = {
  name: string
  role: string
  bio: string
  tag?: string // e.g. "Family" — shown as a small badge
  photo?: string // path in /public, e.g. "/team/wayne.jpg"; falls back to initials
}

// TODO: replace placeholder names and add photos in /public/team/
const founder: Member = {
  name: "Founder Name",
  role: "Founder",
  bio: "Started Wayne's Detailing with one simple standard: treat every customer's car like it's your own. Still in the shop every week making sure every car leaves right.",
  tag: "Family",
}

const team: Member[] = [
  {
    name: "Mel",
    role: "Branch Manager",
    bio: "Runs the San Miguel shop day to day and makes sure every car leaves on time and up to standard.",
  },
  {
    name: "Your Name",
    role: "Operations, Marketing & Sales",
    bio: "Keeps the schedule running, handles bookings and promos, and makes sure every customer gets taken care of.",
    tag: "Family",
  },
  {
    name: "Brother's Name",
    role: "Content Creator & Web Developer",
    bio: "Shoots and edits our before-and-after videos, runs our TikTok, and helped build this website.",
    tag: "Family",
  },
  {
    name: "Sister's Name",
    role: "Customer Messaging & Content",
    bio: "Answers your messages, sends out updates and promos, and helps with our videos and website.",
    tag: "Family",
  },
  {
    name: "Detailer Name",
    role: "Detailer",
    bio: "Hands-on with every wash, detail and coating. Sweats the small stuff so you don't have to.",
  },
  {
    name: "Detailer Name",
    role: "Detailer",
    bio: "Hands-on with every wash, detail and coating. Sweats the small stuff so you don't have to.",
  },
]

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

function Avatar({ member, size }: { member: Member; size: "lg" | "md" }) {
  const dims = size === "lg" ? "w-32 h-32 md:w-40 md:h-40 text-4xl" : "w-20 h-20 text-2xl"
  return member.photo ? (
    <img
      src={member.photo}
      alt={member.name}
      className={`${dims} rounded-full object-cover border-2 border-[#D4A843]/40 shrink-0`}
    />
  ) : (
    <div
      className={`${dims} rounded-full bg-[#D4A843]/10 border-2 border-[#D4A843]/30 flex items-center justify-center font-black text-[#D4A843] shrink-0`}
      aria-hidden
    >
      {initials(member.name)}
    </div>
  )
}

function Tag({ label }: { label: string }) {
  return (
    <span className="inline-block text-[10px] font-bold tracking-widest uppercase text-[#ED0407] bg-[#ED0407]/10 border border-[#ED0407]/30 rounded-full px-2 py-0.5">
      {label}
    </span>
  )
}

export function TeamSection() {
  return (
    <section id="team" className="py-24 bg-[#111111]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <span className="text-[#D4A843] text-sm font-bold tracking-widest uppercase">Meet the Team</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-3 mb-4">
            The People Behind <span className="text-[#ED0407]">Wayne&apos;s</span>
          </h2>
          <p className="text-white/60 max-w-2xl mx-auto">
            A family-run shop in San Miguel, Pasig. When you bring your car to us, you&apos;re dealing with the
            people who own the place.
          </p>
        </motion.div>

        {/* Founder */}
        <motion.div
          className="relative max-w-4xl mx-auto mb-12 p-8 md:p-10 rounded-2xl bg-[#0A0A0A] border border-[#D4A843]/30 flex flex-col md:flex-row items-center gap-8 text-center md:text-left"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <Avatar member={founder} size="lg" />
          <div>
            <div className="flex items-center gap-3 justify-center md:justify-start mb-1">
              <span className="text-[#D4A843] text-xs font-bold tracking-widest uppercase">{founder.role}</span>
              {founder.tag && <Tag label={founder.tag} />}
            </div>
            <h3 className="text-3xl font-black text-white mb-3">{founder.name}</h3>
            <p className="text-white/60">{founder.bio}</p>
          </div>
        </motion.div>

        {/* Team Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {team.map((member, index) => (
            <motion.div
              key={`${member.name}-${index}`}
              className="p-6 rounded-2xl bg-[#0A0A0A] border border-[#2A2A2A] hover:border-[#D4A843]/30 transition-colors flex flex-col items-center text-center"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.08 }}
              viewport={{ once: true }}
            >
              <Avatar member={member} size="md" />
              <h3 className="text-xl font-bold text-white mt-4">{member.name}</h3>
              <div className="flex items-center gap-2 mt-1 mb-3">
                <span className="text-[#D4A843] text-xs font-bold tracking-wider uppercase">{member.role}</span>
                {member.tag && <Tag label={member.tag} />}
              </div>
              <p className="text-white/60 text-sm">{member.bio}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
