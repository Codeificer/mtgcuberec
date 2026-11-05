# MTG Cube Recommendation Platform

A comprehensive platform for designing, drafting, and discovering Magic: The Gathering cubes with AI-powered recommendations and community features.

The public Magic product landing page is available at
`/magic-the-gathering`. The shorter `/magic` URL is a rewrite to that same page,
and `/games/magic-the-gathering` permanently redirects to the canonical route.

## Features

### For Cube Designers

- **AI-Powered Recommendations**: Get intelligent card suggestions based on your cube's composition
- **Cube Management**: Full CRUD operations for cubes, cards, and categories
- **Maybeboard**: Track cards you're considering for your cube
- **Quick Categorization**: Rapidly organize cards into custom categories
- **Analytics**: Track cube statistics, card performance, and draft patterns
- **Import/Export**: Support for popular cube formats

### For Draft Players

- **Online Drafting**: Real-time multiplayer draft sessions
- **Draft History**: Track all your drafts and performance
- **Saved Decks**: Save and manage your favorite draft decks
- **Player Statistics**: Detailed stats on your drafting patterns and success
- **Performance Tracking**: See which archetypes and strategies work best for you

### For Cube Explorers

- **Cube Discovery**: Browse featured and popular cubes
- **Primers & Guides**: Read detailed cube design philosophy and strategies
- **Inspiration Boards**: Save cards and ideas for your own cube
- **Community Content**: Playtest reports, blog posts, and discussions
- **Follow Designers**: Keep up with your favorite cube creators

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis (Upstash)
- **API**: tRPC for end-to-end type safety
- **Authentication**: NextAuth.js with passwordless OTP (email/SMS)
- **Styling**: Tailwind CSS + shadcn/ui
- **Card Data**: Scryfall API
- **Testing**: Jest + React Testing Library + Playwright

## Prerequisites

- Node.js 20+ and npm 10+
- Docker and Docker Compose (for local PostgreSQL, Redis, and Plunk)

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd mtgcuberec
```

### 2. Start backing services

The `docker-compose.yml` spins up PostgreSQL, Redis, and the Plunk email service. No manual database install required.

```bash
docker compose up -d
```

Services started:

| Service          | Container             | Default URL           |
| ---------------- | --------------------- | --------------------- |
| PostgreSQL (app) | `mtgcuberec-postgres` | `localhost:5432`      |
| Redis            | `mtgcuberec-redis`    | `localhost:6379`      |
| Plunk dashboard  | `mtgcuberec-plunk`    | http://localhost:8080 |
| Plunk API        | `mtgcuberec-plunk`    | http://localhost:8081 |

After first boot, visit http://localhost:8080 to create your Plunk admin account, then copy the API key from **Settings → API Keys**.

### 3. Install dependencies

```bash
npm install
```

### 4. Set up environment variables

```bash
cp .env.example .env
```

Then edit `.env`. The minimum values needed for local development are:

```env
# Database — matches docker-compose defaults
DATABASE_URL="postgresql://mtgcuberec:mtgcuberec_dev_password@localhost:5432/mtgcuberec"

# Redis — matches docker-compose defaults
REDIS_URL="redis://localhost:6379"

# NextAuth
NEXTAUTH_URL="http://localhost:3001"
NEXTAUTH_SECRET=""   # generate with: openssl rand -base64 32

# Plunk (transactional email) — copy API key from http://localhost:8080
PLUNK_API_URL="http://localhost:8081"
PLUNK_SECRET_API_KEY=""
NEXT_PUBLIC_PLUNK_URL="http://localhost:8080"
# AWS SES credentials for the Plunk container
PLUNK_AWS_ACCESS_KEY_ID=""
PLUNK_AWS_SECRET_ACCESS_KEY=""
```

See [`.env.example`](.env.example) for the full list of optional variables (Sentry, OpenAI, Umami, R2, TCGPlayer affiliate, etc.).

### 5. Run database migrations

```bash
npm run db:migrate
```

### 6. (Optional) Seed the database

```bash
npm run db:seed
```

### 7. Start the development server

```bash
npm run dev
```

Open [http://localhost:3001](http://localhost:3001) in your browser.

## Project Structure

```
mtgcuberec/
├── app/                    # Next.js app directory
│   ├── api/               # API routes (tRPC, NextAuth)
│   ├── auth/              # Authentication pages
│   ├── cubes/             # Cube management pages
│   ├── drafts/            # Draft pages
│   ├── discover/          # Discovery and community pages
│   ├── layout.tsx         # Root layout
│   ├── page.tsx           # Home page
│   └── globals.css        # Global styles
├── components/            # React components
│   ├── ui/               # shadcn/ui components
│   └── ...               # Feature components
├── lib/                   # Utility libraries
│   ├── api/              # External API clients (Scryfall)
│   ├── db.ts             # Prisma client
│   ├── redis.ts          # Redis client
│   ├── utils.ts          # Utility functions
│   ├── validators.ts     # Zod schemas
│   └── trpc/             # tRPC client setup
├── server/                # Server-side code
│   ├── routers/          # tRPC routers
│   ├── auth.ts           # NextAuth configuration
│   ├── trpc.ts           # tRPC setup
│   └── root.ts           # Root tRPC router
├── prisma/                # Database schema and migrations
│   └── schema.prisma     # Prisma schema
├── types/                 # TypeScript type definitions
└── tests/                 # Test files

