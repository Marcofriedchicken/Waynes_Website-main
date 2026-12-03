"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Menu, X, Phone, ChevronDown } from "lucide-react"
import { useContactModal } from "@/hooks/use-contact-modal"
import { PromoBanner } from "@/components/promo-banner"

type NavLink = {
  name: string
  href: string
  children?: { name: string; href: string }[]
}

// "Why Us" and "Reviews" stay on the homepage as scroll sections;
// "Find Us" and "Contact" are one link that lands on the map + contact area.
const navLinks: NavLink[] = [
  {
    name: "SERVICES",
    href: "#services",
    children: [
      { name: "PACKAGES", href: "#services" },
      { name: "SPECIAL SERVICES", href: "#add-ons" },
    ],
  },
  { name: "OUR WORK", href: "#our-work" },
  { name: "SHOP", href: "#shop" },
  { name: "ABOUT", href: "#team" },
  { name: "CONTACT", href: "#find-us" },
]

// Which nav link is "active" while each homepage section is on screen.
// Sections mapped to null (hero, promo, Why Us, Reviews) show no underline.
const sectionToNav: [string, string | null][] = [
  ["home", null],
  ["promo", null],
  ["services", "SERVICES"],
  ["add-ons", "SERVICES"],
  ["our-work", "OUR WORK"],
  ["why-us", null],
  ["team", "ABOUT"],
  ["shop", "SHOP"],
  ["reviews", null],
  ["find-us", "CONTACT"],
  ["contact", "CONTACT"],
]

function ActiveUnderline() {
  return (
    <motion.span
      layoutId="nav-active-underline"
      className="absolute left-0 right-0 -bottom-2 h-0.5 bg-[#ED0407] rounded-full"
      transition={{ type: "spring", stiffness: 500, damping: 40 }}
    />
  )
}

// Logo component using the W mark image
function Logo({ className }: { className?: string }) {
  return (
    <div className={className}>
      {/* W Mark image */}
      <img
        src="/images/w-logo.png"
        alt="Wayne's Detailing W mark"
        className="h-7 md:h-10 w-auto mb-1 object-contain"
      />
      {/* Text */}
      <div className="text-center">
        <div className="text-[#ED0407] font-black text-xs md:text-sm tracking-[0.12em] md:tracking-[0.2em] whitespace-nowrap">
          WAYNE&apos;S DETAILING
        </div>
        <div className="text-white/80 text-[10px] tracking-[0.3em] mt-0.5">
          GET IT DONE
        </div>
      </div>
    </div>
  )
}

interface NavbarProps {
  onBookNow: () => void
}

