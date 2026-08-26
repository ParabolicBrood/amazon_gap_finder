import fs from 'fs';
import path from 'path';

console.log('📦 Starting CI Bundle Size Budget Check...');

const distDir = path.join(process.cwd(), 'dist');

if (!fs.existsSync(distDir)) {
  console.error('❌ dist directory does not exist. Run npm run build first.');
  process.exit(1);
}

// Maximum bundle budget limits
const MAX_SERVER_BUNDLE_MB = 15;
const MAX_CLIENT_ASSET_MB = 10;

let totalBytes = 0;

function calcSize(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      calcSize(fullPath);
    } else {
      totalBytes += stat.size;
    }
  }
}

calcSize(distDir);
const totalMb = totalBytes / (1024 * 1024);

console.log(`📊 Total Build Output Size: ${totalMb.toFixed(2)} MB`);

if (totalMb > (MAX_SERVER_BUNDLE_MB + MAX_CLIENT_ASSET_MB)) {
  console.error(`❌ Bundle size exceeded total budget of ${MAX_SERVER_BUNDLE_MB + MAX_CLIENT_ASSET_MB} MB!`);
  process.exit(1);
}

console.log('✅ CI Bundle Size Budget passed cleanly.');
process.exit(0);
