/**
 * Amazon Category & Department Detection Utility
 * Provides standard department listings and automatic inferencing from product titles or breadcrumbs.
 */

export const ALL_DEPARTMENTS = [
  "Grocery & Gourmet Food",
  "Health & Household",
  "Beauty & Personal Care",
  "Pet Supplies",
  "Home & Kitchen",
  "Tools & Home Improvement",
  "Industrial & Scientific",
  "Sports & Outdoors"
] as const;

export type DepartmentName = typeof ALL_DEPARTMENTS[number];

/**
 * Automatically infers the Amazon department from product title, query, or breadcrumb string.
 */
export function autoDetectCategory(text: string, breadcrumbs?: string): DepartmentName {
  const combined = `${text || ''} ${breadcrumbs || ''}`.toLowerCase().trim();

  if (!combined) {
    return "Home & Kitchen";
  }

  if (combined.includes("b07zp3wjmz")) {
    return "Grocery & Gourmet Food";
  }

  // 1. Grocery & Gourmet Food
  const groceryTokens = [
    "grocery", "gourmet", "food", "matcha", "tea", "coffee", "snack", "spice", "seasoning",
    "flour", "sugar", "honey", "syrup", "sauce", "cereal", "beverage", "drink", "chocolate",
    "candy", "olive oil", "baking", "sweetener", "cocoa"
  ];
  if (groceryTokens.some(token => combined.includes(token))) {
    return "Grocery & Gourmet Food";
  }

  // 2. Health & Household
  const healthTokens = [
    "health", "household", "supplement", "vitamin", "capsule", "gummy", "gummies",
    "collagen", "creatine", "ashwagandha", "herb", "botanical", "probiotic", "electrolyte",
    "detox", "protein powder", "whey", "first aid", "detergent", "cleaner", "tissue", "wipe"
  ];
  if (healthTokens.some(token => combined.includes(token))) {
    return "Health & Household";
  }

  // 3. Beauty & Personal Care
  const beautyTokens = [
    "beauty", "personal care", "skincare", "lotion", "cream", "serum", "moisturizer",
    "shampoo", "conditioner", "soap", "body wash", "makeup", "lipstick", "fragrance",
    "perfume", "cosmetic", "nail", "hair", "facial", "cleanser", "mascara", "sunscreen"
  ];
  if (beautyTokens.some(token => combined.includes(token))) {
    return "Beauty & Personal Care";
  }

  // 4. Pet Supplies
  const petTokens = [
    "pet", "pets", "dog", "cat", "puppy", "kitten", "chew", "leash", "harness",
    "litter", "aquarium", "fish", "bird", "pet food", "kibble", "grooming", "crate"
  ];
  if (petTokens.some(token => combined.includes(token))) {
    return "Pet Supplies";
  }

  // 5. Tools & Home Improvement
  const toolsTokens = [
    "tool", "tools", "improvement", "hardware", "drill", "wrench", "screw", "bolt",
    "raceway", "cable channel", "outlet", "wire", "bracket", "mount", "hinge", "clamp",
    "pliers", "saw", "hammer", "screwdriver", "plumbing", "socket"
  ];
  if (toolsTokens.some(token => combined.includes(token))) {
    return "Tools & Home Improvement";
  }

  // 6. Industrial & Scientific
  const industrialTokens = [
    "industrial", "scientific", "lab", "laboratory", "chemical", "scale", "sensor",
    "3d printer", "filament", "valve", "pipe fitting", "test tube", "beaker", "raw material",
    "beaker", "pipette", "microscope", "resistor"
  ];
  if (industrialTokens.some(token => combined.includes(token))) {
    return "Industrial & Scientific";
  }

  // 7. Sports & Outdoors
  const sportsTokens = [
    "sports", "outdoors", "outdoor", "golf", "pickleball", "paddle", "tent", "camping",
    "exercise", "fitness", "yoga", "dumbbell", "resistance band", "fishing", "hiking",
    "cycling", "helmet", "kayak", "basketball"
  ];
  if (sportsTokens.some(token => combined.includes(token))) {
    return "Sports & Outdoors";
  }

  // 8. Home & Kitchen (default fallback for kitchen/home keywords or generic items)
  return "Home & Kitchen";
}
