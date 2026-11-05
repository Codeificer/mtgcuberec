#!/usr/bin/env node
/**
 * scripts/seed-all.mjs
 *
 * Master seeding script that runs all seeders in correct dependency order:
 *  1. seed-users.mjs        — Seeds users & assigns admin account
 *  2. seed-tcgrec-marketplace-users.mjs — Seeds TCGRec marketplace test identities
 *  3. seed-packages.mjs     — Seeds built-in card packages (listType = 'package')
 *  4. seed-interactions.mjs — Seeds 100 MTG combos & interactions (listType = 'interaction')
 *  5. seed-cubes.mjs        — Seeds 34 full Cubes, Templates, and social engagement
 *
 * Usage:
 *   node scripts/seed-all.mjs
 *   npm run db:seed
 *   npm run db:seed:all
 */

import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SEED_SCRIPTS = [
  { name: 'Users', file: 'seed-users.mjs' },
  { name: 'TCGRec Marketplace Users', file: 'seed-tcgrec-marketplace-users.mjs' },
  { name: 'Packages', file: 'seed-packages.mjs' },
  { name: 'Interactions', file: 'seed-interactions.mjs' },
  { name: 'Cubes & Social Data', file: 'seed-cubes.mjs' },
];

function runScript(script) {
  return new Promise((resolve, reject) => {
    const fullPath = path.join(__dirname, script.file);
    console.log(`\n▶ Starting: ${script.name} (${script.file})`);

    const child = spawn(process.execPath, [fullPath], {
      stdio: 'inherit',
      env: process.env,
    });

    child.on('close', (code) => {
      if (code === 0) {
        console.log(`✔ Completed: ${script.name}`);
        resolve();
      } else {
        reject(new Error(`Script ${script.file} failed with exit code ${code}`));
      }
    });

    child.on('error', (err) => {
      reject(err);
    });
  });
}

async function main() {
  console.log('==============================================');
  console.log('   MTGCubeRec — Full Database Seeding Pipeline');
  console.log('==============================================');

  const startTime = Date.now();

  for (const script of SEED_SCRIPTS) {
    await runScript(script);
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log('\n==============================================');
  console.log(`🎉 All seeders completed successfully in ${duration}s!`);
  console.log('==============================================\n');
}

main().catch((err) => {
  console.error('\n❌ Seeding pipeline failed:', err);
  process.exit(1);
});
