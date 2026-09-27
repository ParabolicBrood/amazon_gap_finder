/**
 * src/services/amazonTaxonomyCrawler.ts
 * Live Amazon Category & Sub-Department Taxonomy Crawler & Cache
 */

import { getMarketplaceLocalization } from "./clientLiveScraper";
import { safeJsonParse } from "./security/csvSanitizer";

export interface AmazonSubCategoryNode {
  id: string;
  name: string;
  searchAlias: string;
  path: string; // e.g. "Grocery -> Beverages -> Coffee & Tea -> Herbal Teas -> Single Ingredient Powders"
  subCategories?: AmazonSubCategoryNode[];
  isGatedPathA?: boolean; // FDA / Dietary Supplement flag
}

export interface AmazonDepartmentNode {
  departmentId: string;
  departmentName: string;
  searchAlias: string; // e.g. "grocery", "kitchen", "hpc", "pets", "beauty", "tools", "garden"
  subCategories: AmazonSubCategoryNode[];
  isGatedPathA?: boolean;
}

const TAXONOMY_CACHE_KEY = "amazon_gap_finder_taxonomy_v1";
const TAXONOMY_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 Days TTL

/**
 * Robust default Amazon department & sub-category taxonomy tree.
 * Provides instant zero-latency hierarchy for Path B discovery.
 */
