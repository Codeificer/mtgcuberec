#!/usr/bin/env node
/**
 * scripts/seed-users.mjs
 *
 * Seeds 20 realistic, distinct users for the MTGCubeRec platform with:
 *  - MTG & cube themed names, slugs, bios, and avatars
 *  - Consistent roles and timestamps
 *
 * Usage:
 *   node scripts/seed-users.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

// Bootstrap .env
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

const db = new PrismaClient();

export const SEED_USERS = [
  {
    email: 'joseph.andrew.hughes@gmail.com',
    name: 'Joseph Hughes',
    slug: 'jahughes',
    bio: 'Site Administrator and Head Cube Architect.',
    role: 'ADMIN',
  },
  {
    email: 'jace.beleren@cuberec.local',
    name: 'Jace Beleren',
    slug: 'jace-beleren',
    bio: 'Control architect, mind sculptor, and curator of high-powered Vintage & Legacy cubes.',
    image: 'https://cards.scryfall.io/art_crop/front/0/1/01496a79-1145-4203-b88d-294b0f023719.jpg',
    role: 'USER',
  },
  {
    email: 'chandra.nalaar@cuberec.local',
    name: 'Chandra Nalaar',
    slug: 'chandra-nalaar',
    bio: 'Aggro & burn enthusiast. If it doesn’t deal 20 before turn 4, is it really MTG?',
    image: 'https://cards.scryfall.io/art_crop/front/b/0/b0d6ae0e-7f88-44ae-8e0a-04dd95b6646d.jpg',
    role: 'USER',
  },
  {
    email: 'liliana.vess@cuberec.local',
    name: 'Liliana Vess',
    slug: 'liliana-vess',
    bio: 'Aristocrats, graveyard recursion, and hand discard specialist. Death is only the beginning.',
    image: 'https://cards.scryfall.io/art_crop/front/d/e/de82a472-9ed8-4203-9130-9b0ecf4ee816.jpg',
    role: 'USER',
  },
  {
    email: 'nissa.revane@cuberec.local',
    name: 'Nissa Revane',
    slug: 'nissa-revane',
    bio: 'Lands matters and ramp lover. The soil speaks, and it says fetch another forest.',
    image: 'https://cards.scryfall.io/art_crop/front/f/8/f897b534-7c43-4826-8803-6f64c01b1364.jpg',
    role: 'USER',
  },
  {
    email: 'gideon.jura@cuberec.local',
    name: 'Gideon Jura',
    slug: 'gideon-jura',
    bio: 'Combat step master. White weenie, tokens, equipment, and glorious anthems.',
    image: 'https://cards.scryfall.io/art_crop/front/c/3/c34610f6-9f89-4c83-8869-b59af4a34f67.jpg',
    role: 'USER',
  },
  {
    email: 'teferi.akosa@cuberec.local',
    name: 'Teferi Akosa',
    slug: 'teferi-akosa',
    bio: 'Temporal control and permission. "Let\'s slow this down a bit."',
    image: 'https://cards.scryfall.io/art_crop/front/5/d/5d10b752-d9cb-419d-a5c4-d4ee1acb655e.jpg',
    role: 'USER',
  },
  {
    email: 'urza.planeswalker@cuberec.local',
    name: 'Urza of Dominaria',
    slug: 'urza-dominaria',
    bio: 'Master artifice and high-velocity artifacts. If it taps for mana, I want it.',
    image: 'https://cards.scryfall.io/art_crop/front/9/e/9e7fb3c0-5159-4d1f-8490-ce4c9a60f567.jpg',
    role: 'USER',
  },
  {
    email: 'karn.silver@cuberec.local',
    name: 'Karn Silvergolem',
    slug: 'karn-silver',
    bio: 'Colorless, big mana, and stax engines. Symmetry is meant to be broken.',
    image: 'https://cards.scryfall.io/art_crop/front/4/b/4b0c6662-4dde-40a2-97e0-0318478c0367.jpg',
    role: 'USER',
  },
  {
    email: 'elspeth.tirel@cuberec.local',
    name: 'Elspeth Tirel',
    slug: 'elspeth-tirel',
    bio: 'Knight tokens, sweepers, and midrange board resilience.',
    image: 'https://cards.scryfall.io/art_crop/front/9/b/9b0542d8-0f37-4716-a7b7-4f1b414c8180.jpg',
    role: 'USER',
  },
  {
    email: 'ajani.goldmane@cuberec.local',
    name: 'Ajani Goldmane',
    slug: 'ajani-goldmane',
    bio: '+1/+1 counters, lifegain synergies, and go-wide pride strategies.',
    image: 'https://cards.scryfall.io/art_crop/front/b/3/b37aa470-968a-48da-8a5d-5b257d002f49.jpg',
    role: 'USER',
  },
  {
    email: 'sorin.markov@cuberec.local',
    name: 'Sorin Markov',
    slug: 'sorin-markov',
    bio: 'Vampire typal, lifedrain, and Orzhov midrange curator.',
    image: 'https://cards.scryfall.io/art_crop/front/e/2/e25b3a89-3a99-4e02-bf0c-a3cf450da1a1.jpg',
    role: 'USER',
  },
  {
    email: 'tamiyo.collector@cuberec.local',
    name: 'Tamiyo the Chronicler',
    slug: 'tamiyo-chronicler',
    bio: 'Investigating spells, card draw loops, and tempo-based control.',
    image: 'https://cards.scryfall.io/art_crop/front/d/e/de36e3e3-7182-4f4b-bd75-73280ab7386a.jpg',
    role: 'USER',
  },
  {
    email: 'vraska.queen@cuberec.local',
    name: 'Vraska, Gorgon Queen',
    slug: 'vraska-gorgon',
    bio: 'Deathtouch, Golgari removal suites, and treasure hoard payoffs.',
    image: 'https://cards.scryfall.io/art_crop/front/a/3/a36d3ea7-0f18-486e-b47b-755673db065e.jpg',
    role: 'USER',
  },
  {
    email: 'kaito.shizuki@cuberec.local',
    name: 'Kaito Shizuki',
    slug: 'kaito-shizuki',
    bio: 'Ninjutsu, unblockable attackers, and Dimir tempo craft.',
    image: 'https://cards.scryfall.io/art_crop/front/2/d/2d35a710-3008-4e27-8afd-6e83329f9917.jpg',
    role: 'USER',
  },
  {
    email: 'saheeli.rai@cuberec.local',
    name: 'Saheeli Rai',
    slug: 'saheeli-rai',
    bio: 'Servo craft, artifact combo, and copy engines across Izzet colors.',
    image: 'https://cards.scryfall.io/art_crop/front/9/4/94b38464-39bc-4bb6-b71a-5738ce7b5404.jpg',
    role: 'USER',
  },
  {
    email: 'oko.trickster@cuberec.local',
    name: 'Oko Crown-Thief',
    slug: 'oko-crown-thief',
    bio: 'Food tokens, 3/3 Elks, and turning your best bombs into farm animals.',
    image: 'https://cards.scryfall.io/art_crop/front/3/4/3462a3d0-5552-49fa-9eb7-100960c55891.jpg',
    role: 'USER',
  },
  {
    email: 'vivien.reid@cuberec.local',
    name: 'Vivien Reid',
    slug: 'vivien-reid',
    bio: 'Creature-heavy green stompy, beast tutors, and natural harmony.',
    image: 'https://cards.scryfall.io/art_crop/front/6/8/681fbd9d-b799-40cc-8661-36868daf7086.jpg',
    role: 'USER',
  },
  {
    email: 'nahiri.forgemaster@cuberec.local',
    name: 'Nahiri Forgemaster',
    slug: 'nahiri-forgemaster',
    bio: 'Equipment, Kor warrior tribal, and weaponizing the graveyard.',
    image: 'https://cards.scryfall.io/art_crop/front/5/b/5bc5f891-5710-45e8-a15e-b20f48950c82.jpg',
    role: 'USER',
  },
  {
    email: 'ral.zarek@cuberec.local',
    name: 'Ral Zarek',
    slug: 'ral-zarek',
    bio: 'Izzet storm, extra turns, and chaotic lightning spells.',
    image: 'https://cards.scryfall.io/art_crop/front/5/6/5639a7a6-8155-44b6-b22f-4596581002c3.jpg',
    role: 'USER',
  },
  {
    email: 'garruk.wildspeaker@cuberec.local',
    name: 'Garruk Wildspeaker',
    slug: 'garruk-wildspeaker',
    bio: 'Big mana beasts, overrun finishers, and untapping lands.',
    image: 'https://cards.scryfall.io/art_crop/front/6/b/6b40fe79-58c7-4382-9024-0b1903080e72.jpg',
    role: 'USER',
  },
];

export async function seedUsers() {
  console.log('=== Seeding 20 MTGCubeRec Users ===\n');

  const created = [];
  for (const u of SEED_USERS) {
    const user = await db.user.upsert({
      where: { email: u.email },
      create: {
        email: u.email,
        name: u.name,
        slug: u.slug,
        bio: u.bio,
        image: u.image,
        role: u.role,
        emailVerified: new Date(),
      },
      update: {
        name: u.name,
        slug: u.slug,
        bio: u.bio,
        image: u.image,
        role: u.role,
      },
    });
    created.push(user);
    console.log(`✓ User ready: ${user.name} (${user.email})`);
  }

  console.log(`\n=== All ${created.length} Users Seeded Successfully! ===\n`);
  return created;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seedUsers()
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(() => db.$disconnect());
}
