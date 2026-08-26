import fs from 'fs';
import path from 'path';

console.log('🔍 Starting CI SQL Migration Schema Validation...');

const schemaPath = path.join(process.cwd(), 'supabase', 'schema.sql');

if (!fs.existsSync(schemaPath)) {
  console.error(`❌ Schema file missing at ${schemaPath}`);
  process.exit(1);
}

const sqlContent = fs.readFileSync(schemaPath, 'utf8').toLowerCase();

const REQUIRED_TABLES = [
  'search_volume_observations',
  'calibration_outcomes',
  'category_marketplace_calibrations',
  'monitors',
  'monitor_alerts',
  'webhook_endpoints',
  'webhook_deliveries',
  'retry_queue'
];

let missingTables = 0;
for (const table of REQUIRED_TABLES) {
  const tablePattern = new RegExp(`create\\s+table\\s+(if\\s+not\\s+exists\\s+)?(public\\.)?${table}\\b`, 'i');
  if (!tablePattern.test(sqlContent)) {
    console.error(`❌ Migration check failed: Table '${table}' missing in schema.sql`);
    missingTables++;
  }
}

if (missingTables > 0) {
  console.error(`❌ Migration validation failed with ${missingTables} missing table definitions.`);
  process.exit(1);
}

console.log(`✅ CI Migration Validation passed: All ${REQUIRED_TABLES.length} durable tables properly defined in schema.sql.`);
process.exit(0);

