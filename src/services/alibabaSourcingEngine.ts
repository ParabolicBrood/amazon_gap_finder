// src/services/alibabaSourcingEngine.ts
// Alibaba Supplier RFQ, Volumetric Packaging Physics, & Freight Spec Generator

export interface SupplierRfqParams {
  productTitle: string;
  category: string;
  targetFobPriceUsd: number;
  retailPriceUsd: number;
  initialOrderQty: number; // e.g. 1000 units
  unitDimensionsCm: {
    length: number;
    width: number;
    height: number;
  };
  unitWeightKg: number;
  primaryMaterials: string[];
  customFeatures?: string[];
  packagingType:
    | 'Custom Color Gift Box + EVA'
    | 'Foldable Matte Box'
    | 'Polybag + Barcode'
    | 'Hard Clamshell'
    | 'Moisture-Barrier Foil Sachet / Pouch'
    | 'Induction-Sealed PET Jar';
}

export interface FreightModeEstimate {
  modeName: string;
  transitDays: string;
  ratePerKgUsd?: number;
  ratePerCbmUsd?: number;
  rateDisplay: string;
  totalFreightCostUsd: number;
  freightCostPerUnitUsd: number;
  recommendedFor: string;
}

export interface CapitalOutlayProjection {
  initialOrderQty: number;
  fobUnitCost: number;
  totalInventoryCost: number;
  toolingOrMoldFeeUsd: number;
  selectedFreightModeName: string;
  totalFreightCostUsd: number;
  customsDutyRatePercent: number;
  totalCustomsDutyUsd: number;
  commercialBufferRatePercent: number; // 3% commercial payment buffer
  commercialBufferUsd: number;
  totalCapitalOutlayUsd: number;
  capitalOutlayPerUnitUsd: number;
}

export interface SupplierRfqPackage {
  productTitle: string;
  category: string;
  isIngestibleProduct: boolean;
  targetFobPriceUsd: number;
  tieredPricingEstimate: {
    moqTier: number;
    tierLabel: string;
    multiplier: number;
    estimatedFobPerUnit: number;
    totalInventoryCost: number;
    toolingOrMoldFeeUsd: number;
  }[];
  packagingAndCartonPhysics: {
    unitsPerMasterCarton: number;
    cartonDimensionsCm: { length: number; width: number; height: number };
    cartonDimensionsInches: { length: number; width: number; height: number };
    cartonGrossWeightKg: number;
    cartonCbm: number; // m3
    totalCartonsForMoq: number;
    totalShipmentCbm: number;
    totalShipmentGrossWeightKg: number;
    volumetricWeightKg: number; // dimensional weight (L*W*H / 5000)
    chargeableWeightKg: number;
    containerFit20Ft: number; // max units in 20ft (approx 28 CBM)
    containerFit40Ft: number; // max units in 40ft (approx 58 CBM)
  };
  freightEstimates: FreightModeEstimate[];
  customsDutyRatePercent: number;
  customsDutyPerUnitUsd: number;
  commercialBufferRatePercent: number;
  commercialBufferPerUnitUsd: number;
  totalLandedCostPerUnitSea: number;
  totalLandedCostPerUnitAir: number;
  netMarginAtLandedSea: number;
  capitalOutlayProjection: CapitalOutlayProjection;
  bilingualRfqTemplateEnglish: string;
  bilingualRfqTemplateChinese: string;
}

/**
 * Calculates volume FOB pricing multiplier based on MOQ tiers:
 * Low MOQ (100–500 units): 1.35x
 * Medium MOQ (500–2,000 units): 1.00x
 * High MOQ (2,000–5,000+ units): 0.82x
 */
export function getMoqTierMultiplier(moq: number): { multiplier: number; tierLabel: string } {
  if (moq < 500) {
    return { multiplier: 1.35, tierLabel: "Low MOQ (100–500 units)" };
  } else if (moq < 2000) {
    return { multiplier: 1.00, tierLabel: "Medium MOQ (500–2,000 units)" };
  } else {
    return { multiplier: 0.82, tierLabel: "High MOQ (2,000–5,000+ units)" };
  }
}

/**
 * Performance Optimization (Bolt): Pre-compiled RegExps for ingestible category and product title classification.
 * Allocating keyword arrays and running repeated `.some()` + `.includes()` string scanning passes on every call
 * generated heavy CPU overhead. Pre-compiling disjunction RegExps at module scope executes in a single pass in C++.
 */
