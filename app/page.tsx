"use client"

import { useEffect, useState } from "react"
import { Navbar } from "@/components/navbar"
import { Hero } from "@/components/hero"
import { PromoSection } from "@/components/promo-section"
import { StatsBar } from "@/components/stats-bar"
import { ServicesSection } from "@/components/services-section"
import { AddOnsSection } from "@/components/add-ons-section"
import { OurWorkSection } from "@/components/our-work-section"
import { WhyChooseUs } from "@/components/why-choose-us"
import { TeamSection } from "@/components/team-section"
import { ShopSection } from "@/components/shop-section"
import { ReviewsSection } from "@/components/reviews-section"
import { FindUsSection } from "@/components/find-us-section"
import { ContactSection } from "@/components/contact-section"
import { Footer } from "@/components/footer"
import { BookingModal } from "@/components/booking-modal"
import { PpfBookingModal } from "@/components/ppf-booking-modal"
import { ContactModal } from "@/components/contact-modal"
import { ContactModalProvider } from "@/hooks/use-contact-modal"
import { BOOKING_HASH, OPEN_BOOKING_EVENT } from "@/lib/booking-events"
import { PPF_PACKAGES } from "@/lib/ppf"

export default function Home() {
  const [isBookingOpen, setIsBookingOpen] = useState(false)
  const [selectedServiceId, setSelectedServiceId] = useState<string | undefined>()
  const [selectedAddOnId, setSelectedAddOnId] = useState<string | undefined>()
  const [selectedShopItemId, setSelectedShopItemId] = useState<string | undefined>()

  // PPF packages have their own booking form
  const [ppfPackageId, setPpfPackageId] = useState<string | null>(null)

  const openBooking = (serviceId?: string, addOnId?: string, shopItemId?: string) => {
    setSelectedServiceId(serviceId)
    setSelectedAddOnId(addOnId)
    setSelectedShopItemId(shopItemId)
    setIsBookingOpen(true)
  }

  // Promo bar, promo section and contact popup open the form through this event;
  // a link ending in #book opens it on arrival.
  useEffect(() => {
    const open = (event: Event) => {
      const { addOnId, serviceId } = (event as CustomEvent<{ addOnId?: string; serviceId?: string }>).detail || {}
      // PPF packages have their own booking form
      if (typeof serviceId === "string" && PPF_PACKAGES.some((p) => p.id === serviceId)) {
        setPpfPackageId(serviceId)
        return
      }
      openBooking(
        typeof serviceId === "string" ? serviceId : undefined,
        typeof addOnId === "string" ? addOnId : undefined,
      )
    }
    window.addEventListener(OPEN_BOOKING_EVENT, open)
    if (window.location.hash === BOOKING_HASH) openBooking()
    return () => window.removeEventListener(OPEN_BOOKING_EVENT, open)
  }, [])

  const closeBooking = () => {
    if (window.location.hash === BOOKING_HASH) {
      history.replaceState(null, "", window.location.pathname + window.location.search)
    }
    setIsBookingOpen(false)
    setSelectedServiceId(undefined)
    setSelectedAddOnId(undefined)
    setSelectedShopItemId(undefined)
  }

  return (
    <ContactModalProvider>
      <main className="min-h-screen overflow-x-clip bg-[#0A0A0A]">
        <Navbar onBookNow={() => openBooking()} />
        <Hero onBookNow={() => openBooking()} />
        <PromoSection />
        <StatsBar />
        <ServicesSection onBookService={(id) => openBooking(id)} onBookPpf={setPpfPackageId} />
        <AddOnsSection
          onBookAddOn={(id) => openBooking(undefined, id)}
          onBookService={(id) => openBooking(id)}
        />
        <OurWorkSection />
        <WhyChooseUs />
        <TeamSection />
        <ShopSection onAddToBooking={(id) => openBooking(undefined, undefined, id)} />
        <ReviewsSection />
        <FindUsSection />
        <ContactSection onBookNow={() => openBooking()} />
        <Footer />
        
        <BookingModal
          isOpen={isBookingOpen}
          onClose={closeBooking}
          initialServiceId={selectedServiceId}
          initialAddOnId={selectedAddOnId}
          initialShopItemId={selectedShopItemId}
        />
        {ppfPackageId && <PpfBookingModal initialPackageId={ppfPackageId} onClose={() => setPpfPackageId(null)} />}
        <ContactModal />
      </main>
    </ContactModalProvider>
  )
}
