import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";

describe("Secret Key Boundary & Frontend Bundle Audit", () => {
  it("certifies zero backend secrets leak into frontend production JavaScript bundles", async () => {
    // Build production distribution if dist/assets doesn't exist
    const distAssetsDir = path.resolve(__dirname, "../../dist/assets");
    if (!fs.existsSync(distAssetsDir)) {
      execSync("npm run build", { stdio: "inherit" });
    }

    const files = fs.readdirSync(distAssetsDir);
    const jsFiles = files.filter(f => f.endsWith(".js"));
    expect(jsFiles.length).toBeGreaterThan(0);

    const forbiddenBackendSecrets = [
      "SUPABASE_SERVICE_ROLE_KEY",
      "OPENAI_API_KEY",
      "SCRAPING_PROXY_PASS",
      "RESIDENTIAL_PROXY_PASS",
      "DATABASE_URL",
      "GEMINI_API_KEY",
      "SERP_API_KEY",
      "VITE_SERP_API_KEY",
      "VITE_SUPABASE_SERVICE_ROLE_KEY",
      "VITE_OPENAI_API_KEY",
      "VITE_SCRAPING_PROXY_PASS",
      "VITE_DATABASE_URL",
    ];

    const leakedSecretsFound: Array<{ file: string; secret: string }> = [];

    for (const jsFile of jsFiles) {
      const fullPath = path.join(distAssetsDir, jsFile);
      const content = fs.readFileSync(fullPath, "utf-8");

      for (const secret of forbiddenBackendSecrets) {
        if (content.includes(secret)) {
          leakedSecretsFound.push({ file: jsFile, secret });
        }
      }
    }

    expect(leakedSecretsFound).toEqual([]);
  }, 60000);

  it("verifies gitignore rules prevent committing sensitive .env and certificate files", () => {
    const gitignorePath = path.resolve(__dirname, "../../.gitignore");
    const content = fs.readFileSync(gitignorePath, "utf-8");

    expect(content).toContain(".env");
    expect(content).toContain(".env.local");
    expect(content).toContain(".env.*");
    expect(content).toContain("!.env.example");
    expect(content).toContain("*.pem");
    expect(content).toContain("*.key");
    expect(content).toContain("*.crt");
  });
});
