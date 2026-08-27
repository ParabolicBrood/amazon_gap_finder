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
  packagingType: 'Custom Color Gift Box + EVA' | 'Foldable Matte Box' | 'Polybag + Barcode' | 'Hard Clamshell';
}

export interface FreightModeEstimate {
  modeName: string;
  transitDays: string;
  ratePerKgUsd?: number;
  ratePerCbmUsd?: number;
  rateFormatted: string;
  totalFreightCostUsd: number;
  freightCostPerUnitUsd: number;
  recommendedFor: string;
}

export interface SupplierRfqPackage {
  productTitle: string;
  targetFobPriceUsd: number;
  isIngestibleOrFood: boolean;
  tieredPricingEstimate: {
    moqTier: number;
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
  totalLandedCostPerUnitSea: number;
  totalLandedCostPerUnitAir: number;
  netMarginAtLandedSea: number;
  bilingualRfqTemplateEnglish: string;
  bilingualRfqTemplateChinese: string;
}

export function isIngestibleCategoryOrTitle(category: string, productTitle: string): boolean {
  const normCategory = (category || "").toLowerCase();
  const normTitle = (productTitle || "").toLowerCase();

  const ingestibleTokens = [
    "grocery", "gourmet", "health", "supplement", "food", "beverage",
    "tea", "ingestible", "vitamin", "dietary", "nutrition", "apigenin",
    "berberine", "glutathione", "powder", "extract", "electrolytes",
    "capsule", "gummy", "botanical", "adaptogen", "creatine", "protein",
    "collagen", "matcha", "herbal", "tincture", "drops", "probiotic",
    "magnesium", "nootropic", "mushroom", "sachet", "stick pack", "coffee"
  ];

  return ingestibleTokens.some(token => normCategory.includes(token) || normTitle.includes(token));
}

export function generateSupplierRfqPackage(params: SupplierRfqParams): SupplierRfqPackage {
  const targetFob = params.targetFobPriceUsd > 0 ? params.targetFobPriceUsd : (params.retailPriceUsd * 0.18 || 5.50);
  const moq = params.initialOrderQty || 1000;
  
  const isIngestible = isIngestibleCategoryOrTitle(params.category, params.productTitle);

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

  // Tiered pricing estimate
  const tieredPricingEstimate = [
    {
      moqTier: 500,
      estimatedFobPerUnit: Number((targetFob * 1.15).toFixed(2)),
      totalInventoryCost: Number((500 * targetFob * 1.15).toFixed(2)),
      toolingOrMoldFeeUsd: isIngestible ? 0 : 350
    },
    {
      moqTier: 1000,
      estimatedFobPerUnit: Number(targetFob.toFixed(2)),
      totalInventoryCost: Number((1000 * targetFob).toFixed(2)),
      toolingOrMoldFeeUsd: 0
    },
    {
      moqTier: 3000,
      estimatedFobPerUnit: Number((targetFob * 0.90).toFixed(2)),
      totalInventoryCost: Number((3000 * targetFob * 0.90).toFixed(2)),
      toolingOrMoldFeeUsd: 0
    },
    {
      moqTier: 5000,
      estimatedFobPerUnit: Number((targetFob * 0.82).toFixed(2)),
      totalInventoryCost: Number((5000 * targetFob * 0.82).toFixed(2)),
      toolingOrMoldFeeUsd: 0
    }
  ];

  // Freight mode calculations:
  // Sea shipping is priced by volume in CBM ($180–$260/CBM)
  // Air shipping is priced by chargeable weight in KG ($6–$9/kg)
  const seaStandardRateCbm = 210.0; // $210/CBM (standard ocean freight)
  const seaMatsonRateCbm = 250.0;   // $250/CBM (express Matson sea freight)
  const airExpressRateKg = 7.50;     // $7.50/kg (air express DDP)

  // Minimum 1 CBM billable floor for LCL sea freight
  const billableSeaCbm = Math.max(1.0, totalShipmentCbm);

  const totalSeaStandardFreight = Number((billableSeaCbm * seaStandardRateCbm).toFixed(2));
  const seaStandardPerUnit = Number((totalSeaStandardFreight / moq).toFixed(2));

  const totalSeaMatsonFreight = Number((billableSeaCbm * seaMatsonRateCbm).toFixed(2));
  const seaMatsonPerUnit = Number((totalSeaMatsonFreight / moq).toFixed(2));

  const totalAirFreight = Number((chargeableWeightKg * airExpressRateKg).toFixed(2));
  const airExpressPerUnit = Number((totalAirFreight / moq).toFixed(2));

  const freightEstimates: FreightModeEstimate[] = [
    {
      modeName: "Sea DDP (Standard Ocean Freight)",
      transitDays: "28 - 35 Days",
      ratePerCbmUsd: seaStandardRateCbm,
      rateFormatted: `$${seaStandardRateCbm.toFixed(2)} / m³ (CBM)`,
      totalFreightCostUsd: totalSeaStandardFreight,
      freightCostPerUnitUsd: seaStandardPerUnit,
      recommendedFor: "Optimal for high margins and standard reorders ($180–$260/CBM)"
    },
    {
      modeName: "Matson CLX Sea Express DDP",
      transitDays: "14 - 18 Days",
      ratePerCbmUsd: seaMatsonRateCbm,
      rateFormatted: `$${seaMatsonRateCbm.toFixed(2)} / m³ (CBM)`,
      totalFreightCostUsd: totalSeaMatsonFreight,
      freightCostPerUnitUsd: seaMatsonPerUnit,
      recommendedFor: "Fast replenishment during Q4 holiday spikes ($180–$260/CBM)"
    },
    {
      modeName: "Air Express DDP (DHL / FedEx / UPS)",
      transitDays: "5 - 7 Days",
      ratePerKgUsd: airExpressRateKg,
      rateFormatted: `$${airExpressRateKg.toFixed(2)} / kg`,
      totalFreightCostUsd: totalAirFreight,
      freightCostPerUnitUsd: airExpressPerUnit,
      recommendedFor: "Initial test batch or emergency stockout mitigation ($6–$9/kg)"
    }
  ];

  const customsDutyRatePercent = 4.5; // Average HTS duty
  const customsDutyPerUnitUsd = Number((targetFob * (customsDutyRatePercent / 100)).toFixed(2));
  
  const freightSeaPerUnit = freightEstimates[0].freightCostPerUnitUsd;
  const freightAirPerUnit = freightEstimates[2].freightCostPerUnitUsd;

  const totalLandedCostPerUnitSea = Number((targetFob + freightSeaPerUnit + customsDutyPerUnitUsd).toFixed(2));
  const totalLandedCostPerUnitAir = Number((targetFob + freightAirPerUnit + customsDutyPerUnitUsd).toFixed(2));

  // Amazon FBA fee estimations
  const referralFee = params.retailPriceUsd * 0.15;
  const fbaPickPack = 4.35;
  const ppcAllowance = params.retailPriceUsd * 0.12;
  const netProfitSea = params.retailPriceUsd - totalLandedCostPerUnitSea - referralFee - fbaPickPack - ppcAllowance;
  const netMarginAtLandedSea = Number(((netProfitSea / params.retailPriceUsd) * 100).toFixed(1));

  // Build category-tailored requirements
  let englishRequirements = "";
  let chineseRequirements = "";

  if (isIngestible) {
    englishRequirements = `SPECIFIC MANUFACTURING & OEM REQUIREMENTS (FOOD & DIETARY SUPPLEMENT GRADE):
1. Quality Testing & Assay: COA (Certificate of Analysis) per batch, HPLC active assay, micro purity, and 3rd-party heavy metal compliance.
2. Facility Certification: ISO 22000 / cGMP (Current Good Manufacturing Practice) certification and active US FDA registration.
3. Moisture-Barrier Packaging Specs: High-barrier aluminum foil sachet / induction-sealed bottle with silica desiccant to guarantee product stability.
4. Minimum Order Quantity (MOQ): Confirm initial MOQ tiers (500, 1,000, 3,000, 5,000 units) with volume discount schedule.
5. Shelf-Life Stability: Full 24-month accelerated shelf-life stability test reports and storage guidelines.`;

    chineseRequirements = `定制与食品/膳食补充剂生产合规要求：
1. 质量检测与报告：每批次大货须提供 COA (分析证明书)、HPLC 含量检测及第三方重金属与微生物检测报告。
2. 工厂资质认证：生产车间须具备 ISO 22000 / cGMP 认证并在美国 FDA 完成注册备案。
3. 防潮包材规格：高阻隔复合铝箔条包 / 压敏撕拉感应封口膜及防潮干燥剂，确保产品绝不结块受潮。
4. 最小起订量 (MOQ)：明确 MOQ 阶梯报价（500件、1000件、3000件、5000件）与大货折扣。
5. 保质期与稳定性测试：提供完整的24个月加速稳定性及保质期测试报告。`;
  } else {
    englishRequirements = `SPECIFIC MANUFACTURING & OEM REQUIREMENTS (PRECISION HARDWARE & CNC):
1. Precision CNC Tolerances: Strict CNC machining tolerances within ±0.02mm (+/- 0.0008 in) on all critical mating surfaces.
2. Material Alloy Certification: Raw material alloy certificates (e.g., 6061-T6 Aerospace Aluminum / Stainless Steel) and RoHS/REACH compliance.
3. Tooling & Mold Fees: Itemized breakdown of custom tooling costs, CNC fixture charges, or NRE mold fees for sample vs mass production.
4. Sample Turnaround Time: Exact lead time for T1 golden sample fabrication, CMM inspection, and air courier dispatch.`;

    chineseRequirements = `定制与精密硬件/CNC加工要求：
1. 精密加工公差：关键装配面 CNC 加工公差严格控制在 ±0.02mm 以内。
2. 材质与合金认证：提供原材料合金材质认证报告（如 6061-T6 航空铝 / 304不锈钢）及 RoHS/REACH 环保检测。
3. 模具与夹具费用：明确列出打样与量产所需的定制模具费、CNC专用夹具费及 NRE 费用明细。
4. 样品周期与交期：明确提供 T1 首样打样制作周期、出厂检验及快递寄样时间。`;
  }

  // Bilingual RFQ Generator (English)
  const bilingualRfqTemplateEnglish = `Dear Sourcing & Sales Manager,

My name is Lead Sourcing Director at our Amazon FBA Brand. We are actively expanding our ${params.category} catalog and are preparing to issue a purchase order for:

Product: ${params.productTitle}
Initial Order Quantity: ${moq.toLocaleString()} Units (Target repeat order: 3,000 - 5,000 units every 60 days)
Target Unit Price (FOB Ningbo/Shenzhen): $${targetFob.toFixed(2)} USD

${englishRequirements}

${params.customFeatures && params.customFeatures.length > 0 ? `ADDITIONAL CUSTOM ENHANCEMENTS:\n${params.customFeatures.map(f => ` - ${f}`).join('\n')}\n` : ''}
PACKAGING & COMPLIANCE:
- Packaging Type: ${params.packagingType} with custom 4-color printed artwork & Amazon FNSKU barcode sticker.
- Quality Check: 100% pre-shipment inspection, 1.5m packaging drop-test compliance.

PLEASE PROVIDE YOUR FORMAL QUOTATION WITH:
- Tiered FOB pricing for 500 / 1,000 / 3,000 / 5,000 units
- Sample fee and express air sample lead time to our testing lab
- Master carton specifications (Units/carton, Carton dimensions L*W*H in cm, Gross weight in KG, total CBM)
- Mass production lead time for ${moq.toLocaleString()} units

We look forward to establishing a long-term win-win partnership.

Best regards,
Procurement Team`;

  // Mandarin Chinese RFQ for direct factory communication
  const bilingualRfqTemplateChinese = `尊敬的工厂销售负责人您好：

我们是专注于亚马逊欧美站点的品牌采购团队。目前我们正在采购【${params.productTitle}】产品，首单计划采购 ${moq.toLocaleString()} 件（后续每60天返单 3000-5000 件）。

我们的目标采购价（FOB深圳/宁波）：${targetFob.toFixed(2)} 美金。

${chineseRequirements}

${params.customFeatures && params.customFeatures.length > 0 ? `其他定制改动：\n${params.customFeatures.map(f => ` - ${f}`).join('\n')}\n` : ''}
包装与合规标准：
- 包装形式：${params.packagingType}，含4色定制印刷及亚马逊FNSKU外箱条码贴标。
- 品控标准：出货前全检，符合1.5米跌落测试标准。

请麻烦您提供以下正式报价信息：
1. 500件 / 1000件 / 3000件 / 5000件 的梯度单价（FOB价/出厂价）
2. 定制打样费用及寄样周期
3. 外箱装箱规格（每箱装箱数、外箱尺寸长宽高cm、每箱毛重kg、外箱CBM）
4. ${moq.toLocaleString()}件大货生产周期

期待与贵司建立长期稳定的深度合作！

采购部 敬上`;

  return {
    productTitle: params.productTitle,
    targetFobPriceUsd: targetFob,
    isIngestibleOrFood: isIngestible,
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
    totalLandedCostPerUnitSea,
    totalLandedCostPerUnitAir,
    netMarginAtLandedSea,
    bilingualRfqTemplateEnglish,
    bilingualRfqTemplateChinese
  };
}