export const DEFAULT_AMAZON_TAXONOMY: AmazonDepartmentNode[] = [
  {
    departmentId: "grocery",
    departmentName: "Grocery & Gourmet Food",
    searchAlias: "grocery",
    isGatedPathA: false,
    subCategories: [
      {
        id: "grocery-beverages",
        name: "Beverages",
        searchAlias: "grocery",
        path: "Grocery & Gourmet Food -> Beverages",
        subCategories: [
          {
            id: "grocery-beverages-coffee-tea",
            name: "Coffee & Tea",
            searchAlias: "grocery",
            path: "Grocery & Gourmet Food -> Beverages -> Coffee & Tea",
            subCategories: [
              {
                id: "grocery-beverages-herbal-teas",
                name: "Herbal Teas",
                searchAlias: "grocery",
                path: "Grocery & Gourmet Food -> Beverages -> Coffee & Tea -> Herbal Teas",
                subCategories: [
                  {
                    id: "grocery-beverages-herbal-powders",
                    name: "Single Ingredient Powders",
                    searchAlias: "grocery",
                    path: "Grocery & Gourmet Food -> Beverages -> Coffee & Tea -> Herbal Teas -> Single Ingredient Powders"
                  }
                ]
              },
              {
                id: "grocery-beverages-matcha",
                name: "Matcha & Green Tea",
                searchAlias: "grocery",
                path: "Grocery & Gourmet Food -> Beverages -> Coffee & Tea -> Matcha & Green Tea"
              }
            ]
          },
          {
            id: "grocery-beverages-drink-mixes",
            name: "Drink Mixes & Concentrates",
            searchAlias: "grocery",
            path: "Grocery & Gourmet Food -> Beverages -> Drink Mixes & Concentrates"
          }
        ]
      },
      {
        id: "grocery-cooking-baking",
        name: "Cooking & Baking",
        searchAlias: "grocery",
        path: "Grocery & Gourmet Food -> Cooking & Baking",
        subCategories: [
          {
            id: "grocery-spices-seasonings",
            name: "Spices & Seasonings",
            searchAlias: "grocery",
            path: "Grocery & Gourmet Food -> Cooking & Baking -> Spices & Seasonings"
          },
          {
            id: "grocery-extracts-flavors",
            name: "Extracts & Food Flavors",
            searchAlias: "grocery",
            path: "Grocery & Gourmet Food -> Cooking & Baking -> Extracts & Food Flavors"
          }
        ]
      }
    ]
  },
  {
    departmentId: "kitchen",
    departmentName: "Home & Kitchen",
    searchAlias: "kitchen",
    isGatedPathA: false,
    subCategories: [
      {
        id: "kitchen-barista-coffee",
        name: "Coffee & Espresso Gear",
        searchAlias: "kitchen",
        path: "Home & Kitchen -> Coffee & Espresso Gear",
        subCategories: [
          {
            id: "kitchen-espresso-accessories",
            name: "Barista & Espresso Tools",
            searchAlias: "kitchen",
            path: "Home & Kitchen -> Coffee & Espresso Gear -> Barista & Espresso Tools"
          },
          {
            id: "kitchen-milk-frothers",
            name: "Milk Frothers & Pitchers",
            searchAlias: "kitchen",
            path: "Home & Kitchen -> Coffee & Espresso Gear -> Milk Frothers & Pitchers"
          }
        ]
      },
      {
        id: "kitchen-organization",
        name: "Kitchen Storage & Organization",
        searchAlias: "kitchen",
        path: "Home & Kitchen -> Kitchen Storage & Organization",
        subCategories: [
          {
            id: "kitchen-spice-racks",
            name: "Spice Racks & Organizers",
            searchAlias: "kitchen",
            path: "Home & Kitchen -> Kitchen Storage & Organization -> Spice Racks & Organizers"
          },
          {
            id: "kitchen-drawer-dividers",
            name: "Drawer Dividers & Inserts",
            searchAlias: "kitchen",
            path: "Home & Kitchen -> Kitchen Storage & Organization -> Drawer Dividers & Inserts"
          }
        ]
      },
      {
        id: "kitchen-utensils-gadgets",
        name: "Kitchen Utensils & Gadgets",
        searchAlias: "kitchen",
        path: "Home & Kitchen -> Kitchen Utensils & Gadgets"
      }
    ]
  },
  {
    departmentId: "hpc",
    departmentName: "Health & Household",
    searchAlias: "hpc",
    isGatedPathA: true, // Dietary supplement parent node
    subCategories: [
      {
        id: "hpc-dietary-supplements",
        name: "Vitamins & Dietary Supplements",
        searchAlias: "hpc",
        path: "Health & Household -> Vitamins & Dietary Supplements",
        isGatedPathA: true
      },
      {
        id: "hpc-wellness-relaxation",
        name: "Wellness & Relaxation",
        searchAlias: "hpc",
        path: "Health & Household -> Wellness & Relaxation",
        subCategories: [
          {
            id: "hpc-sleep-snoring",
            name: "Sleep & Snoring Aids (Non-gated strips/tape)",
            searchAlias: "hpc",
            path: "Health & Household -> Wellness & Relaxation -> Sleep & Snoring Aids"
          }
        ]
      }
    ]
  },
  {
    departmentId: "pet-supplies",
    departmentName: "Pet Supplies",
    searchAlias: "pets",
    isGatedPathA: false,
    subCategories: [
      {
        id: "pets-dogs",
        name: "Dog Supplies",
        searchAlias: "pets",
        path: "Pet Supplies -> Dog Supplies",
        subCategories: [
          {
            id: "pets-dogs-ramps-stairs",
            name: "Dog Ramps & Steps",
            searchAlias: "pets",
            path: "Pet Supplies -> Dog Supplies -> Dog Ramps & Steps"
          },
          {
            id: "pets-dogs-feeding",
            name: "Slow Feeders & Lick Mats",
            searchAlias: "pets",
            path: "Pet Supplies -> Dog Supplies -> Slow Feeders & Lick Mats"
          }
        ]
      },
      {
        id: "pets-cats",
        name: "Cat Supplies",
        searchAlias: "pets",
        path: "Pet Supplies -> Cat Supplies",
        subCategories: [
          {
            id: "pets-cats-perches-beds",
            name: "Cat Perches & Window Hammocks",
            searchAlias: "pets",
            path: "Pet Supplies -> Cat Supplies -> Cat Perches & Window Hammocks"
          }
        ]
      }
    ]
  },
  {
    departmentId: "industrial",
    departmentName: "Industrial & Scientific",
    searchAlias: "industrial",
    isGatedPathA: false,
    subCategories: [
      {
        id: "industrial-lab-supplies",
        name: "Lab & Scientific Tools",
        searchAlias: "industrial",
        path: "Industrial & Scientific -> Lab & Scientific Tools"
      },
      {
        id: "industrial-material-handling",
        name: "Material Handling & Storage",
        searchAlias: "industrial",
        path: "Industrial & Scientific -> Material Handling & Storage"
      }
    ]
  },
  {
    departmentId: "patio-lawn-garden",
    departmentName: "Patio, Lawn & Garden",
    searchAlias: "garden",
    isGatedPathA: false,
    subCategories: [
      {
        id: "garden-watering",
        name: "Micro-Irrigation & Watering",
        searchAlias: "garden",
        path: "Patio, Lawn & Garden -> Micro-Irrigation & Watering"
      },
      {
        id: "garden-hand-tools",
        name: "Garden Hand Tools & Crafting",
        searchAlias: "garden",
        path: "Patio, Lawn & Garden -> Garden Hand Tools & Crafting"
      }
    ]
  },
  {
    departmentId: "tools",
    departmentName: "Tools & Home Improvement",
    searchAlias: "tools",
    isGatedPathA: false,
    subCategories: [
      {
        id: "tools-hand-tools",
        name: "Specialty Hand Tools & Organizers",
        searchAlias: "tools",
        path: "Tools & Home Improvement -> Specialty Hand Tools & Organizers"
      },
      {
        id: "tools-woodworking",
        name: "Woodworking Jigs & Accessories",
        searchAlias: "tools",
        path: "Tools & Home Improvement -> Woodworking Jigs & Accessories"
      }
    ]
  },
  {
    departmentId: "beauty",
    departmentName: "Beauty & Personal Care",
    searchAlias: "beauty",
    isGatedPathA: false,
    subCategories: [
      {
        id: "beauty-tools-accessories",
        name: "Beauty Tools & Accessories",
        searchAlias: "beauty",
        path: "Beauty & Personal Care -> Beauty Tools & Accessories"
      }
    ]
  }
];

