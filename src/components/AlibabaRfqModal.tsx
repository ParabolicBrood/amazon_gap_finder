import React, { useState, useEffect } from "react";
import {
  X,
  Package,
  Ship,
  Plane,
  Truck,
  Copy,
  Check,
  Globe,
  DollarSign,
  FileSpreadsheet,
  Boxes,
  Percent,
  Sliders,
  Scale,
  ShieldCheck,
  Wrench
} from "lucide-react";
import {
  SupplierRfqParams,
  SupplierRfqPackage,
  generateSupplierRfqPackage,
  isIngestibleCategory
} from "../services/alibabaSourcingEngine";

export interface AlibabaRfqModalParams {
  keyword?: string;
  price?: number;
  productTitle?: string;
  category?: string;
  targetFobPrice?: number;
  retailPrice?: number;
  materials?: string[];
}

interface AlibabaRfqModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialParams?: AlibabaRfqModalParams | null;
}

export const AlibabaRfqModal: React.FC<AlibabaRfqModalProps> = ({
  isOpen,
  onClose,
  initialParams
}) => {
  const [productTitle, setProductTitle] = useState(initialParams?.productTitle || "Upgraded Ergonomic Aluminum Handle Grip");
  const [category, setCategory] = useState(initialParams?.category || "Sports & Outdoors");
  const [retailPrice, setRetailPrice] = useState(initialParams?.retailPrice || 34.99);
  const [targetFobPrice, setTargetFobPrice] = useState(initialParams?.targetFobPrice || 5.80);
  const [moq, setMoq] = useState(1000);

  const isIngestible = isIngestibleCategory(category, productTitle);

  const [packagingType, setPackagingType] = useState<SupplierRfqParams['packagingType']>(
    isIngestible ? 'Moisture-Barrier Foil Sachet / Pouch' : 'Custom Color Gift Box + EVA'
  );
  const [unitL, setUnitL] = useState(18);
  const [unitW, setUnitW] = useState(12);
  const [unitH, setUnitH] = useState(6);
  const [unitKg, setUnitKg] = useState(0.42);
  const [materials, setMaterials] = useState(
    initialParams?.materials?.join(', ') ||
      (isIngestible ? 'Micro-encapsulated Botanical Powder, Food-Grade Foil Pouch' : '6061 Aerospace Aluminum, Food-Grade Silicone')
  );

  const [rfqPackage, setRfqPackage] = useState<SupplierRfqPackage | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'rfq_en' | 'rfq_cn' | 'carton' | 'freight' | 'outlay'>('rfq_en');

  // Sync category or title changes
  useEffect(() => {
    const ingestible = isIngestibleCategory(category, productTitle);
    if (ingestible && packagingType === 'Custom Color Gift Box + EVA') {
      setPackagingType('Moisture-Barrier Foil Sachet / Pouch');
    }
  }, [category, productTitle]);

  useEffect(() => {
    if (isOpen) {
      calculateRfq();
    }
  }, [isOpen, productTitle, category, retailPrice, targetFobPrice, moq, packagingType, unitL, unitW, unitH, unitKg, materials]);

  const calculateRfq = () => {
    const pkg = generateSupplierRfqPackage({
      productTitle,
      category,
      targetFobPriceUsd: targetFobPrice,
      retailPriceUsd: retailPrice,
      initialOrderQty: moq,
      unitDimensionsCm: { length: unitL, width: unitW, height: unitH },
      unitWeightKg: unitKg,
      primaryMaterials: materials.split(',').map(m => m.trim()).filter(Boolean),
      customFeatures: isIngestibleCategory(category, productTitle)
        ? [
            "Micro-encapsulated formulation for instant cold-water solubility",
            "Single-serve moisture-barrier stick pack with tear-notch design",
            "Nitrogen-flushed high-barrier foil pouch packaging"
          ]
        : [
            "Reinforced 6061 metal joint to prevent crack failures under load",
            "Laser micro-etched anti-fatigue silicone grip",
            "Custom fitted EVA hard-shell zippered travel case inclusion"
          ],
      packagingType
    });
    setRfqPackage(pkg);
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="alibaba-rfq-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 p-3 sm:p-4 overflow-y-auto"
    >
      <div className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-800 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:shadow-none rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-2 border-neutral-900 dark:border-slate-800 bg-neutral-900 dark:bg-slate-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500 border-2 border-blue-400 text-white flex items-center justify-center font-black shadow-[2px_2px_0px_0px_rgba(255,255,255,0.2)] dark:shadow-none">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="alibaba-rfq-modal-title" className="text-lg font-black tracking-tight text-white">Alibaba Supplier RFQ & Volumetric Freight Estimator</h2>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/40 text-[10px] font-black uppercase tracking-wider">
                  Bilingual English & 中文
                </span>
                {rfqPackage && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border ${
                    rfqPackage.isIngestibleProduct
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                      : "bg-amber-500/20 text-amber-300 border-amber-400/40"
                  }`}>
                    {rfqPackage.isIngestibleProduct ? (
                      <>
                        <ShieldCheck className="w-3 h-3 text-emerald-400" />
                        Ingestible / Food Spec (COA + GMP + Moisture)
                      </>
                    ) : (
                      <>
                        <Wrench className="w-3 h-3 text-amber-400" />
                        Hardware Spec (CNC + Alloy MTR + Tooling)
                      </>
                    )}
                  </span>
                )}
              </div>
              <p className="text-xs text-neutral-300 dark:text-slate-400 mt-0.5">
                Generates category-tailored RFQ templates (COA/GMP vs. CNC/Alloy), master carton CBM, and Sea DDP ($180–$260/CBM) / Air DDP ($6–$9/kg) economics.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 dark:hover:bg-slate-800 transition-colors focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-neutral-50/50 dark:bg-slate-950/50">
          
          {/* Left Column: Sourcing Parameters */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-neutral-700 dark:text-slate-300" />
                Sourcing Inputs
              </h3>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Product Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="w-full text-xs font-bold px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none bg-white dark:bg-slate-950 text-neutral-900 dark:text-slate-100 min-h-[44px]"
                >
                  <option value="Health & Household">Health & Household (Supplements / Ingestibles)</option>
                  <option value="Grocery & Gourmet Food">Grocery & Gourmet Food (Ingestible / Food)</option>
                  <option value="Home & Kitchen">Home & Kitchen (Hardware / Appliances)</option>
                  <option value="Sports & Outdoors">Sports & Outdoors (Gear / Equipment)</option>
                  <option value="Tools & Home Improvement">Tools & Home Improvement (Precision Hardware)</option>
                  <option value="Beauty & Personal Care">Beauty & Personal Care</option>
                  <option value="Pet Supplies">Pet Supplies</option>
                  <option value="Industrial & Scientific">Industrial & Scientific</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Product Title</label>
                <input
                  type="text"
                  value={productTitle}
                  onChange={e => setProductTitle(e.target.value)}
                  className="w-full text-xs font-bold px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100 focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Primary Materials / Formula</label>
                <input
                  type="text"
                  value={materials}
                  onChange={e => setMaterials(e.target.value)}
                  placeholder="e.g., 6061 Aluminum or Micro-encapsulated Botanical Powder"
                  className="w-full text-xs font-bold px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100 focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Retail Target Price</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-2 text-xs font-bold text-neutral-400 dark:text-slate-500">$</span>
                    <input
                      type="number"
                      step="0.5"
                      value={retailPrice}
                      onChange={e => setRetailPrice(parseFloat(e.target.value) || 0)}
                      className="w-full text-xs font-bold pl-6 pr-2 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100 focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Target FOB Unit Cost</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-2 text-xs font-bold text-neutral-400 dark:text-slate-500">$</span>
                    <input
                      type="number"
                      step="0.1"
                      value={targetFobPrice}
                      onChange={e => setTargetFobPrice(parseFloat(e.target.value) || 0)}
                      className="w-full text-xs font-bold pl-6 pr-2 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100 focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Initial Order Quantity (MOQ)</label>
                <select
                  value={moq}
                  onChange={e => setMoq(parseInt(e.target.value, 10))}
                  className="w-full text-xs font-bold px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none bg-white dark:bg-slate-950 text-neutral-900 dark:text-slate-100 min-h-[44px]"
                >
                  <option value={500}>500 Units (Test Batch)</option>
                  <option value={1000}>1,000 Units (Standard First PO)</option>
                  <option value={3000}>3,000 Units (Growth Volume)</option>
                  <option value={5000}>5,000 Units (Scale Volume)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Packaging Specification</label>
                <select
                  value={packagingType}
                  onChange={e => setPackagingType(e.target.value as any)}
                  className="w-full text-xs font-bold px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none bg-white dark:bg-slate-950 text-neutral-900 dark:text-slate-100 min-h-[44px]"
                >
                  <option value="Custom Color Gift Box + EVA">Custom Color Gift Box + EVA Foam Insert</option>
                  <option value="Foldable Matte Box">Foldable Matte Box (Space Saver)</option>
                  <option value="Polybag + Barcode">Polybag + Barcode (Minimal Cost)</option>
                  <option value="Hard Clamshell">Rigid Blister Clamshell</option>
                  <option value="Moisture-Barrier Foil Sachet / Pouch">Moisture-Barrier Foil Sachet / Pouch (Nitrogen Sealed)</option>
                  <option value="Induction-Sealed PET Jar">Induction-Sealed PET Tub / Jar</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Unit Dimensions (L × W × H in cm)</label>
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="number"
                    value={unitL}
                    onChange={e => setUnitL(parseFloat(e.target.value) || 1)}
                    className="text-xs font-mono font-bold px-2 py-1.5 border-2 border-neutral-300 dark:border-slate-700 rounded-lg text-center bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100"
                    placeholder="L"
                  />
                  <input
                    type="number"
                    value={unitW}
                    onChange={e => setUnitW(parseFloat(e.target.value) || 1)}
                    className="text-xs font-mono font-bold px-2 py-1.5 border-2 border-neutral-300 dark:border-slate-700 rounded-lg text-center bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100"
                    placeholder="W"
                  />
                  <input
                    type="number"
                    value={unitH}
                    onChange={e => setUnitH(parseFloat(e.target.value) || 1)}
                    className="text-xs font-mono font-bold px-2 py-1.5 border-2 border-neutral-300 dark:border-slate-700 rounded-lg text-center bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100"
                    placeholder="H"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Unit Weight (KG)</label>
                <input
                  type="number"
                  step="0.05"
                  value={unitKg}
                  onChange={e => setUnitKg(parseFloat(e.target.value) || 0.1)}
                  className="w-full text-xs font-mono font-bold px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Landed Economics Summary */}
            {rfqPackage && (
              <div className="bg-blue-50 border-2 border-blue-900/40 rounded-xl p-4 shadow-[2px_2px_0px_0px_rgba(59,130,246,0.3)] space-y-2.5 text-xs text-blue-900 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-200">
                <span className="font-black text-xs text-blue-950 dark:text-blue-100 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                  Estimated Landed Unit Cost & Multiplier
                </span>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span>FOB Factory Unit ({moq} units):</span>
                    <strong className="font-mono">${rfqPackage.capitalOutlayProjection.fobUnitCost.toFixed(2)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Sea Freight DDP (CBM):</span>
                    <strong className="font-mono">${rfqPackage.freightEstimates[0].freightCostPerUnitUsd.toFixed(2)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Customs Tariff ({rfqPackage.customsDutyRatePercent}%):</span>
                    <strong className="font-mono">${rfqPackage.customsDutyPerUnitUsd.toFixed(2)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Commercial Payment Buffer (3%):</span>
                    <strong className="font-mono">${rfqPackage.commercialBufferPerUnitUsd.toFixed(2)}</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-blue-200 dark:border-blue-800 font-bold text-sm text-blue-950 dark:text-blue-100">
                    <span>Total Landed (Sea DDP):</span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400">${rfqPackage.totalLandedCostPerUnitSea.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-blue-800 dark:text-blue-300">
                    <span>Net Margin at ${retailPrice.toFixed(2)}:</span>
                    <strong className="font-mono text-emerald-700 dark:text-emerald-400">{rfqPackage.netMarginAtLandedSea}%</strong>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Output Tabs & RFQ Inspector */}
          <div className="lg:col-span-8 space-y-4">
            
            {/* Tab Navigation */}
            <div className="flex flex-wrap items-center justify-between border-b-2 border-neutral-200 dark:border-slate-800 pb-2 gap-2 shrink-0">
              <div className="flex items-center gap-1.5 bg-neutral-200 dark:bg-slate-800 p-1 rounded-xl overflow-x-auto">
                <button
                  onClick={() => setActiveTab('rfq_en')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all whitespace-nowrap min-h-[44px] focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none ${
                    activeTab === 'rfq_en' ? 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 shadow-xs' : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
                  }`}
                >
                  English RFQ Brief
                </button>
                <button
                  onClick={() => setActiveTab('rfq_cn')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all whitespace-nowrap min-h-[44px] focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none ${
                    activeTab === 'rfq_cn' ? 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 shadow-xs' : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
                  }`}
                >
                  中文询价函 (Mandarin)
                </button>
                <button
                  onClick={() => setActiveTab('outlay')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all whitespace-nowrap min-h-[44px] focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none ${
                    activeTab === 'outlay' ? 'bg-emerald-600 text-white shadow-xs' : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
                  }`}
                >
                  Capital Outlay & MOQ Tiers
                </button>
                <button
                  onClick={() => setActiveTab('carton')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all whitespace-nowrap min-h-[44px] focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none ${
                    activeTab === 'carton' ? 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 shadow-xs' : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
                  }`}
                >
                  Carton & CBM Physics
                </button>
                <button
                  onClick={() => setActiveTab('freight')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all whitespace-nowrap min-h-[44px] focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none ${
                    activeTab === 'freight' ? 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 shadow-xs' : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
                  }`}
                >
                  Freight Mode Matrix
                </button>
              </div>

              {rfqPackage && (activeTab === 'rfq_en' || activeTab === 'rfq_cn') && (
                <button
                  onClick={() => copyToClipboard(
                    activeTab === 'rfq_cn' ? rfqPackage.bilingualRfqTemplateChinese : rfqPackage.bilingualRfqTemplateEnglish,
                    activeTab
                  )}
                  className="px-3 py-1.5 bg-neutral-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-lg text-xs font-black hover:bg-neutral-800 dark:hover:bg-slate-200 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all flex items-center gap-1.5 min-h-[44px]"
                >
                  {copiedKey === activeTab ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
                  <span>{copiedKey === activeTab ? 'Copied to Clipboard!' : 'Copy Template'}</span>
                </button>
              )}
            </div>

            {/* TAB 1: ENGLISH RFQ */}
            {activeTab === 'rfq_en' && rfqPackage && (
              <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400 flex items-center gap-2">
                    {rfqPackage.isIngestibleProduct ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    )}
                    Alibaba / Trade Assurance RFQ (English - {rfqPackage.isIngestibleProduct ? "Ingestible Spec" : "Hardware Spec"})
                  </span>
                  <span className="text-[10px] text-neutral-400 dark:text-slate-500">Tailored Category Template</span>
                </div>
                <textarea
                  rows={14}
                  readOnly
                  value={rfqPackage.bilingualRfqTemplateEnglish}
                  className="w-full text-xs font-mono bg-neutral-50 dark:bg-slate-950 p-3.5 rounded-lg border border-neutral-200 dark:border-slate-800 text-neutral-900 dark:text-slate-100 leading-relaxed resize-none focus:outline-none select-all"
                />
              </div>
            )}

            {/* TAB 2: CHINESE RFQ */}
            {activeTab === 'rfq_cn' && rfqPackage && (
              <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400 flex items-center gap-2">
                    {rfqPackage.isIngestibleProduct ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    )}
                    1688 / 微信 / 工厂直接沟通标准询价函 ({rfqPackage.isIngestibleProduct ? "食品/膳食补充剂类" : "五金/机械类"})
                  </span>
                  <span className="text-[10px] text-neutral-400 dark:text-slate-500">Direct Factory Chinese Pitch</span>
                </div>
                <textarea
                  rows={14}
                  readOnly
                  value={rfqPackage.bilingualRfqTemplateChinese}
                  className="w-full text-xs font-mono bg-neutral-50 dark:bg-slate-950 p-3.5 rounded-lg border border-neutral-200 dark:border-slate-800 text-neutral-900 dark:text-slate-100 leading-relaxed resize-none focus:outline-none select-all"
                />
              </div>
            )}

            {/* TAB 3: CARTON & CBM PHYSICS */}
            {activeTab === 'carton' && rfqPackage && (
              <div className="space-y-4">
                <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
                  <h4 className="text-sm font-black text-neutral-900 dark:text-slate-100 flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-neutral-700 dark:text-slate-300" />
                    Master Carton Volumetric Geometry & CBM
                  </h4>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 rounded-lg">
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400 uppercase font-black">Units / Master Carton</span>
                      <p className="text-base font-black font-mono text-neutral-900 dark:text-slate-100 mt-0.5">
                        {rfqPackage.packagingAndCartonPhysics.unitsPerMasterCarton} Units
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 rounded-lg">
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400 uppercase font-black">Carton CBM</span>
                      <p className="text-base font-black font-mono text-neutral-900 dark:text-slate-100 mt-0.5">
                        {rfqPackage.packagingAndCartonPhysics.cartonCbm} m³
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 rounded-lg">
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400 uppercase font-black">Carton Gross Weight</span>
                      <p className="text-base font-black font-mono text-neutral-900 dark:text-slate-100 mt-0.5">
                        {rfqPackage.packagingAndCartonPhysics.cartonGrossWeightKg} kg
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 rounded-lg">
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400 uppercase font-black">Total PO Cartons</span>
                      <p className="text-base font-black font-mono text-neutral-900 dark:text-slate-100 mt-0.5">
                        {rfqPackage.packagingAndCartonPhysics.totalCartonsForMoq} Boxes
                      </p>
                    </div>
                  </div>

                  <div className="p-4 bg-neutral-100 dark:bg-slate-950 rounded-xl space-y-2 text-xs">
                    <span className="font-bold text-neutral-900 dark:text-slate-100">Carton Physical Dimensions:</span>
                    <div className="flex flex-wrap gap-4 text-neutral-700 dark:text-slate-300 font-mono text-[11px]">
                      <span><strong>Metric:</strong> {rfqPackage.packagingAndCartonPhysics.cartonDimensionsCm.length} × {rfqPackage.packagingAndCartonPhysics.cartonDimensionsCm.width} × {rfqPackage.packagingAndCartonPhysics.cartonDimensionsCm.height} cm</span>
                      <span><strong>Imperial:</strong> {rfqPackage.packagingAndCartonPhysics.cartonDimensionsInches.length}" × {rfqPackage.packagingAndCartonPhysics.cartonDimensionsInches.width}" × {rfqPackage.packagingAndCartonPhysics.cartonDimensionsInches.height}" inches</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 rounded-xl">
                      <span className="text-neutral-500 dark:text-slate-400 uppercase font-black text-[10px]">20ft Standard Container Capacity</span>
                      <p className="text-lg font-black text-neutral-900 dark:text-slate-100 mt-0.5 font-mono">
                        {rfqPackage.packagingAndCartonPhysics.containerFit20Ft.toLocaleString()} units
                      </p>
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400">~28 CBM usable volume</span>
                    </div>

                    <div className="p-3.5 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 rounded-xl">
                      <span className="text-neutral-500 dark:text-slate-400 uppercase font-black text-[10px]">40ft High Cube Container Capacity</span>
                      <p className="text-lg font-black text-neutral-900 dark:text-slate-100 mt-0.5 font-mono">
                        {rfqPackage.packagingAndCartonPhysics.containerFit40Ft.toLocaleString()} units
                      </p>
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400">~58 CBM usable volume</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CAPITAL OUTLAY & MOQ TIERS */}
            {activeTab === 'outlay' && rfqPackage && (
              <div className="space-y-4">
                {/* Total Initial Capital Outlay Projection */}
                <div className="bg-emerald-950 text-white border-2 border-emerald-700 rounded-xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
                  <div className="flex items-center justify-between border-b border-emerald-800 pb-3">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-5 h-5 text-emerald-400" />
                      <div>
                        <h4 className="text-sm font-black uppercase tracking-wider text-emerald-100">
                          Total Initial Capital Outlay Projection
                        </h4>
                        <p className="text-[11px] text-emerald-300">
                          First Production Run Budget ({rfqPackage.capitalOutlayProjection.initialOrderQty.toLocaleString()} units via {rfqPackage.capitalOutlayProjection.selectedFreightModeName})
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-black font-mono text-emerald-400">
                        ${rfqPackage.capitalOutlayProjection.totalCapitalOutlayUsd.toLocaleString()}
                      </span>
                      <span className="block text-[10px] font-mono text-emerald-300">
                        (${rfqPackage.capitalOutlayProjection.capitalOutlayPerUnitUsd.toFixed(2)} / unit landed)
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    <div className="p-3 bg-emerald-900/60 border border-emerald-700 rounded-lg space-y-1">
                      <span className="text-[10px] uppercase font-black text-emerald-300">1. FOB Factory Cost</span>
                      <p className="text-base font-black font-mono text-white">
                        ${rfqPackage.capitalOutlayProjection.totalInventoryCost.toLocaleString()}
                      </p>
                      <span className="text-[10px] text-emerald-300 font-mono">
                        {rfqPackage.capitalOutlayProjection.initialOrderQty} units @ ${rfqPackage.capitalOutlayProjection.fobUnitCost.toFixed(2)}
                      </span>
                    </div>

                    <div className="p-3 bg-emerald-900/60 border border-emerald-700 rounded-lg space-y-1">
                      <span className="text-[10px] uppercase font-black text-emerald-300">2. Tooling / Mold Fee</span>
                      <p className="text-base font-black font-mono text-white">
                        ${rfqPackage.capitalOutlayProjection.toolingOrMoldFeeUsd.toLocaleString()}
                      </p>
                      <span className="text-[10px] text-emerald-300 font-mono">
                        {rfqPackage.capitalOutlayProjection.toolingOrMoldFeeUsd > 0 ? "NRE Tooling Fee" : "Waived / Standard"}
                      </span>
                    </div>

                    <div className="p-3 bg-emerald-900/60 border border-emerald-700 rounded-lg space-y-1">
                      <span className="text-[10px] uppercase font-black text-emerald-300">3. Freight Shipping</span>
                      <p className="text-base font-black font-mono text-white">
                        ${rfqPackage.capitalOutlayProjection.totalFreightCostUsd.toLocaleString()}
                      </p>
                      <span className="text-[10px] text-emerald-300 font-mono">
                        Ocean DDP @ $220/CBM
                      </span>
                    </div>

                    <div className="p-3 bg-emerald-900/60 border border-emerald-700 rounded-lg space-y-1">
                      <span className="text-[10px] uppercase font-black text-emerald-300">4. Customs Duty</span>
                      <p className="text-base font-black font-mono text-white">
                        ${rfqPackage.capitalOutlayProjection.totalCustomsDutyUsd.toLocaleString()}
                      </p>
                      <span className="text-[10px] text-emerald-300 font-mono">
                        HTS Tariff @ {rfqPackage.capitalOutlayProjection.customsDutyRatePercent}%
                      </span>
                    </div>

                    <div className="p-3 bg-emerald-900/60 border border-emerald-700 rounded-lg space-y-1">
                      <span className="text-[10px] uppercase font-black text-emerald-300">5. Payment Buffer</span>
                      <p className="text-base font-black font-mono text-white">
                        ${rfqPackage.capitalOutlayProjection.commercialBufferUsd.toLocaleString()}
                      </p>
                      <span className="text-[10px] text-emerald-300 font-mono">
                        3% Escrow & Wire Buffer
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tiered Volume FOB Pricing Matrix */}
                <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 flex items-center gap-2">
                    <Scale className="w-4 h-4 text-neutral-600 dark:text-slate-400" />
                    Tiered Volume FOB Pricing Matrix (MOQ Multipliers)
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {rfqPackage.tieredPricingEstimate.map((tier, idx) => (
                      <div
                        key={idx}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          moq === tier.moqTier
                            ? "bg-blue-50 border-blue-600 text-blue-950 dark:bg-blue-950/60 dark:border-blue-500 dark:text-blue-100 shadow-[2px_2px_0px_0px_rgba(37,99,235,1)]"
                            : "bg-neutral-50 border-neutral-200 text-neutral-900 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-100"
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-black uppercase">{tier.tierLabel}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black font-mono bg-neutral-200 text-neutral-800 dark:bg-slate-800 dark:text-slate-200">
                            ×{tier.multiplier.toFixed(2)}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1">
                          <p className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                            ${tier.estimatedFobPerUnit.toFixed(2)} <span className="text-xs text-neutral-500 dark:text-slate-400 font-normal">/ unit</span>
                          </p>
                          <p className="text-[11px] font-mono text-neutral-600 dark:text-slate-400">
                            Total Inventory PO: ${tier.totalInventoryCost.toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: FREIGHT MODE MATRIX */}
            {activeTab === 'freight' && rfqPackage && (
              <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
                <h4 className="text-sm font-black text-neutral-900 dark:text-slate-100 flex items-center gap-2">
                  <Ship className="w-4 h-4 text-neutral-700 dark:text-slate-300" />
                  International Freight Mode Matrix (Air Express $7.50/kg | Air Freight $5.20/kg | Ocean DDP $220/CBM)
                </h4>

                <div className="space-y-3">
                  {rfqPackage.freightEstimates.map((mode, idx) => (
                    <div key={idx} className="p-4 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h5 className="text-xs font-black text-neutral-900 dark:text-slate-100">{mode.modeName}</h5>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-neutral-200 dark:bg-slate-800 text-neutral-800 dark:text-slate-200 font-bold">
                            {mode.transitDays}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-600 dark:text-slate-400">{mode.recommendedFor}</p>
                      </div>

                      <div className="text-right sm:text-right shrink-0">
                        <span className="text-sm font-black font-mono text-neutral-900 dark:text-slate-100">
                          ${mode.freightCostPerUnitUsd.toFixed(2)} <span className="text-xs text-neutral-500 dark:text-slate-400 font-normal">/ unit</span>
                        </span>
                        <span className="block text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                          Total PO Freight: ${mode.totalFreightCostUsd.toLocaleString()} (@ {mode.rateDisplay})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t-2 border-neutral-900 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
          <span className="text-xs text-neutral-500 dark:text-slate-400">
            FOB Ningbo / Shenzhen Freight & Volumetric Model (Sea DDP $180–$260/CBM | Air DDP $6–$9/kg)
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-xl transition-colors min-h-[44px]"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
