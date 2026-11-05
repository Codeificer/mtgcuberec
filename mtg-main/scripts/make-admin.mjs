#!/usr/bin/env node
/**
 * scripts/make-admin.mjs
 *
 * Promotes a user to ADMIN by email address or user ID.
 * Usage:  node scripts/make-admin.mjs user@example.com
 *         node scripts/make-admin.mjs cmq5kjkx000001164p8af65iu
 */

import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const arg = process.argv[2];

if (!arg) {
  console.error('Usage: node scripts/make-admin.mjs <email-or-id>');
  process.exit(1);
}

// Treat as ID if it looks like a cuid (no @ sign), otherwise treat as email
const where = arg.includes('@') ? { email: arg } : { id: arg };

const user = await db.user.findUnique({ where, select: { id: true, name: true, email: true, role: true } });

if (!user) {
  console.error(`No user found for: ${arg}`);
  process.exit(1);
}

if (user.role === 'ADMIN') {
  console.log(`${user.name ?? user.email ?? arg} is already an ADMIN.`);
  process.exit(0);
}

await db.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
console.log(`✓ ${user.name ?? user.email ?? arg} (${user.id}) promoted to ADMIN.`);
await db.$disconnect();
