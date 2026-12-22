// Descriptions of services and add-ons, shared by the website cards and the chat.
// Prices are never kept here: they come live from /api/pricing.

// Static service metadata - prices will be fetched from API
export const serviceMetadata = [
  {
    id: "essential-wash",
    title: "Essential Wash",
    description:
      "A quick, high-quality exterior wash that strips away dirt and buildup, delivering a crisp, spotless finish. (35 mins)",
    duration: "35 mins",
    durationMinutes: 35,
    canUpgradeTo: [
      "premium-wash",
      "bronze-pack",
      "silver-pack",
      "gold-pack",
      "paint-correction",
      "ceramic-coating-3yr",
      "ceramic-coating-5yr",
    ],
    image: "/images/premium-carwash.jpg",
    features: [
      "Premium body wash (Foam-Rinse-Foam)",
      "Streak-free cleaning of windows & mirrors",
      "Door jambs wiped down",
      "Microfiber towel and air dry",
      "Vacuum",
      "Tire dressing & rim clean",
    ],
  },
  {
    id: "premium-wash",
    title: "Premium Wash",
    description:
      "A complete interior and exterior cleaning in one visit, designed to quickly restore your vehicle's overall cleanliness inside and out. (1 hr)",
    duration: "1 hr",
    durationMinutes: 60,
    canUpgradeTo: [
      "bronze-pack",
      "silver-pack",
      "gold-pack",
      "paint-correction",
      "ceramic-coating-3yr",
      "ceramic-coating-5yr",
    ],
    image: "/images/interior-detailing.jpg",
    features: [
      "All Essential Wash",
      "Interior Refresh",
      "Interior Dressing",
      "Trim Restoration",
      "Cabin Fragrance",
    ],
  },
  {
    id: "bronze-pack",
    title: "Bronze Pack",
    description:
      "Upgrade to full detail with interior and exterior cleaning in one visit. (1 hr)",
    duration: "1 hr",
    durationMinutes: 60,
    canUpgradeTo: ["silver-pack", "gold-pack", "paint-correction", "ceramic-coating-3yr", "ceramic-coating-5yr"],
    image: "/images/shop-deluxe-detail.jpeg",
    features: [
      "All Essential Wash",
      "Interior Dressing",
      "Asphalt Removal",
      "Back to Zero Sanitation",
      "Trim Restoration",
      "Cabin Fragrance",
      "Precision Wax & Buff",
    ],
  },
  {
    id: "silver-pack",
    title: "Silver Pack",
    description:
      "Advanced detailing package with stronger decontamination and enhanced finish. (1 hr 20 mins)",
    duration: "1 hr 20 mins",
    durationMinutes: 80,
    canUpgradeTo: ["gold-pack", "paint-correction", "ceramic-coating-3yr", "ceramic-coating-5yr"],
    image: "/images/shop-premium-detail.jpeg",
    features: [
      "All Essential Wash",
      "Interior Dressing",
      "Asphalt Removal",
      "Back to Zero Sanitation",
      "Trim Restoration",
      "Cabin Fragrance",
      "Water Spot Remover",
      "Precision Wax & Buff",
    ],
  },
  {
    id: "gold-pack",
    title: "Gold Pack",
    description:
      "High-level detailing package with deeper interior and exterior restoration. (1 hr 45 mins)",
    duration: "1 hr 45 mins",
    durationMinutes: 105,
    canUpgradeTo: ["paint-correction", "ceramic-coating-3yr", "ceramic-coating-5yr"],
    image: "/images/engine-wash.jpg",
    features: [
      "All Essential Wash",
      "Interior Dressing",
      "Asphalt Removal",
      "Back to Zero Sanitation",
      "Trim Restoration",
      "Cabin Fragrance",
      "Water Spot Remover",
      "Precision Wax & Buff",
      "Engine Bay Wash",
    ],
  },
  {
    id: "paint-correction",
    title: "Paint Correction",
    description:
      "A multi-stage polishing process that eliminates defects—restoring deep gloss, clarity, and a flawless finish.",
    duration: "2 hrs",
    durationMinutes: 120,
    canUpgradeTo: ["ceramic-coating-3yr", "ceramic-coating-5yr"],
    image: "/images/wax-buffing.jpg",
    features: [
      "All Essential Carwash",
      "Full Paint Decontamination",
      "Clay bar treatment",
      "Trim Restoration",
      "Machine compounding, Machine polishing",
      "Paint sealant protection finish",
    ],
  },
  {
    id: "ceramic-coating-3yr",
    title: "Diamond Graphene Ceramic",
    description:
      "Advanced coating combines graphene and ceramic technology to deliver superior results. Hydrophobic properties and enhanced 3-year paint protection. (8 hrs)",
    duration: "8 hrs",
    durationMinutes: 480,
    canUpgradeTo: ["ceramic-coating-5yr"],
    image: "/images/ceramic-coating.jpeg",
    features: [
      "All Essential Carwash",
      "Full Paint Decontamination",
      "Clay bar treatment",
      "Trim Restoration",
      "Paint correction",
      "Graphene Ceramic Coating + SiO2 mix",
    ],
  },
  {
    id: "ceramic-coating-5yr",
    title: "Titanium Graphene Ceramic",
    description:
      "High-tech ceramic composite coating combines silicon dioxide (SiO2), SiN, and Polysilazane to give you durable hydrophobic 5-year ceramic protection. (8 hrs)",
    duration: "8 hrs",
    durationMinutes: 480,
    canUpgradeTo: [],
    image: "/images/shop-titanium-ceramic-shield.jpeg",
    features: [
      "All Essential Carwash",
      "Full Paint Decontamination",
      "Clay bar treatment",
      "Trim Restoration",
      "Paint correction",
      "SiO2 Mix (Stronger Ceramic Base Layer)",
    ],
  },
]

// Short descriptions shown on each card. Names, prices and durations
// come live from /api/pricing (the admin pricing page).
export const addOnDescriptions: Record<string, string> = {
  "headlight-restoration": "Removes yellowing and haze so your headlights look clear and shine brighter at night.",
  "engine-bay-cleaning": "Safe degrease and dressing of the engine bay for a clean, like-new look under the hood.",
  "back-to-zero": "Cabin sanitation that kills odors and germs on seats, vents and touch points.",
  "water-spot-treatment": "Lifts stubborn mineral water spots from paint and glass.",
  "deluxe-interior-detail": "Quick interior refresh: vacuum, wipe-down of panels and dashboard, and cabin dressing.",
  "interior-detail": "Full deep clean of seats, carpets, headliner, panels and dashboard.",
  "car-ceramic-booster": "Tops up your paint's ceramic protection for extra gloss and water beading.",
  "ceramic-coat": "A durable, glass-like shield to your paint that delivers deep, mirror-like gloss while repelling water, dirt, UV rays, and road grime.",
  "free-paint-check": "December promo: a free 10-minute check of your paint under a swirl light. No obligation.",
}