```

## Available Scripts

| Script                      | Description                           |
| --------------------------- | ------------------------------------- |
| `npm run dev`               | Start development server              |
| `npm run build`             | Build for production                  |
| `npm start`                 | Start production server               |
| `npm run lint`              | Run ESLint                            |
| `npm run lint:fix`          | Auto-fix ESLint issues                |
| `npm run format`            | Format with Prettier                  |
| `npm run type-check`        | TypeScript type check                 |
| `npm test`                  | Run Jest tests                        |
| `npm run test:unit`         | Unit tests only                       |
| `npm run test:integration`  | Integration tests only                |
| `npm run test:e2e`          | Playwright E2E tests                  |
| `npm run test:coverage`     | Jest with coverage report             |
| `npm run db:migrate`        | Run Prisma migrations (dev)           |
| `npm run db:migrate:deploy` | Run Prisma migrations (production)    |
| `npm run db:generate`       | Regenerate Prisma Client              |
| `npm run db:push`           | Push schema changes without migration |
| `npm run db:studio`         | Open Prisma Studio                    |
| `npm run db:seed`           | Seed database with sample data        |
| `npm run storybook`         | Start Storybook on port 6006          |

## Database Schema

The application uses the following main models:

- **User**: User accounts with passwordless authentication
- **Cube**: Cube definitions with metadata
- **CubeCard**: Cards in a cube with categories
- **MaybeboardCard**: Cards being considered for a cube
- **DraftSession**: Draft session management
- **DraftPick**: Individual picks in a draft
- **SavedDeck**: Saved draft decks
- **PlayerStats**: Player performance statistics
- **CubePrimer**: Cube design guides
- **BlogPost**: Community blog posts
- **InspirationBoard**: Collections of card ideas

See `prisma/schema.prisma` for the complete schema.

## API Routes

### tRPC Routers

- **cubes**: Cube CRUD, card management, favorites
- **cards**: Card search, lookup, autocomplete
- **drafts**: Draft session management, picks
- **users**: User profiles, statistics
- **community**: Primers, blog posts, inspiration boards
- **analytics**: Cube and player analytics

### Authentication

- **POST /api/auth/signin** - Request OTP (email or SMS)
- **POST /api/auth/callback/credentials** - Verify OTP
- **POST /api/auth/signout** - Sign out

## Personas & User Stories

### Persona 1: Cube Designer (Alex)

**Goal**: Create and maintain a high-quality cube with community feedback

**User Stories**:

- As Alex, I want to get AI recommendations for cards that fit my cube's themes
- As Alex, I want to track which cards are performing well in drafts
- As Alex, I want to share my cube design philosophy through primers
- As Alex, I want to see analytics on color balance and mana curves

### Persona 2: Draft Player (Jordan)

**Goal**: Participate in drafts and improve drafting skills

**User Stories**:

- As Jordan, I want to join draft sessions with friends
- As Jordan, I want to see my draft history and win rates
- As Jordan, I want to save my favorite draft decks
- As Jordan, I want to track which archetypes I perform best with

### Persona 3: Cube Explorer (Sam)

**Goal**: Find inspiration for creating their own cube

**User Stories**:

- As Sam, I want to browse popular and featured cubes
- As Sam, I want to read primers about different cube archetypes
- As Sam, I want to save interesting cards to an inspiration board
- As Sam, I want to follow cube designers whose work I admire

## Authentication

The platform uses **passwordless authentication** with OTP (One-Time Password):

1. User enters email or phone number
2. System sends 6-digit OTP code
3. User enters code to authenticate
4. Session is created with NextAuth.js

No passwords to remember or manage!

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Testing

### Unit Tests

```bash
npm test
```

### E2E Tests

```bash
npm run test:e2e
```

### Test Coverage

```bash
npm run test:coverage
```

## Deployment

### Docker (production image)

A multi-stage `Dockerfile` is included. Build and run the production image:

```bash
# Build
docker build -t mtgcuberec .

# Run (pass all required env vars)
docker run -p 3001:3002 \
  -e DATABASE_URL="postgresql://..." \
  -e REDIS_URL="redis://..." \
  -e NEXTAUTH_URL="https://yourdomain.com" \
  -e NEXTAUTH_SECRET="..." \
  mtgcuberec
```

Run migrations before (or on) first boot:

```bash
docker run --rm \
  -e DATABASE_URL="postgresql://..." \
  mtgcuberec npx prisma migrate deploy
```

### Docker Compose (local dev only)

```bash
# Start all backing services (postgres, redis, plunk)
docker compose up -d

# Stop and remove containers
docker compose down

# Stop and remove containers + volumes (wipes all data)
docker compose down -v
```

### Vercel

1. Push your code to GitHub
2. Import the project in Vercel
3. Add all environment variables from `.env.example`
4. Deploy — Vercel runs `next build` automatically

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
