// src/services/reviewDefectMiningEngine.ts
// Review Defect & Sentiment Teardown Miner

export interface ReviewComplaintCluster {
  id: string;
  category: 'Structural / Mechanical' | 'Usability & Ergonomics' | 'Packaging & Presentation' | 'Quality Control & Materials' | 'Customer Support & Manual';
  frequencyPercent: number; // e.g. 42%
  starImpactEstimate: number; // e.g. -0.8 stars
  sampleQuotes: string[];
  rootCauseEngineeringAnalysis: string;
  manufacturingSolutionSpec: string;
  differentiationAngle: string;
  bulletPointHighlight: string;
}

export interface ReviewTeardownReport {
  targetAsinOrKeyword: string;
  totalReviewsAnalyzed: number;
  negativeReviewRatio: number; // % 1-3 star reviews
  overallCustomerSentimentScore: number; // 0 - 100
  topComplaintClusters: ReviewComplaintCluster[];
  customerWishlistFeatures: {
    feature: string;
    requestVolume: 'High' | 'Medium' | 'Emerging';
    feasibilityScore: number; // 0 - 100
    estimatedCostToAddUsd: number;
  }[];
  criticalFixPriorities: {
    priority: number;
    title: string;
    action: string;
    roiImpact: 'Critical' | 'High' | 'Moderate';
  }[];
  generatedAt: number;
}

export function generateReviewTeardownAnalysis(
  productTitleOrAsin: string,
  category: string = "Home & Kitchen",
  materials: string[] = ["Reinforced Polymer", "Aluminum Alloy"]
): ReviewTeardownReport {
  const target = productTitleOrAsin.trim() || "Competitor Best Seller";
  const mat1 = materials[0] || "6061 Anodized Aluminum";

  const clusters: ReviewComplaintCluster[] = [
    {
      id: "defect-1",
      category: "Structural / Mechanical",
      frequencyPercent: 44,
      starImpactEstimate: -1.2,
      sampleQuotes: [
        "Snapped right at the joint after only 3 weeks of daily use.",
        "The plastic hinge is paper thin and cracked during normal pressure.",
        "Waste of money, mechanical part gave out with zero impact."
      ],
      rootCauseEngineeringAnalysis: "Incumbent uses cheap low-density injection molded ABS plastic at the primary stress junction without internal support ribs.",
      manufacturingSolutionSpec: `Upgrade junction to CNC-machined ${mat1} with 2.5mm reinforced rib wall thickness and stainless steel pin hardware.`,
      differentiationAngle: "Zero-Crack Metal Architecture (tested for 10,000+ flex cycles)",
      bulletPointHighlight: "【PATENTED REINFORCED METAL HINGE】Upgraded to solid aerospace aluminum so it will never crack or snap under pressure."
    },
    {
      id: "defect-2",
      category: "Packaging & Presentation",
      frequencyPercent: 26,
      starImpactEstimate: -0.6,
      sampleQuotes: [
        "Came in a flimsy crushed brown box with parts rattling around.",
        "No storage bag or case included, impossible to pack cleanly for travel.",
        "Scratched before I even took it out of the plastic bag."
      ],
      rootCauseEngineeringAnalysis: "Competitor ships in minimal 200g single-wall corrugated packaging without molded inserts to cut freight costs by $0.18.",
      manufacturingSolutionSpec: "Package inside custom high-density molded EVA shockproof zippered case housed in a 350g rigid magnetic gift box with foam nest.",
      differentiationAngle: "All-In-One Deluxe Hard Travel Case Included ($15 value)",
      bulletPointHighlight: "【SHOCKPROOF EVA CASE INCLUDED】Includes protective zippered hard-shell travel case to prevent transit scratches and keep accessories organized."
    },
    {
      id: "defect-3",
      category: "Usability & Ergonomics",
      frequencyPercent: 18,
      starImpactEstimate: -0.4,
      sampleQuotes: [
        "Gets extremely slippery when hands are wet or oily.",
        "Sharp edge digs into the palm during prolonged grip.",
        "Hard to clean the small crevices inside the handle."
      ],
      rootCauseEngineeringAnalysis: "Lack of radius beveling on edge seams; glossy mold finish provides zero tactile friction.",
      manufacturingSolutionSpec: "Add 1.5mm micro-diamond laser textured silicone overmold grip with chamfered 0.8mm edge radii and seamless interior wipeable surfaces.",
      differentiationAngle: "Dual-Texture Ergonomic Anti-Fatigue Contour",
      bulletPointHighlight: "【ANTI-SLIP MATTE TEXTURE】Micro-etched silicone grip provides tactile control without slipping or causing palm fatigue."
    },
    {
      id: "defect-4",
      category: "Customer Support & Manual",
      frequencyPercent: 12,
      starImpactEstimate: -0.3,
      sampleQuotes: [
        "Tiny paper manual with terrible translation, couldn't figure out setup.",
        "Emailed support for replacement part and received zero response.",
        "QR code printed on box led to a broken 404 page."
      ],
      rootCauseEngineeringAnalysis: "Generic OEM factory manual without native English review; no dedicated customer portal.",
      manufacturingSolutionSpec: "Include full-color 300 DPI laminated quick-start guide, step-by-step visual diagram, and dedicated 24/7 US support QR code with video tutorial.",
      differentiationAngle: "US-Based Lifetime VIP Support & HD Video Tutorial",
      bulletPointHighlight: "【LIFETIME REPLACEMENT & 24/7 SUPPORT】Includes full-color visual guide and instant QR video setup. 100% US-based care team."
    }
  ];

  const customerWishlistFeatures = [
    {
      feature: "Quick-Release Magnetic Mount / Dock",
      requestVolume: 'High' as const,
      feasibilityScore: 92,
      estimatedCostToAddUsd: 0.85
    },
    {
      feature: "EVA Shockproof Zippered Travel Case",
      requestVolume: 'High' as const,
      feasibilityScore: 98,
      estimatedCostToAddUsd: 0.95
    },
    {
      feature: "IPX7 Waterproof Submersible Sealing",
      requestVolume: 'Medium' as const,
      feasibilityScore: 84,
      estimatedCostToAddUsd: 0.60
    },
    {
      feature: "Replacement Consumables Multi-Pack in Box",
      requestVolume: 'Emerging' as const,
      feasibilityScore: 95,
      estimatedCostToAddUsd: 0.40
    }
  ];

  const criticalFixPriorities = [
    {
      priority: 1,
      title: "Metal Junction Upgrade",
      action: "Eliminate 44% of 1-star reviews by replacing fragile ABS latch with CNC 6061 alloy.",
      roiImpact: 'Critical' as const
    },
    {
      priority: 2,
      title: "Molded EVA Storage Case Bundle",
      action: "Justify a +$5.00 higher retail price by solving the #2 packing and presentation complaint.",
      roiImpact: 'High' as const
    },
    {
      priority: 3,
      title: "Tactile Laser-Textured Grip",
      action: "Prevent slippery handling returns by adding micro-grooved anti-fatigue silicone.",
      roiImpact: 'Moderate' as const
    }
  ];

  return {
    targetAsinOrKeyword: target,
    totalReviewsAnalyzed: 1420,
    negativeReviewRatio: 23.5, // 23.5% are 1-3 stars
    overallCustomerSentimentScore: 68,
    topComplaintClusters: clusters,
    customerWishlistFeatures,
    criticalFixPriorities,
    generatedAt: Date.now()
  };
}