interface CacheWrapper {
  timestamp: number;
  data: AmazonDepartmentNode[];
}

let memoryTaxonomyCache: CacheWrapper | null = null;

/**
 * Retrieves the Amazon taxonomy from local cache if within 30-day TTL.
 */
export function getCachedTaxonomy(): AmazonDepartmentNode[] | null {
  if (memoryTaxonomyCache) {
    if (Date.now() - memoryTaxonomyCache.timestamp <= TAXONOMY_CACHE_TTL_MS) {
      return memoryTaxonomyCache.data;
    } else {
      memoryTaxonomyCache = null;
    }
  }

  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(TAXONOMY_CACHE_KEY);
    if (!raw) return null;
    const wrapper = safeJsonParse<CacheWrapper | null>(raw, null);
    if (!wrapper) return null;
    if (Date.now() - wrapper.timestamp > TAXONOMY_CACHE_TTL_MS) {
      localStorage.removeItem(TAXONOMY_CACHE_KEY);
      return null;
    }
    memoryTaxonomyCache = wrapper;
    return wrapper.data;
  } catch {
    return null;
  }
}

/**
 * Resets the taxonomy cache (both in-memory and local storage) for test isolation.
 */
export function resetTaxonomyCache(): void {
  memoryTaxonomyCache = null;
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(TAXONOMY_CACHE_KEY);
  }
}

/**
 * Saves taxonomy to local cache with 30-day TTL.
 */
export function setCachedTaxonomy(data: AmazonDepartmentNode[]): void {
  const wrapper: CacheWrapper = {
    timestamp: Date.now(),
    data
  };
  memoryTaxonomyCache = wrapper;

  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(TAXONOMY_CACHE_KEY, JSON.stringify(wrapper));
  } catch (err) {
    console.warn("Failed to save taxonomy cache:", err);
  }
}

/**
 * Fetches Amazon category taxonomy from backend API `/api/amazon/taxonomy` or returns local cached/default tree.
 */
