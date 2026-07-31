0# MTG Cube Recommendation Platform!!

A comprehensive platform for designing, drafting, and discovering Magic: The Gathering cubes with AI-powered recommendations and community features.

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

- Node.js 18+ and npm
- PostgreSQL database
- Redis instance (or Upstash account)
- Email service (Resend, SendGrid, etc.) for OTP
- SMS service (Twilio, etc.) for SMS OTP (optional)

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd mtgcuberec
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` and fill in your values:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/mtgcuberec"

# Redis (Upstash or local)
REDIS_URL="redis://localhost:6379"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here"

# Email Provider (for OTP)
EMAIL_SERVER="smtp://user:pass@smtp.example.com:587"
EMAIL_FROM="noreply@example.com"

# SMS Provider (Twilio for OTP)
TWILIO_ACCOUNT_SID="your-twilio-sid"
TWILIO_AUTH_TOKEN="your-twilio-token"
TWILIO_PHONE_NUMBER="+1234567890"

# Scryfall API (optional rate limiting)
SCRYFALL_API_KEY=""
```

### 4. Set up the database

Run Prisma migrations:

```bash
npx prisma migrate dev
```

Generate Prisma Client:

```bash
npx prisma generate
```

### 5. Seed the database (optional)

```bash
npm run seed
```

### 6. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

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

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier
- `npm test` - Run Jest tests
- `npm run test:e2e` - Run Playwright E2E tests
- `npm run db:push` - Push schema changes to database
- `npm run db:studio` - Open Prisma Studio
- `npm run seed` - Seed database with sample data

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

### Vercel (Recommended)

1. Push your code to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy

### Docker

```bash
docker build -t mtgcuberec .
docker run -p 3000:3000 mtgcuberec
```

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
