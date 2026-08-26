import fs from 'fs';
import path from 'path';

console.log('🚀 Starting CI Staging Deploy Health Check...');

const serverCjsPath = path.join(process.cwd(), 'dist', 'server.cjs');
const indexHtmlPath = path.join(process.cwd(), 'dist', 'index.html');
const envExamplePath = path.join(process.cwd(), '.env.example');
const metadataPath = path.join(process.cwd(), 'metadata.json');

let errors = 0;

if (!fs.existsSync(serverCjsPath)) {
  console.error('❌ Staging Check Failed: dist/server.cjs missing');
  errors++;
}

if (!fs.existsSync(indexHtmlPath)) {
  console.error('❌ Staging Check Failed: dist/index.html missing');
  errors++;
}

if (!fs.existsSync(envExamplePath)) {
  console.error('❌ Staging Check Failed: .env.example missing');
  errors++;
}

if (!fs.existsSync(metadataPath)) {
  console.error('❌ Staging Check Failed: metadata.json missing');
  errors++;
}

if (errors > 0) {
  console.error(`❌ Staging deploy checks failed with ${errors} critical errors.`);
  process.exit(1);
}

console.log('✅ CI Staging Deploy Health Check passed cleanly!');
process.exit(0);
