import fs from 'fs';
import path from 'path';

console.log('🔍 Starting CI Secret Scan...');

const SECRET_PATTERNS = [
  new RegExp(['AIza', 'Sy[A-Za-z0-9_-]{35}'].join('')), // Google API Key pattern
  new RegExp(['sk-', '[A-Za-z0-9]{48}'].join('')), // OpenAI API Key pattern
  new RegExp(['ghp_', '[A-Za-z0-9]{36}'].join('')), // GitHub Personal Access Token pattern
  new RegExp(['xoxb-', '[0-9]{11}-[0-9]{11}-[A-Za-z0-9]{24}'].join('')), // Slack Bot Token pattern
  new RegExp(['-----BEGIN ', 'PRIVATE KEY-----'].join(''))
];

const EXCLUDED_DIRS = ['node_modules', 'dist', '.git', 'coverage', 'scripts'];
let foundSecrets = 0;

function scanDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (!EXCLUDED_DIRS.includes(file)) scanDir(fullPath);
    } else if (file.endsWith('.ts') || file.endsWith('.tsx') || file.endsWith('.js') || file.endsWith('.json') || file.endsWith('.env')) {
      if (file === '.env.example' || file === 'package-lock.json') continue;
      const content = fs.readFileSync(fullPath, 'utf8');
      for (const pattern of SECRET_PATTERNS) {
        if (pattern.test(content)) {
          console.error(`❌ SECRET DETECTED in file: ${fullPath}`);
          foundSecrets++;
        }
      }
    }
  }
}

scanDir(process.cwd());

if (foundSecrets > 0) {
  console.error(`❌ Secret scan failed: ${foundSecrets} hardcoded secrets found!`);
  process.exit(1);
} else {
  console.log('✅ CI Secret Scan passed cleanly: No exposed secrets detected.');
  process.exit(0);
}