export async function fetchLiveAmazonTaxonomy(tldOrMarketplace: string = "US"): Promise<AmazonDepartmentNode[]> {
  const cached = getCachedTaxonomy();
  if (cached && cached.length > 0) {
    return cached;
  }

  const loc = getMarketplaceLocalization(tldOrMarketplace);

  try {
    const url = typeof window !== "undefined"
      ? `/api/amazon/taxonomy?marketplace=${encodeURIComponent(loc.marketplace)}`
      : `http://127.0.0.1:3000/api/amazon/taxonomy?marketplace=${encodeURIComponent(loc.marketplace)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      const result = await res.json();
      if (result.success && Array.isArray(result.taxonomy) && result.taxonomy.length > 0) {
        setCachedTaxonomy(result.taxonomy);
        return result.taxonomy;
      }
    }
  } catch (err) {
    console.warn("Live taxonomy fetch warning, using default cached structure:", err);
  }

  setCachedTaxonomy(DEFAULT_AMAZON_TAXONOMY);
  return DEFAULT_AMAZON_TAXONOMY;
}

/**
 * Flattens all sub-category leaf nodes from the taxonomy tree.
 */
/**
 * Scrapes & parses live Amazon site-directory HTML into a complete department hierarchy.
 */
export function parseAmazonDirectoryHtml(html: string, tld: string = "com"): AmazonDepartmentNode[] {
  if (!html || html.length < 500) return DEFAULT_AMAZON_TAXONOMY;

  const departmentMap = new Map<string, AmazonDepartmentNode>();

  // Extract department blocks from site-directory or search dropdown markup
  // Pattern 1: Search alias options e.g. <option value="search-alias=grocery">Grocery & Gourmet Food</option>
  const aliasRegex = /<option[^>]*value="search-alias=([a-z0-9\-]+)"[^>]*>([^<]+)<\/option>/gi;
  let match: RegExpExecArray | null;

  while ((match = aliasRegex.exec(html)) !== null) {
    const searchAlias = match[1].trim();
    const rawName = match[2].trim();

    if (!searchAlias || searchAlias === "aps" || rawName.includes("All Departments")) continue;

    const deptId = searchAlias.replace(/^search-alias=/, "");
    const isGatedPathA = searchAlias === "hpc" || rawName.toLowerCase().includes("supplement");

    if (!departmentMap.has(deptId)) {
      departmentMap.set(deptId, {
        departmentId: deptId,
        departmentName: rawName,
        searchAlias: deptId,
        isGatedPathA,
        subCategories: []
      });
    }
  }

  // Pattern 2: Site directory department columns e.g. href="/s?i=grocery&..."
  const linkRegex = /href="\/s\?i=([a-z0-9\-]+)[^"]*"[^>]*>([^<]+)<\/a>/gi;
  while ((match = linkRegex.exec(html)) !== null) {
    const searchAlias = match[1].trim();
    const rawName = match[2].trim();

    if (!searchAlias || searchAlias === "aps" || rawName.length < 2) continue;

    const deptId = searchAlias;
    const isGatedPathA = deptId === "hpc" || rawName.toLowerCase().includes("supplement");

    let dept = departmentMap.get(deptId);
    if (!dept) {
      dept = {
        departmentId: deptId,
        departmentName: rawName,
        searchAlias: deptId,
        isGatedPathA,
        subCategories: []
      };
      departmentMap.set(deptId, dept);
    } else if (rawName.toLowerCase() !== dept.departmentName.toLowerCase()) {
      // Sub-category link under existing department
      const subId = `${deptId}-${rawName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      if (!dept.subCategories.some(s => s.id === subId)) {
        dept.subCategories.push({
          id: subId,
          name: rawName,
          searchAlias: deptId,
          path: `${dept.departmentName} -> ${rawName}`
        });
      }
    }
  }

  if (departmentMap.size === 0) {
    return DEFAULT_AMAZON_TAXONOMY;
  }

  // Merge default taxonomy subcategories to ensure rich sub-nodes exist
  const extractedList = Array.from(departmentMap.values());
  const extractedMap = new Map<string, AmazonDepartmentNode>(
    extractedList.map(e => [e.searchAlias, e])
  );

  for (const defDept of DEFAULT_AMAZON_TAXONOMY) {
    const existing = extractedMap.get(defDept.searchAlias);
    if (existing) {
      if (existing.subCategories.length === 0) {
        existing.subCategories = defDept.subCategories;
      }
    } else {
      extractedList.push(defDept);
      extractedMap.set(defDept.searchAlias, defDept);
    }
  }

  return extractedList;
}

export function flattenTaxonomySubCategories(nodes: AmazonDepartmentNode[]): AmazonSubCategoryNode[] {
  const result: AmazonSubCategoryNode[] = [];

  function traverse(list: AmazonSubCategoryNode[]) {
    for (const item of list) {
      if (!item.subCategories || item.subCategories.length === 0) {
        result.push(item);
      } else {
        traverse(item.subCategories);
      }
    }
  }

  for (const dept of nodes) {
    if (dept.subCategories && dept.subCategories.length > 0) {
      traverse(dept.subCategories);
    }
  }

  return result;
}

/**
 * Extracts subcategory names and keywords from a department node to serve as default seed lead recommendations.
 */
export function extractDepartmentSeedLeads(department: AmazonDepartmentNode): string[] {
  if (!department || !department.subCategories) return [];
  const seeds: string[] = [];
  function collect(list: AmazonSubCategoryNode[]) {
    for (const item of list) {
      if (item.name) seeds.push(item.name.toLowerCase());
      if (item.subCategories) collect(item.subCategories);
    }
  }
  collect(department.subCategories);
  return Array.from(new Set(seeds));
}