export function Navbar({ onBookNow }: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeNav, setActiveNav] = useState<string | null>(null)
  const { openModal } = useContactModal()

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50)

      // The active section is the last one whose top has passed under the nav
      const navHeight = document.querySelector("nav")?.getBoundingClientRect().height ?? 100
      let current: string | null = null
      for (const [id, navName] of sectionToNav) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= navHeight + 80) current = navName
      }
      setActiveNav(current)
    }
    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault()
    const targetId = href.replace("#", "")
    const element = document.getElementById(targetId)
    if (element) {
      const navHeight = document.querySelector("nav")?.getBoundingClientRect().height ?? 100
      const elementPosition = element.getBoundingClientRect().top + window.scrollY
      window.scrollTo({
        top: elementPosition - navHeight,
        behavior: "smooth"
      })
    }
    setIsOpen(false)
  }

  return (
    <>
      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-150 ${
          scrolled ? "bg-[#0A0A0A]/95 backdrop-blur-md shadow-lg" : "bg-[#0A0A0A]/80"
        }`}
      >
        <PromoBanner />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative flex items-center justify-between h-24">
            <div className="hidden md:block w-10" />

            {/* Logo */}
            <motion.a
              href="#home"
              onClick={(e) => {
                e.preventDefault()
                window.scrollTo({ top: 0, behavior: "smooth" })
                setIsOpen(false)
              }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 md:static md:translate-x-0 md:translate-y-0"
              whileHover={{ scale: 1.02 }}
            >
              <Logo className="flex flex-col items-center" />
            </motion.a>

            {/* Centered Desktop Navigation */}
            <div className="hidden md:flex items-center justify-center flex-1 px-4 2xl:px-8">
              <div className="flex items-center gap-4 xl:gap-5 2xl:gap-8">
                {navLinks.map((link) =>
                  link.children ? (
                    <div key={link.name} className="relative group">
                      <motion.a
                        href={link.href}
                        onClick={(e) => handleNavClick(e, link.href)}
                        className={`relative flex items-center gap-1 hover:text-white transition-colors duration-100 font-medium text-sm tracking-wider whitespace-nowrap ${
                          activeNav === link.name ? "text-white" : "text-white/80"
                        }`}
                        whileHover={{ y: -2, transition: { duration: 0.12 } }}
                        aria-haspopup="true"
                      >
                        {link.name}
                        <ChevronDown className="w-3.5 h-3.5 transition-transform duration-150 group-hover:rotate-180" />
                        {activeNav === link.name && <ActiveUnderline />}
                      </motion.a>
                      {/* Dropdown */}
                      <div className="absolute left-1/2 -translate-x-1/2 top-full pt-3 invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity duration-150">
                        <div className="min-w-[200px] bg-[#0A0A0A]/95 backdrop-blur-md border border-white/10 rounded-md shadow-lg py-2">
                          {link.children.map((child) => (
                            <a
                              key={child.name}
                              href={child.href}
                              onClick={(e) => handleNavClick(e, child.href)}
                              className="block px-4 py-2 text-white/80 hover:text-white hover:bg-white/5 transition-colors text-sm tracking-wider whitespace-nowrap"
                            >
                              {child.name}
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <motion.a
                      key={link.name}
                      href={link.href}
                      onClick={(e) => handleNavClick(e, link.href)}
                      className={`relative hover:text-white transition-colors duration-100 font-medium text-sm tracking-wider whitespace-nowrap ${
                        activeNav === link.name ? "text-white" : "text-white/80"
                      }`}
                      whileHover={{ y: -2, transition: { duration: 0.12 } }}
                    >
                      {link.name}
                      {activeNav === link.name && <ActiveUnderline />}
                    </motion.a>
                  ),
                )}
              </div>
            </div>

            {/* CTA Buttons */}
            <div className="hidden md:flex items-center gap-6 flex-shrink-0">
              <button
                onClick={openModal}
                className="flex items-center gap-2 text-white/80 hover:text-white transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span className="text-sm">0917-376-3348</span>
              </button>
              <motion.button
                onClick={onBookNow}
                className="bg-[#ED0407] hover:bg-[#ED0407]/90 text-white px-6 py-2.5 rounded-md font-bold text-sm transition-all"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                BOOK NOW
              </motion.button>
            </div>

            {/* Mobile Menu Button */}
            <button
              className="md:hidden text-white p-2"
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
            <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden bg-[#0A0A0A]/95 backdrop-blur-md border-t border-white/10 z-60"
            >
              <div className="px-4 py-6 space-y-4">
                {navLinks.map((link) => (
                  <div key={link.name}>
                    <a
                      href={link.href}
                      onClick={(e) => handleNavClick(e, link.href)}
                      className="block text-white/80 hover:text-white transition-colors font-medium py-2 tracking-wider"
                    >
                      {link.name}
                    </a>
                    {link.children && (
                      <div className="pl-4 border-l border-white/10 space-y-1">
                        {link.children.map((child) => (
                          <a
                            key={child.name}
                            href={child.href}
                            onClick={(e) => handleNavClick(e, child.href)}
                            className="block text-white/60 hover:text-white transition-colors text-sm py-1.5 tracking-wider"
                          >
                            {child.name}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                <div className="pt-4 border-t border-white/10">
                  <button
                    onClick={openModal}
                    className="flex items-center gap-2 text-white/80 hover:text-white transition-colors mb-4"
                  >
                    <Phone className="w-4 h-4" />
                    <span>0917-376-3348</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsOpen(false)
                      onBookNow()
                    }}
                    className="w-full bg-[#ED0407] hover:bg-[#ED0407]/90 text-white px-6 py-3 rounded-md font-bold transition-all"
                  >
                    BOOK NOW
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>
    </>
  )
}