const INGESTIBLE_CATEGORY_KEYWORDS = [
  'grocery', 'health', 'household', 'supplement', 'dietary', 'vitamin',
  'food', 'beverage', 'tea', 'coffee', 'gourmet', 'nutrition', 'pet supplies'
];

const INGESTIBLE_TOKENS = [
  'powder', 'capsule', 'gummy', 'tablet', 'tea', 'extract', 'drops',
  'tincture', 'protein', 'collagen', 'creatine', 'berberine', 'apigenin',
  'glutathione', 'magnesium', 'electrolytes', 'matcha', 'botanical',
  'herb', 'vitamin', 'probiotic'
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const INGESTIBLE_CATEGORY_REGEX = new RegExp(`(?:${INGESTIBLE_CATEGORY_KEYWORDS.map(escapeRegex).join('|')})`, 'i');
const INGESTIBLE_TOKENS_REGEX = new RegExp(`(?:${INGESTIBLE_TOKENS.map(escapeRegex).join('|')})`, 'i');

/**
 * Performance Optimization (Bolt): Bounded Map cache for ingestible category classification results.
 * Max 2,000 entries to prevent memory growth while eliminating redundant evaluation passes on warm lookups.
 */
const INGESTIBLE_CATEGORY_CACHE_MAX_SIZE = 2000;
const ingestibleCategoryCache = new Map<string, boolean>();

export function resetIngestibleCategoryCache(): void {
  ingestibleCategoryCache.clear();
}

export function isIngestibleCategory(category: string, productTitle: string): boolean {
  const normCategory = (category || '').trim().toLowerCase();
  const normTitle = (productTitle || '').trim().toLowerCase();
  const cacheKey = `${normCategory}___${normTitle}`;

  const cached = ingestibleCategoryCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const result = INGESTIBLE_CATEGORY_REGEX.test(normCategory) || INGESTIBLE_TOKENS_REGEX.test(normTitle);

  if (ingestibleCategoryCache.size >= INGESTIBLE_CATEGORY_CACHE_MAX_SIZE) {
    const firstKey = ingestibleCategoryCache.keys().next().value;
    if (firstKey !== undefined) ingestibleCategoryCache.delete(firstKey);
  }
  ingestibleCategoryCache.set(cacheKey, result);

  return result;
}

export function generateSupplierRfqPackage(params: SupplierRfqParams): SupplierRfqPackage {
  const targetFob = params.targetFobPriceUsd > 0 ? params.targetFobPriceUsd : (params.retailPriceUsd * 0.18 || 5.50);
  const moq = params.initialOrderQty || 1000;
  const isIngestible = isIngestibleCategory(params.category, params.productTitle);

  // Calculate packaging geometry
  const unitL = params.unitDimensionsCm.length || 18;
  const unitW = params.unitDimensionsCm.width || 12;
  const unitH = params.unitDimensionsCm.height || 6;
  const unitKg = params.unitWeightKg || 0.42;

  // Master carton fits e.g. 12, 24, or 48 units
  const unitsPerCarton = unitL * unitW * unitH > 2000 ? 12 : (unitL * unitW * unitH > 1000 ? 24 : 48);
  const cartonL = Number((unitL * 2 + 4).toFixed(1));
  const cartonW = Number((unitW * 3 + 4).toFixed(1));
  const cartonH = Number((unitH * (unitsPerCarton / 6) + 4).toFixed(1));

  const cartonCbm = Number(((cartonL * cartonW * cartonH) / 1_000_000).toFixed(4));
  const cartonGrossKg = Number((unitKg * unitsPerCarton + 1.2).toFixed(2)); // +1.2kg for carton box

  const totalCartons = Math.ceil(moq / unitsPerCarton);
  const totalShipmentCbm = Number((totalCartons * cartonCbm).toFixed(3));
  const totalActualWeightKg = Number((totalCartons * cartonGrossKg).toFixed(1));

  // Volumetric weight divisor: 5000 (air/express standard)
  const volumetricWeightKg = Number(((cartonL * cartonW * cartonH * totalCartons) / 5000).toFixed(1));
  const chargeableWeightKg = Math.max(totalActualWeightKg, volumetricWeightKg);

  // Container fit
  const containerFit20Ft = Math.floor((28 / cartonCbm) * unitsPerCarton);
  const containerFit40Ft = Math.floor((58 / cartonCbm) * unitsPerCarton);

  // Tiered Volume FOB Pricing:
  // Low MOQ (100–500 units): Baseline Supplier Cost × 1.35
  // Medium MOQ (500–2,000 units): Baseline Supplier Cost × 1.00
  // High MOQ (2,000–5,000+ units): Baseline Supplier Cost × 0.82
  const tieredPricingEstimate = [
    {
      moqTier: 300,
      tierLabel: "Low MOQ (100–500 units)",
      multiplier: 1.35,
      estimatedFobPerUnit: Number((targetFob * 1.35).toFixed(2)),
      totalInventoryCost: Number((300 * targetFob * 1.35).toFixed(2)),
      toolingOrMoldFeeUsd: isIngestible ? 0 : 350
    },
    {
      moqTier: 1000,
      tierLabel: "Medium MOQ (500–2,000 units)",
      multiplier: 1.00,
      estimatedFobPerUnit: Number((targetFob * 1.00).toFixed(2)),
      totalInventoryCost: Number((1000 * targetFob * 1.00).toFixed(2)),
      toolingOrMoldFeeUsd: 0
    },
    {
      moqTier: 3000,
      tierLabel: "High MOQ (2,000–5,000+ units)",
      multiplier: 0.82,
      estimatedFobPerUnit: Number((targetFob * 0.82).toFixed(2)),
      totalInventoryCost: Number((3000 * targetFob * 0.82).toFixed(2)),
      toolingOrMoldFeeUsd: 0
    }
  ];

  // Current order FOB per unit based on MOQ multiplier
  const { multiplier: moqMultiplier } = getMoqTierMultiplier(moq);
  const currentFobPerUnit = Number((targetFob * moqMultiplier).toFixed(2));
  const totalFobInventoryCost = Number((moq * currentFobPerUnit).toFixed(2));
  const toolingOrMoldFeeUsd = (moq < 500 && !isIngestible) ? 350 : 0;

  // International Freight Estimates:
  // Air Express (3–7 days): ~$7.50 / kg
  // Air Freight (10–14 days): ~$5.20 / kg
  // Ocean Sea DDP (25–40 days): ~$220 / CBM
  const airExpressKgRate = 7.50; // $7.50 / kg (Air Express 3-7 days)
  const airFreightKgRate = 5.20; // $5.20 / kg (Air Freight 10-14 days)
  const seaDdpCbmRate = 220.00;  // $220 / CBM (Ocean Sea DDP 25-40 days)

  const airExpressTotalCost = Number((chargeableWeightKg * airExpressKgRate).toFixed(2));
  const airFreightTotalCost = Number((chargeableWeightKg * airFreightKgRate).toFixed(2));
  const seaDdpTotalCost = Number((Math.max(1, totalShipmentCbm) * seaDdpCbmRate).toFixed(2));

  const freightEstimates: FreightModeEstimate[] = [
    {
      modeName: "Ocean Sea DDP (25–40 days)",
      transitDays: "25 - 40 Days",
      ratePerCbmUsd: seaDdpCbmRate,
      rateDisplay: `$${seaDdpCbmRate.toFixed(2)} / CBM`,
      totalFreightCostUsd: seaDdpTotalCost,
      freightCostPerUnitUsd: Number((seaDdpTotalCost / moq).toFixed(2)),
      recommendedFor: "Optimal for standard ocean reorders & high volume catalog scale"
    },
    {
      modeName: "Air Freight (10–14 days)",
      transitDays: "10 - 14 Days",
      ratePerKgUsd: airFreightKgRate,
      rateDisplay: `$${airFreightKgRate.toFixed(2)} / kg`,
      totalFreightCostUsd: airFreightTotalCost,
      freightCostPerUnitUsd: Number((airFreightTotalCost / moq).toFixed(2)),
      recommendedFor: "Balanced speed and cost for initial scale or rapid stock replenishment"
    },
    {
      modeName: "Air Express (3–7 days)",
      transitDays: "3 - 7 Days",
      ratePerKgUsd: airExpressKgRate,
      rateDisplay: `$${airExpressKgRate.toFixed(2)} / kg`,
      totalFreightCostUsd: airExpressTotalCost,
      freightCostPerUnitUsd: Number((airExpressTotalCost / moq).toFixed(2)),
      recommendedFor: "Initial sample batches, test launches, or emergency stockout mitigation"
    }
  ];

  const customsDutyRatePercent = isIngestible ? 3.0 : 4.5; // Food/Supplements average HTS ~3%, Hardware ~4.5%
  const customsDutyPerUnitUsd = Number((currentFobPerUnit * (customsDutyRatePercent / 100)).toFixed(2));
  const totalCustomsDutyUsd = Number((totalFobInventoryCost * (customsDutyRatePercent / 100)).toFixed(2));

  // 3% commercial payment buffer (wire/escrow/payment processing/currency buffer)
  const commercialBufferRatePercent = 3.0;
  const commercialBufferPerUnitUsd = Number((currentFobPerUnit * (commercialBufferRatePercent / 100)).toFixed(2));
  const commercialBufferUsd = Number(((totalFobInventoryCost + toolingOrMoldFeeUsd) * (commercialBufferRatePercent / 100)).toFixed(2));

  const freightSeaPerUnit = freightEstimates[0].freightCostPerUnitUsd;
  const freightAirPerUnit = freightEstimates[2].freightCostPerUnitUsd;

  const totalLandedCostPerUnitSea = Number((currentFobPerUnit + freightSeaPerUnit + customsDutyPerUnitUsd + commercialBufferPerUnitUsd).toFixed(2));
  const totalLandedCostPerUnitAir = Number((currentFobPerUnit + freightAirPerUnit + customsDutyPerUnitUsd + commercialBufferPerUnitUsd).toFixed(2));

  // Capital Outlay Projection for First Production Run (Sea DDP default)
  const selectedFreight = freightEstimates[0]; // Ocean Sea DDP default
  const totalCapitalOutlayUsd = Number(
    (totalFobInventoryCost + toolingOrMoldFeeUsd + selectedFreight.totalFreightCostUsd + totalCustomsDutyUsd + commercialBufferUsd).toFixed(2)
  );
  const capitalOutlayPerUnitUsd = Number((totalCapitalOutlayUsd / moq).toFixed(2));

  const capitalOutlayProjection: CapitalOutlayProjection = {
    initialOrderQty: moq,
    fobUnitCost: currentFobPerUnit,
    totalInventoryCost: totalFobInventoryCost,
    toolingOrMoldFeeUsd,
    selectedFreightModeName: selectedFreight.modeName,
    totalFreightCostUsd: selectedFreight.totalFreightCostUsd,
    customsDutyRatePercent,
    totalCustomsDutyUsd,
    commercialBufferRatePercent,
    commercialBufferUsd,
    totalCapitalOutlayUsd,
    capitalOutlayPerUnitUsd
  };

  // Amazon FBA fee estimations
  const referralFee = params.retailPriceUsd * 0.15;
  const fbaPickPack = 4.35;
  const ppcAllowance = params.retailPriceUsd * 0.12;
  const netProfitSea = params.retailPriceUsd - totalLandedCostPerUnitSea - referralFee - fbaPickPack - ppcAllowance;
  const netMarginAtLandedSea = Number(((netProfitSea / params.retailPriceUsd) * 100).toFixed(1));

  // Category-Tailored Bilingual RFQ Generation
  let bilingualRfqTemplateEnglish = '';
  let bilingualRfqTemplateChinese = '';

  const materialsStr = params.primaryMaterials.length > 0 ? params.primaryMaterials.join(', ') : (isIngestible ? 'Micro-encapsulated Botanical Powder, Food-Grade Foil Pouch' : '6061 Aerospace Aluminum, Food-Grade Silicone');

  if (isIngestible) {
    bilingualRfqTemplateEnglish = `Dear Sourcing & Sales Manager,

My name is Lead Sourcing Director at our Amazon FBA Brand. We are actively expanding our ${params.category} catalog and are preparing to issue a purchase order for:

Product: ${params.productTitle}
Initial Order Quantity (MOQ): ${moq.toLocaleString()} Units (Target repeat order: 3,000 - 5,000 units every 60 days)
Target Unit Price (FOB Ningbo/Shenzhen): $${targetFob.toFixed(2)} USD

SPECIFIC MANUFACTURING & COMPLIANCE REQUIREMENTS (INGESTIBLE / FOOD GRADE):
1. Mandatory Quality & Testing Certifications:
   - Certificate of Analysis (COA) for every batch (HPLC/LC-MS purity assay)
   - cGMP / ISO 22000 / HACCP / FDA facility registration certificates
   - Third-party microbiological & heavy metal lab test reports (E. coli, Salmonella, Lead, Arsenic, Cadmium, Mercury)
2. Moisture-Barrier Packaging & Stability:
   - Packaging Spec: ${params.packagingType}
   - Must include multi-layer nitrogen-flushed foil sealing / desiccant protection against humidity clumping
   - Accelerated shelf-life stability test reports (Minimum 24-month guaranteed shelf life)
3. Primary Ingredients / Formulation: ${materialsStr}
4. Custom Enhancements & Format Pivots:
${(params.customFeatures || []).map((f) => `   - ${f}`).join('\n') || '   - Micro-encapsulated formulation for instant cold-water solubility\n   - Single-serve moisture-barrier stick pack / pouch tear-notch design'}

PLEASE PROVIDE YOUR FORMAL QUOTATION WITH:
- Tiered FOB pricing for 500 / 1,000 / 3,000 / 5,000 units & Minimum Order Quantity (MOQ)
- Sample fee and express air sample lead time to our QA testing lab
- Master carton specifications (Units/carton, Carton dimensions L*W*H in cm, Gross weight in KG)
- Mass production lead time for 1,000 units

We look forward to establishing a long-term win-win partnership.

Best regards,
Procurement Team`;

    bilingualRfqTemplateChinese = `尊敬的工厂销售负责人您好：

我们是专注于亚马逊欧美站点的品牌采购团队。目前我们正在采购【${params.productTitle}】（食品/膳食补充剂类），首单计划采购 ${moq.toLocaleString()} 件（后续每60天返单 3000-5000 件）。

我们的目标采购价（FOB深圳/宁波）：${targetFob.toFixed(2)} 美金。

生产资质与品质防潮要求：
1. 资质与检测报告要求：
   - 每批次必须提供检测报告 (COA，含HPLC/LC-MS纯度分析)
   - 工厂需具备 cGMP / ISO 22000 / HACCP / FDA 注册资质
   - 第三方重金属及微生物检测报告（无大肠杆菌、沙门氏菌、铅、砷、汞等）
2. 包装防潮与保质期要求：
   - 包装规格：${params.packagingType}
   - 高阻隔氮气充填/防潮铝箔封口/干燥剂保护，防结块防氧化
   - 24个月保质期稳定性测试报告（Shelf-life Stability Test Report）
3. 核心成分与配方材质：${materialsStr}
4. 关键工艺与结构改动：
${(params.customFeatures || []).map(f => `   - ${f}`).join('\n') || '   - 微胶囊化处理提升冷水溶解度\n   - 易撕口单条防潮高阻隔包装设计'}

请麻烦您提供以下正式报价信息：
1. 500件 / 1000件 / 3000件 / 5000件 的梯度单价与最小起订量 (MOQ)
2. 定制打样费用及寄样周期
3. 外箱装箱规格（每箱装箱数、外箱尺寸长宽高cm、每箱毛重kg）
4. 1000件大货生产周期

期待与贵司建立长期稳定的深度合作！

采购部 敬上`;
  } else {
    // Hardware / Mechanical / Durable Product Tailored RFQ
    bilingualRfqTemplateEnglish = `Dear Sourcing & Sales Manager,

My name is Lead Sourcing Director at our Amazon FBA Brand. We are actively expanding our ${params.category} catalog and are preparing to issue a purchase order for:

Product: ${params.productTitle}
Initial Order Quantity (MOQ): ${moq.toLocaleString()} Units (Target repeat order: 3,000 - 5,000 units every 60 days)
Target Unit Price (FOB Ningbo/Shenzhen): $${targetFob.toFixed(2)} USD

SPECIFIC MANUFACTURING & HARDWARE SPECIFICATIONS:
1. Precision Tolerances & Material Certifications:
   - CNC machining dimensional tolerance: +/- 0.05mm (CMM inspection compliance)
   - Material Alloy Certification: Mill Test Report (MTR) for materials (${materialsStr})
   - Anodizing / Surface Treatment: Type II Hard Anodized / Corrosion-resistant coating
2. Tooling & Custom Mold Costs:
   - Itemized quote for custom CNC tooling / injection mold / NRE setup fees
   - Sample turnaround time from CAD approval to physical sample arrival
3. Packaging Specification: ${params.packagingType} with custom 4-color printed artwork & Amazon FNSKU barcode sticker.
4. Custom Engineering Enhancements:
${(params.customFeatures || []).map((f) => `   - ${f}`).join('\n') || '   - Reinforced metal joint to prevent fracture failures under daily load\n   - Laser micro-etched anti-fatigue ergonomic grip'}

PLEASE PROVIDE YOUR FORMAL QUOTATION WITH:
- Tiered FOB pricing for 500 / 1,000 / 3,000 / 5,000 units & Minimum Order Quantity (MOQ)
- Itemized custom tooling / mold costs and CAD sample turnaround times
- Master carton specifications (Units/carton, Carton dimensions L*W*H in cm, Gross weight in KG)
- Mass production lead time for 1,000 units

We look forward to establishing a long-term win-win partnership.

Best regards,
Procurement Team`;

    bilingualRfqTemplateChinese = `尊敬的工厂销售负责人您好：

我们是专注于亚马逊欧美站点的品牌采购团队。目前我们正在采购【${params.productTitle}】（精密五金/硬件类），首单计划采购 ${moq.toLocaleString()} 件（后续每60天返单 3000-5000 件）。

我们的目标采购价（FOB深圳/宁波）：${targetFob.toFixed(2)} 美金。

五金加工与材质公差要求：
1. 加工精度与材质证明：
   - CNC数控加工公差标准：+/- 0.05mm（提供三坐标CMM检测报告）
   - 材质出厂证明：提供原材料材质单（MTR，如 ${materialsStr}）
   - 表面处理：II型硬质阳极氧化/防腐耐磨涂层
2. 模具与打样费用（Custom Tooling & Sample Turnaround）：
   - 专项说明定制模具/治具费（NRE Tooling Fee）及退模条件
   - 确认CAD图纸后的样品交付周期（Sample Turnaround Time）
3. 包装要求：${params.packagingType}，含4色定制印刷及亚马逊FNSKU外箱条码贴标。
4. 关键结构改动：
${(params.customFeatures || []).map(f => `   - ${f}`).join('\n') || '   - 连结处结构强化，杜绝受力断裂缺陷\n   - 激光微米级防滑防指纹纹理'}

请麻烦您提供以下正式报价信息：
1. 500件 / 1000件 / 3000件 / 5000件 的梯度单价与最小起订量 (MOQ)
2. 模具开模费用及打样周期
3. 外箱装箱规格（每箱装箱数、外箱尺寸长宽高cm、每箱毛重kg）
4. 1000件大货生产周期

期待与贵司建立长期稳定的深度合作！

采购部 敬上`;
  }

  return {
    productTitle: params.productTitle,
    category: params.category,
    isIngestibleProduct: isIngestible,
    targetFobPriceUsd: targetFob,
    tieredPricingEstimate,
    packagingAndCartonPhysics: {
      unitsPerMasterCarton: unitsPerCarton,
      cartonDimensionsCm: { length: cartonL, width: cartonW, height: cartonH },
      cartonDimensionsInches: {
        length: Number((cartonL / 2.54).toFixed(1)),
        width: Number((cartonW / 2.54).toFixed(1)),
        height: Number((cartonH / 2.54).toFixed(1))
      },
      cartonGrossWeightKg: cartonGrossKg,
      cartonCbm,
      totalCartonsForMoq: totalCartons,
      totalShipmentCbm,
      totalShipmentGrossWeightKg: totalActualWeightKg,
      volumetricWeightKg,
      chargeableWeightKg,
      containerFit20Ft,
      containerFit40Ft
    },
    freightEstimates,
    customsDutyRatePercent,
    customsDutyPerUnitUsd,
    commercialBufferRatePercent,
    commercialBufferPerUnitUsd,
    totalLandedCostPerUnitSea,
    totalLandedCostPerUnitAir,
    netMarginAtLandedSea,
    capitalOutlayProjection,
    bilingualRfqTemplateEnglish,
    bilingualRfqTemplateChinese
  };
}
