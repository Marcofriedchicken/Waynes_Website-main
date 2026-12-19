"use client"

import { motion } from "framer-motion"

type Member = {
  name: string
  role: string
  bio: string
  focus: string[] // what they handle — shown as small chips
  photo?: string // path in /public, e.g. "/team/wayne.jpg"; falls back to initials
}

// Photos: drop images into /public/team/ and set the `photo` field.
const founder: Member = {
  name: "Wayne",
  role: "Founder",
  bio: "Wayne started Wayne's Detailing with one simple standard: treat every customer's car like it's your own. That standard is what the whole team works by, from a ₱200 Essential Wash to a full ceramic coating.",
  focus: ["Quality standards", "Ceramic coating", "Paint correction"],
}

const team: Member[] = [
  {
    name: "Mel",
    role: "Branch Manager",
    bio: "Runs the San Miguel shop day to day. Mel assigns each car to the right detailer, keeps jobs on schedule, and checks every car before it's handed back to you.",
    focus: ["Shop operations", "Final inspection", "Scheduling"],
  },
  {
    name: "Luis Valladolid",
    role: "Operations, Marketing & Sales",
    bio: "Keeps the business running behind the scenes. Luis handles bookings, promos like our December deal, and helps you pick the right package for your car and budget.",
    focus: ["Bookings", "Promos", "Package advice"],
  },
  {
    name: "Marco Valladolid",
    role: "Content Creator & Web Developer",
    bio: "The guy behind the camera. Marco shoots and edits the before-and-after videos on our TikTok and Instagram, and helped build the website you're on right now.",
    focus: ["Video editing", "Social media", "Website"],
  },
  {
    name: "Neil",
    role: "Detailer",
    bio: "Hands-on with every wash, detail and coating that comes through the shop. Neil sweats the small stuff, from door jambs to tire shine, so you don't have to.",
    focus: ["Washes & details", "Interior cleaning", "Finishing"],
  },
  {
    name: "Ru Ben",
    role: "Detailer",
    bio: "One half of our detailing tag team. Ru Ben works side by side with Maron on washes, paint correction and ceramic coating.",
    focus: ["Paint correction", "Washes", "Ceramic coating"],
  },
  {
    name: "Maron",
    role: "Detailer",
    bio: "The other half of the tag team. Maron pairs up with Ru Ben to take cars from a fresh wash to corrected, ceramic-coated paint.",
    focus: ["Paint correction", "Washes", "Ceramic coating"],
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
            people who own the place and the crew who treat it like their own.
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
            </div>
            <h3 className="text-3xl font-black text-white mb-3">{founder.name}</h3>
            <p className="text-white/60">{founder.bio}</p>
            <div className="flex flex-wrap gap-2 justify-center md:justify-start mt-4">
              {founder.focus.map((item) => (
                <span
                  key={item}
                  className="text-[11px] font-semibold text-white/70 bg-white/5 border border-[#2A2A2A] rounded-full px-3 py-1"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Team Grid */}
        <div className="flex flex-wrap justify-center gap-6">
          {team.map((member, index) => (
            <motion.div
              key={`${member.name}-${index}`}
              className="w-full sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] p-6 rounded-2xl bg-[#0A0A0A] border border-[#2A2A2A] hover:border-[#D4A843]/30 transition-colors flex flex-col items-center text-center"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.08 }}
              viewport={{ once: true }}
            >
              <Avatar member={member} size="md" />
              <h3 className="text-xl font-bold text-white mt-4">{member.name}</h3>
              <div className="flex items-center gap-2 mt-1 mb-3">
                <span className="text-[#D4A843] text-xs font-bold tracking-wider uppercase">{member.role}</span>
              </div>
              <p className="text-white/60 text-sm">{member.bio}</p>
              <div className="flex flex-wrap gap-2 justify-center mt-4">
                {member.focus.map((item) => (
                  <span
                    key={item}
                    className="text-[11px] font-semibold text-white/70 bg-white/5 border border-[#2A2A2A] rounded-full px-3 py-1"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
