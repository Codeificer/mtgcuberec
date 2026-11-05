#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PrismaClient } from '@prisma/client';
import { MARKETPLACE_SAMPLE_SELLERS } from '@repo/marketplace-sample-data';

const currentFile = fileURLToPath(import.meta.url);
const appRoot = path.join(path.dirname(currentFile), '..');
const envFile = path.join(appRoot, '.env');

if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const candidate = line.trim();
    if (!candidate || candidate.startsWith('#')) continue;
    const separator = candidate.indexOf('=');
    if (separator < 1) continue;
    const key = candidate.slice(0, separator).trim();
    const value = candidate
      .slice(separator + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = value;
  }
}

const db = new PrismaClient();

export async function seedTcgRecMarketplaceUsers() {
  const users = [];

  for (const [fixtureIndex, fixture] of MARKETPLACE_SAMPLE_SELLERS.entries()) {
    if (fixture.key === 'joseph') {
      const user = await db.user.upsert({
        where: { email: fixture.email },
        create: {
          email: fixture.email,
          emailVerified: new Date(),
          name: fixture.name,
          slug: fixture.accountSlug,
          bio: fixture.bio,
          role: 'ADMIN',
        },
        update: {},
      });
      await db.tcgMarketplaceAccount.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          sellerSlug: fixture.sellerSlug,
          savedAddresses: fixture.addresses.map((address, index) => ({
            ...address,
            id: `00000000-0000-4000-8000-${String(fixtureIndex * 20 + index + 1).padStart(
              12,
              '0'
            )}`,
            label: index === 0 ? 'Primary' : 'Prior address',
            firstName: fixture.name.split(' ')[0] ?? 'Sample',
            lastName: fixture.name.split(' ').slice(1).join(' ') || 'Seller',
            address2: '',
            countryCode: 'US',
            isDefault: index === 0,
          })),
        },
        update: {
          sellerSlug: fixture.sellerSlug,
          savedAddresses: fixture.addresses.map((address, index) => ({
            ...address,
            id: `00000000-0000-4000-8000-${String(fixtureIndex * 20 + index + 1).padStart(
              12,
              '0'
            )}`,
            label: index === 0 ? 'Primary' : 'Prior address',
            firstName: fixture.name.split(' ')[0] ?? 'Sample',
            lastName: fixture.name.split(' ').slice(1).join(' ') || 'Seller',
            address2: '',
            countryCode: 'US',
            isDefault: index === 0,
          })),
        },
      });
      users.push(user);
      console.log(`✓ Marketplace owner ready: ${user.email}`);
      continue;
    }

    const user = await db.user.upsert({
      where: { email: fixture.email },
      create: {
        id: fixture.id,
        email: fixture.email,
        emailVerified: new Date(),
        name: fixture.name,
        slug: fixture.accountSlug,
        bio: fixture.bio,
        role: 'USER',
      },
      update: {
        name: fixture.name,
        slug: fixture.accountSlug,
        bio: fixture.bio,
        role: 'USER',
      },
    });
    await db.tcgMarketplaceAccount.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        sellerSlug: fixture.sellerSlug,
        savedAddresses: fixture.addresses.map((address, index) => ({
          ...address,
          id: `00000000-0000-4000-8000-${String(fixtureIndex * 20 + index + 1).padStart(12, '0')}`,
          label: index === 0 ? 'Primary' : 'Prior address',
          firstName: fixture.name.split(' ')[0] ?? 'Sample',
          lastName: fixture.name.split(' ').slice(1).join(' ') || 'Seller',
          address2: '',
          countryCode: 'US',
          isDefault: index === 0,
        })),
      },
      update: {
        sellerSlug: fixture.sellerSlug,
        savedAddresses: fixture.addresses.map((address, index) => ({
          ...address,
          id: `00000000-0000-4000-8000-${String(fixtureIndex * 20 + index + 1).padStart(12, '0')}`,
          label: index === 0 ? 'Primary' : 'Prior address',
          firstName: fixture.name.split(' ')[0] ?? 'Sample',
          lastName: fixture.name.split(' ').slice(1).join(' ') || 'Seller',
          address2: '',
          countryCode: 'US',
          isDefault: index === 0,
        })),
      },
    });
    users.push(user);
    console.log(`✓ Sample marketplace user ready: ${user.email}`);
  }

  return users;
}

export async function disconnectTcgRecMarketplaceUsers() {
  await db.$disconnect();
}

if (process.argv[1] === currentFile) {
  seedTcgRecMarketplaceUsers()
    .then((users) => console.log(`Seeded ${users.length} TCGRec marketplace users.`))
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(disconnectTcgRecMarketplaceUsers);
}
