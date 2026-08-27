export const ALL_DEPARTMENTS = [
  "Home & Kitchen",
  "Grocery & Gourmet Food",
  "Health & Household",
  "Pet Supplies",
  "Sports & Outdoors",
  "Kitchen & Dining",
  "Office Products",
  "Beauty & Personal Care",
  "Tools & Home Improvement",
  "Baby Products",
  "Musical Instruments",
] as const;

export function autoDetectCategory(text: string, currentCategory: string = "Home & Kitchen"): string {
  if (!text || typeof text !== "string") return currentCategory;
  const lower = text.toLowerCase();

  // Check Grocery & Gourmet Food
  if (
    /grocery|food|gourmet|powder|protein|coffee|tea|snack|organic|spice|sauce|drink|beverage|flavor|syrup|whey|creatine|matcha|superfood|keto|cocoa|oil|seasoning|sweetener|juice|flour|baking/i.test(lower)
  ) {
    return "Grocery & Gourmet Food";
  }

  // Check Health & Household
  if (
    /health|household|supplement|vitamin|capsule|gummy|pill|tablet|herb|collagen|electrolyte|cleaner|detergent|soap|sanitizer|first aid|wellness|probiotic|multivitamin|essential oil/i.test(lower)
  ) {
    return "Health & Household";
  }

  // Check Pet Supplies
  if (
    /pet|dog|cat|puppy|kitten|kibble|chew|leash|litter|aquarium|bird|fish|harness|crate|grooming|treat/i.test(lower)
  ) {
    return "Pet Supplies";
  }

  // Check Beauty & Personal Care
  if (
    /beauty|personal care|makeup|skin|lotion|serum|hair|shampoo|conditioner|face|moisturizer|perfume|lipstick/i.test(lower)
  ) {
    return "Beauty & Personal Care";
  }

  // Check Sports & Outdoors
  if (
    /sports|outdoors|pickleball|golf|gym|fitness|yoga|camping|hiking|cycling|workout|tactical|fishing|paddle/i.test(lower)
  ) {
    return "Sports & Outdoors";
  }

  // Check Kitchen & Dining
  if (
    /kitchen & dining|espresso|puck|coffee maker|cookware|bakeware|cutlery|knife|blender|utensil|dining/i.test(lower)
  ) {
    return "Kitchen & Dining";
  }

  // Check Office Products
  if (
    /office|desk|raceway|cable channel|spine|paper|binder|pen|marker|printer|shredder|file folder/i.test(lower)
  ) {
    return "Office Products";
  }

  // Check Tools & Home Improvement
  if (
    /tools|home improvement|drill|screw|wrench|pliers|saw|plumbing|electrical|hardware|light fixture/i.test(lower)
  ) {
    return "Tools & Home Improvement";
  }

  // Check Baby Products
  if (
    /baby|infant|toddler|diaper|stroller|crib|pacifier|nursery|teething/i.test(lower)
  ) {
    return "Baby Products";
  }

  // Check Musical Instruments
  if (
    /musical|guitar|piano|keyboard|violin|drum|microphone|ukulele|amp|tuner/i.test(lower)
  ) {
    return "Musical Instruments";
  }

  // Check Home & Kitchen
  if (
    /home|kitchen|furniture|bedding|curtain|towel|decor|storage|organizer|shelf/i.test(lower)
  ) {
    return "Home & Kitchen";
  }

  return currentCategory;
}
