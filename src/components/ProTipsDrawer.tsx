import React, { useEffect } from "react";
import { 
  Lightbulb, 
  X, 
  AlertTriangle, 
  TrendingUp, 
  ShieldCheck, 
  DollarSign, 
  CheckCircle2, 
  Package, 
  Zap,
  HelpCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface ProTipsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProTipsDrawer: React.FC<ProTipsDrawerProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-neutral-950/60 backdrop-blur-xs z-50"
          />

          {/* Slide-out Panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="protips-drawer-title"
            className="fixed top-0 right-0 bottom-0 w-full max-w-xl bg-white border-l-2 border-neutral-900 z-50 flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="p-6 border-b-2 border-neutral-900 bg-amber-50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center font-black border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <Lightbulb className="w-5 h-5 fill-neutral-950" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-neutral-900 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                      Expert Playbook
                    </span>
                    <span className="text-xs font-bold text-neutral-600">FBA Margin Mastery</span>
                  </div>
                  <h2 id="protips-drawer-title" className="text-lg font-black tracking-tight text-neutral-900">
                    Amazon FBA Pro-Tips & Death Traps
                  </h2>
                </div>
              </div>

              <button
                id="close-protips-btn"
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-white hover:bg-neutral-100 text-neutral-900 flex items-center justify-center border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
                aria-label="Close Pro-Tips drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 [scrollbar-width:thin]">
              
              {/* Intro Banner */}
              <div className="bg-neutral-900 text-white rounded-2xl p-5 border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.3)] space-y-2">
                <div className="flex items-center gap-2 text-amber-400 font-black text-xs uppercase tracking-wider">
                  <Zap className="w-4 h-4" />
                  <span>The 7-Figure Seller Framework</span>
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed">
                  Evaluating Amazon niches requires more than raw search volume. Use this blueprint to protect your capital, optimize landed unit economics, and avoid common product selection traps.
                </p>
              </div>

              {/* Section 1: The Golden Unit Economics Rule */}
              <div className="bg-white rounded-2xl p-5 border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black border-2 border-neutral-900">
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <h3 className="font-black text-sm text-neutral-900 uppercase tracking-tight">
                    1. The Golden 3x & 40% Margin Rule
                  </h3>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Never launch a product where your target selling price is less than 3x your total landed cost (FOB factory cost + freight forwarding + Amazon FBA referral & fulfillment fees).
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200">
                    <span className="text-[10px] font-bold uppercase text-neutral-500">Ideal Selling Price</span>
                    <p className="text-sm font-black text-neutral-900">$29.99 – $49.99</p>
                  </div>
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200">
                    <span className="text-[10px] font-bold uppercase text-neutral-500">Max Landed COGS</span>
                    <p className="text-sm font-black text-emerald-700">&le; 22% of Price</p>
                  </div>
                </div>
              </div>

              {/* Section 2: Avoiding Product Death Traps */}
              <div className="bg-red-50/60 rounded-2xl p-5 border-2 border-red-600 shadow-[3px_3px_0px_0px_rgba(220,38,38,1)] space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-red-100 text-red-700 flex items-center justify-center font-black border-2 border-neutral-900">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <h3 className="font-black text-sm text-red-950 uppercase tracking-tight">
                    2. Avoiding Product "Death Traps"
                  </h3>
                </div>
                <ul className="space-y-2.5 text-xs text-neutral-700">
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 mt-1.5 shrink-0" />
                    <span><strong>The Giga-Brand Monopoly:</strong> Avoid niches where the top 3 sellers have 2,000+ reviews and Amazon itself (Vendor Central) is an active seller in the Buy Box.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 mt-1.5 shrink-0" />
                    <span><strong>Fragile Glassware & Ceramics:</strong> High return rates due to carrier breakage will destroy your account health and profitability.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 mt-1.5 shrink-0" />
                    <span><strong>Bulky / Oversized Items:</strong> Exceeding standard tier dimensions triggers massive FBA storage surcharges during Q4. Stick to standard-size items under 2.5 lbs.</span>
                  </li>
                </ul>
              </div>

              {/* Section 3: Review Moats & Ranking Velocity */}
              <div className="bg-blue-50/60 rounded-2xl p-5 border-2 border-blue-600 shadow-[3px_3px_0px_0px_rgba(37,99,235,1)] space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-black border-2 border-neutral-900">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <h3 className="font-black text-sm text-blue-950 uppercase tracking-tight">
                    3. The 145-Review Barrier Moat
                  </h3>
                </div>
                <p className="text-xs text-neutral-700 leading-relaxed">
                  In low-competition niches, top 10 competitors average under 150 reviews. This allows you to utilize Amazon Vine and targeted Exact Match PPC campaigns to break into top organic rankings within 30 days without burning $10k+ in ad spend.
                </p>
                <div className="bg-white p-3 rounded-xl border border-blue-200 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
                  <span className="text-xs font-bold text-neutral-900">
                    Pro Tip: Target niches where at least 2 listings in the top 10 have 3-star ratings due to fixable product flaws (e.g., flimsy clips, weak zippers).
                  </span>
                </div>
              </div>

              {/* Section 4: Sourcing & Quality Control */}
              <div className="bg-white rounded-2xl p-5 border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-black border-2 border-neutral-900">
                    <Package className="w-4 h-4" />
                  </div>
                  <h3 className="font-black text-sm text-neutral-900 uppercase tracking-tight">
                    4. Alibaba Supplier Verification
                  </h3>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Always request DDP (Delivered Duty Paid) air quotes alongside FOB factory quotes. Order 2 production samples and send one to a third-party testing lab (e.g., SGS or QIMA) before wiring your 30% deposit.
                </p>
              </div>

            </div>

            {/* Footer CTA */}
            <div className="p-4 border-t-2 border-neutral-900 bg-neutral-50 flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-600">
                Ready to apply these metrics?
              </span>
              <button
                onClick={onClose}
                className="px-5 py-2.5 rounded-2xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-black uppercase tracking-tight border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
              >
                Got It, Let's Scan
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
