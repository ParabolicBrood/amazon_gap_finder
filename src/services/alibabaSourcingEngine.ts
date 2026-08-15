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
  ratePerKgUsd: number;
  totalFreightCostUsd: number;
  freightCostPerUnitUsd: number;
  recommendedFor: string;
}

export interface SupplierRfqPackage {
  productTitle: string;
  targetFobPriceUsd: number;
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

export function generateSupplierRfqPackage(params: SupplierRfqParams): SupplierRfqPackage {
  const targetFob = params.targetFobPriceUsd > 0 ? params.targetFobPriceUsd : (params.retailPriceUsd * 0.18 || 5.50);
  const moq = params.initialOrderQty || 1000;
  
  // Calculate packaging geometry
  const unitL = params.unitDimensionsCm.length || 18;
  const unitW = params.unitDimensionsCm.width || 12;
  const unitH = params.unitDimensionsCm.height || 6;
  const unitKg = params.unitWeightKg || 0.42;

  // Master carton fits e.g. 24 or 36 units
  const unitsPerCarton = unitL * unitW * unitH > 2000 ? 12 : (unitL * unitW * unitH > 1000 ? 24 : 48);
  const cartonL = Number((unitL * 2 + 4).toFixed(1));
  const cartonW = Number((unitW * 3 + 4).toFixed(1));
  const cartonH = Number((unitH * (unitsPerCarton / 6) + 4).toFixed(1));
  
  const cartonCbm = Number(((cartonL * cartonW * cartonH) / 1_000_000).toFixed(4));
  const cartonGrossKg = Number((unitKg * unitsPerCarton + 1.2).toFixed(2)); // +1.2kg for carton box

  const totalCartons = Math.ceil(moq / unitsPerCarton);
  const totalShipmentCbm = Number((totalCartons * cartonCbm).toFixed(3));
  const totalActualWeightKg = Number((totalCartons * cartonGrossKg).toFixed(1));
  
  // Volumetric weight divisor: 5000 (air/express standard) or 6000
  const volumetricWeightKg = Number(((cartonL * cartonW * cartonH * totalCartons) / 5000).toFixed(1));
  const chargeableWeightKg = Math.max(totalActualWeightKg, volumetricWeightKg);

  // Container fit
  const containerFit20Ft = Math.floor((28 / cartonCbm) * unitsPerCarton);
  const containerFit40Ft = Math.floor((58 / cartonCbm) * unitsPerCarton);

  // Tiered pricing
  const tieredPricingEstimate = [
    {
      moqTier: 500,
      estimatedFobPerUnit: Number((targetFob * 1.15).toFixed(2)),
      totalInventoryCost: Number((500 * targetFob * 1.15).toFixed(2)),
      toolingOrMoldFeeUsd: 350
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

  // Freight modes
  const seaStandardRate = 1.80; // $1.80/kg
  const seaMatsonRate = 2.90; // $2.90/kg
  const airExpressRate = 7.50; // $7.50/kg

  const freightEstimates: FreightModeEstimate[] = [
    {
      modeName: "Sea DDP (Standard Ocean Freight)",
      transitDays: "28 - 35 Days",
      ratePerKgUsd: seaStandardRate,
      totalFreightCostUsd: Number((chargeableWeightKg * seaStandardRate).toFixed(2)),
      freightCostPerUnitUsd: Number(((chargeableWeightKg * seaStandardRate) / moq).toFixed(2)),
      recommendedFor: "Optimal for high margins and standard reorders"
    },
    {
      modeName: "Matson CLX Sea Express DDP",
      transitDays: "14 - 18 Days",
      ratePerKgUsd: seaMatsonRate,
      totalFreightCostUsd: Number((chargeableWeightKg * seaMatsonRate).toFixed(2)),
      freightCostPerUnitUsd: Number(((chargeableWeightKg * seaMatsonRate) / moq).toFixed(2)),
      recommendedFor: "Fast replenishment during Q4 holiday spikes"
    },
    {
      modeName: "Air Express DDP (DHL / FedEx / UPS)",
      transitDays: "5 - 7 Days",
      ratePerKgUsd: airExpressRate,
      totalFreightCostUsd: Number((chargeableWeightKg * airExpressRate).toFixed(2)),
      freightCostPerUnitUsd: Number(((chargeableWeightKg * airExpressRate) / moq).toFixed(2)),
      recommendedFor: "Initial 200-unit test batch or emergency stockout mitigation"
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

  // Bilingual RFQ Generator (English)
  const bilingualRfqTemplateEnglish = `Dear Sourcing & Sales Manager,

My name is Lead Sourcing Director at our Amazon FBA Brand. We are actively expanding our ${params.category} catalog and are preparing to issue a purchase order for:

Product: ${params.productTitle}
Initial Order Quantity: ${moq.toLocaleString()} Units (Target repeat order: 3,000 - 5,000 units every 60 days)
Target Unit Price (FOB Ningbo/Shenzhen): $${targetFob.toFixed(2)} USD

SPECIFIC MANUFACTURING & OEM REQUIREMENTS:
1. Primary Materials: ${params.primaryMaterials.join(', ') || 'High Grade Aluminum / Reinforced Polymer'}
2. Custom Enhancements:
${(params.customFeatures || []).map((f) => `   - ${f}`).join('\n') || '   - Reinforced hinge & zero-wobble joint\n   - Micro-textured anti-slip ergonomic finish'}
3. Packaging: ${params.packagingType} with custom 4-color printed artwork & Amazon FNSKU barcode sticker.
4. Quality & Compliance: 100% pre-shipment inspection, drop-test compliance, CE / FDA / RoHS standard testing reports.

PLEASE PROVIDE YOUR FORMAL QUOTATION WITH:
- Tiered FOB pricing for 500 / 1,000 / 3,000 / 5,000 units
- Sample fee and express air sample lead time to our testing lab
- Master carton specifications (Units/carton, Carton dimensions L*W*H in cm, Gross weight in KG)
- Mass production lead time for 1,000 units

We look forward to establishing a long-term win-win partnership.

Best regards,
Procurement Team`;

  // Mandarin Chinese RFQ for direct factory communication on 1688 / WeChat / Alibaba
  const bilingualRfqTemplateChinese = `尊敬的工厂销售负责人您好：

我们是专注于亚马逊欧美站点的品牌采购团队。目前我们正在采购【${params.productTitle}】产品，首单计划采购 ${moq.toLocaleString()} 件（后续每60天返单 3000-5000 件）。

我们的目标采购价（FOB深圳/宁波）：${targetFob.toFixed(2)} 美金。

定制与工艺要求：
1. 核心材质：${params.primaryMaterials.join('、') || '航空级铝合金 / 食品级硅胶 / 加强ABS'}
2. 关键结构改动：
${(params.customFeatures || []).map(f => `   - ${f}`).join('\n') || '   - 铰链与连接处强化结构，杜绝断裂缺陷\n   - 表面微米级激光防滑防指纹纹理'}
3. 包装要求：${params.packagingType}，含4色定制印刷及亚马逊FNSKU外箱条码贴标。
4. 品控标准：出货前全检，符合跌落测试标准及FDA/CE环保认证。

请麻烦您提供以下正式报价信息：
1. 500件 / 1000件 / 3000件 / 5000件 的梯度单价（含税或不含税出厂价/FOB价）
2. 定制打样费用及寄样周期
3. 外箱装箱规格（每箱装箱数、外箱尺寸长宽高cm、每箱毛重kg）
4. 1000件大货生产周期

期待与贵司建立长期稳定的深度合作！

采购部 敬上`;

  return {
    productTitle: params.productTitle,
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
    totalLandedCostPerUnitSea,
    totalLandedCostPerUnitAir,
    netMarginAtLandedSea,
    bilingualRfqTemplateEnglish,
    bilingualRfqTemplateChinese
  };
}
