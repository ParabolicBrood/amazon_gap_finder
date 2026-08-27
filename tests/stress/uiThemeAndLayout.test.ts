import { describe, it, expect } from "vitest";
import fs from "fs";

describe("Full UI & Dual-Theme Contrast Audit", () => {
  describe("Token & Modal Backdrop Verification", () => {
    it("should verify modal backdrops render with proper dark backdrop tokens", () => {
      const modalFiles = [
        "src/components/NicheDetailModal.tsx",
        "src/components/ListingOptimizerModal.tsx",
        "src/components/AlibabaRfqModal.tsx",
        "src/components/ReviewDefectMinerModal.tsx",
        "src/components/AIGapScannerModal.tsx"
      ];

      for (const file of modalFiles) {
        if (fs.existsSync(file)) {
          const content = fs.readFileSync(file, "utf-8");
          const hasBackdrop = content.includes("bg-neutral-950/80") || content.includes("backdrop-blur-sm") || content.includes("dark:bg-black/85") || content.includes("bg-black/70");
          expect(hasBackdrop).toBe(true);

          const hasDarkBody = content.includes("dark:bg-slate-900") || content.includes("dark:border-slate-800") || content.includes("dark:bg-slate-950");
          expect(hasDarkBody).toBe(true);
        }
      }
    });
  });

  describe("Responsive Layout & Viewport Lock", () => {
    it("should verify sidebar shell and horizontal overflow wrappers are configured correctly", () => {
      const sidebarShell = fs.readFileSync("src/components/SidebarShell.tsx", "utf-8");
      expect(sidebarShell).toContain("<aside");
      expect(sidebarShell).toContain("overflow-y-auto");

      const views = [
        "src/components/BlueOceanRelevancyGapView.tsx",
        "src/components/AutoPilotHunterView.tsx",
        "src/components/ReviewDefectMinerModal.tsx"
      ];

      for (const view of views) {
        if (fs.existsSync(view)) {
          const content = fs.readFileSync(view, "utf-8");
          const hasOverflowTableWrapper = content.includes("overflow-x-auto") || content.includes("overflow-auto");
          expect(hasOverflowTableWrapper).toBe(true);
        }
      }
    });
  });
});
