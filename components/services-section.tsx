"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { ServiceCard } from "./service-card"
import { PpfCard } from "./ppf-card"
import { PPF_PACKAGES, PPF_PHONE } from "@/lib/ppf"
import { serviceMetadata } from "@/lib/service-details"

export let services: any[] = []

const CERAMIC_SERVICE_IDS = new Set<string>(["ceramic-coating-3yr", "ceramic-coating-5yr"])

interface ServicesSectionProps {
  onBookService: (serviceId: string) => void
  onBookPpf: (packageId: string) => void
}

function GroupHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <motion.div
      className="mx-auto mb-8 max-w-6xl text-left"
      initial={{ opacity: 0, x: -20 }}
      whileInView={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
    >
      <h3 className="text-2xl font-black uppercase tracking-wide text-white md:text-3xl">{title}</h3>
      <div className="mt-3 h-1 w-16 rounded-full bg-[#ED0407]" />
      {children}
    </motion.div>
  )
}

export function ServicesSection({ onBookService, onBookPpf }: ServicesSectionProps) {
  const [loading, setLoading] = useState(true)
  const [pricedServices, setPricedServices] = useState<any[] | null>(null)

  useEffect(() => {
    async function loadPricing() {
      try {
        const res = await fetch('/api/pricing')
        const data = await res.json()

        setPricedServices(data.services)

        // Merge API pricing with static metadata
        services = serviceMetadata.map(metadata => {
          const apiService = data.services.find((s: any) => s.slug === metadata.id)
          if (!apiService) return metadata

          // Build prices and priceValue
          const prices = Object.entries(apiService.prices).reduce(
            (acc, [vehicleType, pricing]: any) => {
              acc[vehicleType] = pricing.effective_price
              return acc
            },
            {} as Record<string, number>
          )

          const firstVehicleType = 'Compact/Hatch'
          const priceValue = prices[firstVehicleType] ?? 0
          const priceDisplay = priceValue !== undefined && priceValue !== null
            ? `₱${priceValue.toLocaleString()}`
            : ''

          return {
            ...metadata,
            price: priceDisplay,
            priceValue,
            prices,
            apiPricing: apiService.prices, // Store full promo info
          }
        })

        setLoading(false)
      } catch (err) {
        console.error('Failed to load pricing:', err)
        setLoading(false)
      }
    }

    loadPricing()
  }, [])

  // Row order on the page, left to right. Essential Wash and Premium Wash
  // are shown in the Special Services section instead (add-ons-section.tsx).
  const pickInOrder = (ids: string[]) =>
    ids.map((id) => services.find((s) => s.id === id)).filter(Boolean) as any[]
  const groups = [
    {
      title: "Detailing and Ceramic Coating Packages",
      services: pickInOrder(["paint-correction", "ceramic-coating-3yr", "ceramic-coating-5yr"]),
    },
    { title: "Special Service Packages", services: pickInOrder(["gold-pack", "silver-pack", "bronze-pack"]) },
  ]

  if (loading) {
    return (
      <section id="services" className="py-24 bg-[#0A0A0A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center text-white/50">Loading services...</div>
        </div>
      </section>
    )
  }

  return (
    <section id="services" className="py-24 bg-[#0A0A0A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <span className="text-[#D4A843] text-sm font-bold tracking-[0.2em] uppercase">
            What We Offer
          </span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-4 mb-4">
            Choose Your <span className="text-[#ED0407]">Auto Care</span> Package
          </h2>
          <p className="text-white/50 max-w-2xl mx-auto">
            From basic washes to complete transformations, we offer a full range of
            professional auto detailing services.
          </p>
        </motion.div>

        {/* PPF packages: booked through their own form (ppf-booking-modal.tsx) */}
        <div id="ppf" className="mb-20 scroll-mt-28">
          <GroupHeader title="Paint Protection Film Packages">
            <p className="mt-4 text-sm text-white/60">
              Full-body installs. For partial coverage or special requests, call{" "}
              <a href={`tel:${PPF_PHONE.replace(/-/g, "")}`} className="font-semibold text-[#D4A843] hover:underline">
                {PPF_PHONE}
              </a>
              .
            </p>
          </GroupHeader>
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
            {PPF_PACKAGES.map((pkg, index) => (
              <PpfCard
                key={pkg.id}
                pkg={pkg}
                pricedServices={pricedServices}
                index={index}
                onBook={() => onBookPpf(pkg.id)}
              />
            ))}
          </div>
        </div>

        {/* Other services */}
        {groups.map((group, groupIndex) => (
          <div key={group.title} className={groupIndex < groups.length - 1 ? "mb-20" : ""}>
            <GroupHeader title={group.title} />
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
              {group.services.map((service, index) => {
                const firstVehicleType = 'Compact/Hatch'
                const promoInfo = service.apiPricing?.[firstVehicleType]
                const originalPrice = service.apiPricing?.[firstVehicleType]?.price

                return (
                  <ServiceCard
                    key={service.id}
                    id={service.id}
                    title={service.title}
                    description={service.description}
                    price={service.price}
                    duration={service.duration}
                    image={service.image}
                    features={service.features}
                    onBook={() => onBookService(service.id)}
                    index={index}
                    promoDiscount={promoInfo?.active_promo_label}
                    originalPrice={originalPrice !== undefined && originalPrice !== null ? `₱${originalPrice.toLocaleString()}` : undefined}
                    promoTitle={promoInfo?.promo_label}
                    promoEndDate={promoInfo?.promo_end_date}
                  />
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
