# MTG Cube Recommendation Platform - Specification (Continued)

This document continues from SPEC.md and covers the remaining sections.

---

## 11. External API Integration (Continued)

### 11.2 MTG.io API

**Purpose**: Additional card data and pricing

**Base URL**: `https://api.magicthegathering.io/v1`

**Key Endpoints**:

- `/cards` - Search cards
- `/sets` - Get set information

---

## 12. Caching Strategy

### 12.1 Cache Layers

```
┌─────────────────────────────────────────────────────────┐
│                    Browser Cache                         │
│  - Static assets (images, fonts, CSS, JS)               │
│  - Service Worker for offline support                   │
│  - IndexedDB for card images                            │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│                     CDN Cache                            │
│  - Edge caching (Cloudflare/Vercel)                     │
│  - Static assets                                         │
│  - Public API responses                                  │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│                  Application Cache                       │
│  - Redis (in-memory)                                     │
│  - API responses                                         │
│  - Session data                                          │
│  - Rate limiting                                         │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│                   Database Cache                         │
│  - PostgreSQL query cache                                │
│  - Materialized views                                    │
│  - Indexed queries                                       │
└─────────────────────────────────────────────────────────┘
```

### 12.2 Cache Keys and TTL

| Data Type       | Cache Key Pattern           | TTL        | Invalidation Strategy |
| --------------- | --------------------------- | ---------- | --------------------- |
| Card Data       | `card:{id}`                 | 24 hours   | On Scryfall update    |
| Card Search     | `search:{hash}`             | 1 hour     | Time-based            |
| Cube Data       | `cube:{id}`                 | 5 minutes  | On cube update        |
| User Session    | `session:{id}`              | 30 days    | On logout             |
| API Rate Limit  | `ratelimit:{ip}:{endpoint}` | 1 hour     | Time-based            |
| Draft State     | `draft:{id}`                | 24 hours   | On completion         |
| Recommendations | `rec:{cubeId}:{hash}`       | 1 hour     | On cube update        |
| Analytics       | `analytics:{cubeId}:{type}` | 15 minutes | On new data           |
| Card Images     | `img:{id}:{size}`           | 7 days     | Never (immutable)     |

### 12.3 Cache Implementation

```typescript
// Redis cache wrapper
class CacheService {
  private redis: Redis;

  async get<T>(key: string): Promise<T | null> {
    const value = await this.redis.get(key);
    return value ? JSON.parse(value) : null;
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (ttl) {
      await this.redis.setex(key, ttl, serialized);
    } else {
      await this.redis.set(key, serialized);
    }
  }

  async invalidate(pattern: string): Promise<void> {
    const keys = await this.redis.keys(pattern);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }

  async remember<T>(
    key: string,
    ttl: number,
    fn: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached) return cached;

    const value = await fn();
    await this.set(key, value, ttl);
    return value;
  }
}

// Usage example
const card = await cache.remember(
  `card:${cardId}`,
  86400, // 24 hours
  () => scryfallClient.getCard(cardId),
);
```

### 12.4 Cache Warming

```typescript
// Pre-populate cache with frequently accessed data
class CacheWarmer {
  async warmPopularCards(): Promise<void> {
    const popularCards = await db.card.findMany({
      where: { cubeCount: { gte: 1000 } },
      take: 500,
    });

    for (const card of popularCards) {
      await cache.set(`card:${card.id}`, card, 86400);
    }
  }

  async warmFeaturedCubes(): Promise<void> {
    const featured = await db.cube.findMany({
      where: { featured: true },
      include: { mainboard: true },
    });

    for (const cube of featured) {
      await cache.set(`cube:${cube.id}`, cube, 3600);
    }
  }
}
```

---

## 13. Frontend Architecture

### 13.1 Page Structure

```
/                           - Landing page
/cubes                      - Browse cubes
/cubes/[slug]               - Cube detail
  /cubes/[slug]/list        - Card list view
  /cubes/[slug]/visual      - Visual spoiler
  /cubes/[slug]/curve       - Mana curve analysis
  /cubes/[slug]/analytics   - Analytics dashboard
  /cubes/[slug]/draft       - Draft simulator
  /cubes/[slug]/primer      - Cube primer
  /cubes/[slug]/blog        - Blog posts
  /cubes/[slug]/changelog   - Change history
  /cubes/[slug]/settings    - Cube settings (owner only)

/cards                      - Card search
/cards/[id]                 - Card detail

/packages                   - Browse card packages
/packages/[id]              - Package detail

/draft/[id]                 - Active draft
/draft/[id]/results         - Draft results

/user/[username]            - User profile
/user/[username]/cubes      - User's cubes
/user/settings              - User settings

/dashboard                  - User dashboard
/create                     - Create new cube

/about                      - About page
/help                       - Help documentation
/api-docs                   - API documentation
```

### 13.2 Component Architecture

```typescript
// Component hierarchy
app/
├── layout.tsx                    // Root layout
├── page.tsx                      // Landing page
├── (auth)/                       // Auth group
│   ├── login/
│   └── register/
├── cubes/
│   ├── page.tsx                  // Browse cubes
│   ├── [slug]/
│   │   ├── layout.tsx            // Cube layout with nav
│   │   ├── page.tsx              // Cube overview
│   │   ├── list/
│   │   │   └── page.tsx          // Card list
│   │   ├── analytics/
│   │   │   └── page.tsx          // Analytics
│   │   └── draft/
│   │       └── page.tsx          // Draft simulator
│   └── create/
│       └── page.tsx              // Create cube
├── cards/
│   ├── page.tsx                  // Card search
│   └── [id]/
│       └── page.tsx              // Card detail
└── components/
    ├── ui/                       // shadcn/ui components
    ├── cube/
    │   ├── CubeCard.tsx
    │   ├── CubeList.tsx
    │   ├── CubeStats.tsx
    │   └── ManaCurve.tsx
    ├── card/
    │   ├── CardImage.tsx
    │   ├── CardGrid.tsx
    │   └── CardSearch.tsx
    ├── draft/
    │   ├── DraftPack.tsx
    │   ├── DraftPool.tsx
    │   └── DraftPick.tsx
    └── layout/
        ├── Header.tsx
        ├── Footer.tsx
        └── Sidebar.tsx
```

### 13.3 State Management

```typescript
// Global state with Zustand
interface AppState {
  user: User | null;
  theme: "light" | "dark";
  setUser: (user: User | null) => void;
  setTheme: (theme: "light" | "dark") => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  theme: "light",
  setUser: (user) => set({ user }),
  setTheme: (theme) => set({ theme }),
}));

// Server state with React Query
export function useCube(slug: string) {
  return useQuery({
    queryKey: ["cube", slug],
    queryFn: () => trpc.cubes.getBySlug.query({ slug }),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useUpdateCube() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: trpc.cubes.update.mutate,
    onSuccess: (data) => {
      queryClient.invalidateQueries(["cube", data.slug]);
    },
  });
}
```

### 13.4 Key Components

```typescript
// Card Image Component
interface CardImageProps {
  card: Card;
  size?: 'small' | 'normal' | 'large';
  loading?: 'lazy' | 'eager';
}

export function CardImage({ card, size = 'normal', loading = 'lazy' }: CardImageProps) {
  const [imageError, setImageError] = useState(false);

  const imageUrl = useMemo(() => {
    if (imageError) return '/placeholder-card.png';
    return card.imageUris?.normal || card.imageUris?.small;
  }, [card, imageError]);

  return (
    <img
      src={imageUrl}
      alt={card.name}
      loading={loading}
      onError={() => setImageError(true)}
      className={cn(
        'rounded-lg shadow-md',
        size === 'small' && 'w-32',
        size === 'normal' && 'w-48',
        size === 'large' && 'w-64'
      )}
    />
  );
}

// Mana Curve Chart
export function ManaCurve({ cards }: { cards: Card[] }) {
  const curveData = useMemo(() => {
    const counts = new Array(8).fill(0);
    cards.forEach(card => {
      const cmc = Math.min(Math.floor(card.cmc), 7);
      counts[cmc]++;
    });
    return counts.map((count, cmc) => ({
      cmc: cmc === 7 ? '7+' : cmc.toString(),
      count,
    }));
  }, [cards]);

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={curveData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="cmc" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="count" fill="#8884d8" />
      </BarChart>
    </ResponsiveContainer>
  );
}
```

---

## 14. Recommendation Engine

### 14.1 Recommendation Algorithm

The recommendation engine uses a multi-factor scoring system:

```typescript
interface RecommendationFactors {
  // Similarity to existing cards
  synergy: number; // 0-1: How well it synergizes
  archetype: number; // 0-1: Archetype support
  colorBalance: number; // 0-1: Improves color balance
  curveBalance: number; // 0-1: Improves mana curve

  // Community data
  popularity: number; // 0-1: Usage in similar cubes
  performance: number; // 0-1: Win rate in similar cubes
  pickRate: number; // 0-1: Draft pick rate

  // Constraints
  budget: number; // 0-1: Within budget
  powerLevel: number; // 0-1: Matches power level
  availability: number; // 0-1: Card availability
}

class RecommendationEngine {
  async generateRecommendations(
    cube: Cube,
    filters: RecommendationFilters,
  ): Promise<Recommendation[]> {
    // 1. Analyze cube composition
    const analysis = await this.analyzeCube(cube);

    // 2. Find candidate cards
    const candidates = await this.findCandidates(cube, filters);

    // 3. Score each candidate
    const scored = await Promise.all(
      candidates.map((card) => this.scoreCard(card, cube, analysis)),
    );

    // 4. Sort and filter
    return scored
      .filter((rec) => rec.score > 0.5)
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);
  }

  private async scoreCard(
    card: Card,
    cube: Cube,
    analysis: CubeAnalysis,
  ): Promise<ScoredRecommendation> {
    const factors = await this.calculateFactors(card, cube, analysis);

    // Weighted scoring
    const weights = {
      synergy: 0.25,
      archetype: 0.2,
      colorBalance: 0.1,
      curveBalance: 0.1,
      popularity: 0.15,
      performance: 0.1,
      pickRate: 0.05,
      budget: 0.03,
      powerLevel: 0.02,
    };

    const score = Object.entries(factors).reduce(
      (sum, [key, value]) => sum + value * weights[key],
      0,
    );

    return {
      card,
      score,
      factors,
      reasoning: this.generateReasoning(factors),
    };
  }

  private generateReasoning(factors: RecommendationFactors): string {
    const reasons: string[] = [];

    if (factors.synergy > 0.7) {
      reasons.push("Strong synergy with existing cards");
    }
    if (factors.archetype > 0.7) {
      reasons.push("Supports underrepresented archetypes");
    }
    if (factors.colorBalance > 0.7) {
      reasons.push("Improves color balance");
    }
    if (factors.popularity > 0.8) {
      reasons.push("Popular in similar cubes");
    }
    if (factors.performance > 0.7) {
      reasons.push("High win rate in similar environments");
    }

    return reasons.join(". ");
  }
}
```

### 14.2 Cut Recommendations

```typescript
class CutRecommendationEngine {
  async identifyUnderperformers(cube: Cube): Promise<CutRecommendation[]> {
    const cards = await this.getCubeCards(cube);
    const draftData = await this.getDraftData(cube);

    return cards
      .map((card) => ({
        card,
        pickRate: this.calculatePickRate(card, draftData),
        winRate: this.calculateWinRate(card, draftData),
        wheelRate: this.calculateWheelRate(card, draftData),
        redundancy: this.calculateRedundancy(card, cards),
      }))
      .filter(
        (data) =>
          data.pickRate < 0.3 || data.winRate < 0.45 || data.wheelRate > 0.7,
      )
      .map((data) => ({
        card: data.card,
        score: this.calculateCutScore(data),
        reasoning: this.generateCutReasoning(data),
      }))
      .sort((a, b) => b.score - a.score);
  }
}
```

### 14.3 Balance Recommendations

```typescript
class BalanceEngine {
  async analyzeBalance(cube: Cube): Promise<BalanceReport> {
    const cards = await this.getCubeCards(cube);

    return {
      colorBalance: this.analyzeColorBalance(cards),
      curveBalance: this.analyzeCurveBalance(cards),
      archetypeSupport: this.analyzeArchetypes(cards, cube),
      manafixing: this.analyzeManafixing(cards),
      removal: this.analyzeRemoval(cards),
      threats: this.analyzeThreats(cards),
    };
  }

  private analyzeColorBalance(cards: Card[]): ColorBalanceReport {
    const colorCounts = {
      W: 0,
      U: 0,
      B: 0,
      R: 0,
      G: 0,
      multicolor: 0,
      colorless: 0,
    };

    cards.forEach((card) => {
      if (card.colors.length === 0) {
        colorCounts.colorless++;
      } else if (card.colors.length > 1) {
        colorCounts.multicolor++;
      } else {
        colorCounts[card.colors[0]]++;
      }
    });

    const total = cards.length;
    const ideal = total / 5; // 20% per color

    return {
      counts: colorCounts,
      percentages: Object.fromEntries(
        Object.entries(colorCounts).map(([color, count]) => [
          color,
          (count / total) * 100,
        ]),
      ),
      recommendations: this.generateColorRecommendations(colorCounts, ideal),
    };
  }
}
```

---

## 15. Draft Simulator

### 15.1 Draft Algorithm

```typescript
class DraftSimulator {
  async createDraft(cube: Cube, settings: DraftSettings): Promise<Draft> {
    // Initialize draft
    const draft = await db.draft.create({
      data: {
        cubeId: cube.id,
        format: settings.format,
        packSize: settings.packSize,
        numPacks: settings.numPacks,
        status: "IN_PROGRESS",
      },
    });

    // Create 8 seats (players)
    const seats = await this.createSeats(draft, settings);

    // Generate initial packs
    const packs = await this.generatePacks(cube, draft, settings);

    return { ...draft, seats, packs };
  }

  private async generatePacks(
    cube: Cube,
    draft: Draft,
    settings: DraftSettings,
  ): Promise<Pack[]> {
    const cards = await this.getCubeCards(cube);
    const shuffled = this.shuffle(cards);

    const packs: Pack[] = [];
    const numSeats = 8;
    const cardsPerPack = settings.packSize;
    const numPacks = settings.numPacks;

    for (let round = 0; round < numPacks; round++) {
      for (let seat = 0; seat < numSeats; seat++) {
        const packCards = shuffled.splice(0, cardsPerPack);
        packs.push({
          round,
          seat,
          cards: packCards.map((c) => c.id),
        });
      }
    }

    return packs;
  }
}
```

### 15.2 AI Drafter

```typescript
class AIDrafter {
  async makePick(
    pack: Card[],
    pool: Card[],
    difficulty: "easy" | "medium" | "hard",
  ): Promise<Card> {
    const scores = pack.map((card) => ({
      card,
      score: this.scoreCard(card, pool, difficulty),
    }));

    scores.sort((a, b) => b.score - a.score);

    // Add some randomness based on difficulty
    const randomness = {
      easy: 0.3,
      medium: 0.15,
      hard: 0.05,
    }[difficulty];

    const topCards = scores.slice(0, 3);
    const weights = topCards.map((s, i) => s.score * (1 - randomness * i));

    return this.weightedRandom(
      topCards.map((s) => s.card),
      weights,
    );
  }

  private scoreCard(card: Card, pool: Card[], difficulty: string): number {
    let score = 0;

    // Power level
    score += this.evaluatePowerLevel(card) * 0.4;

    // Synergy with pool
    score += this.evaluateSynergy(card, pool) * 0.3;

    // Color commitment
    score += this.evaluateColorCommitment(card, pool) * 0.2;

    // Curve considerations
    score += this.evaluateCurve(card, pool) * 0.1;

    return score;
  }
}
```

### 15.3 Draft Analytics

```typescript
class DraftAnalytics {
  async analyzeDraft(draft: Draft): Promise<DraftAnalysis> {
    const picks = await db.draftPick.findMany({
      where: { draftId: draft.id },
      include: { card: true },
    });

    return {
      pickRates: this.calculatePickRates(picks),
      wheelRates: this.calculateWheelRates(picks),
      colorPairs: this.analyzeColorPairs(picks),
      archetypes: this.identifyArchetypes(picks),
      convergence: this.analyzeConvergence(picks),
    };
  }

  private calculatePickRates(picks: DraftPick[]): Map<string, number> {
    const pickCounts = new Map<string, number>();
    const seenCounts = new Map<string, number>();

    picks.forEach((pick) => {
      // Count how many times each card was picked
      pickCounts.set(pick.cardId, (pickCounts.get(pick.cardId) || 0) + 1);

      // Count how many times each card was seen
      pick.packContents.forEach((cardId) => {
        seenCounts.set(cardId, (seenCounts.get(cardId) || 0) + 1);
      });
    });

    const pickRates = new Map<string, number>();
    seenCounts.forEach((seen, cardId) => {
      const picked = pickCounts.get(cardId) || 0;
      pickRates.set(cardId, picked / seen);
    });

    return pickRates;
  }
}
```

---

## 16. Analytics System

### 16.1 Metrics Collection

```typescript
interface CubeMetrics {
  // Composition
  totalCards: number;
  colorDistribution: Record<string, number>;
  typeDistribution: Record<string, number>;
  rarityDistribution: Record<string, number>;
  avgCMC: number;

  // Performance
  draftCount: number;
  avgDraftDuration: number;
  popularCards: CardStats[];
  underperformedCards: CardStats[];

  // Community
  viewCount: number;
  favoriteCount: number;
  commentCount: number;

  // Trends
  recentChanges: Change[];
  growthRate: number;
}

class MetricsCollector {
  async collectCubeMetrics(cubeId: string): Promise<CubeMetrics> {
    const [cube, cards, drafts, performance, community] = await Promise.all([
      db.cube.findUnique({ where: { id: cubeId } }),
      db.cubeCard.findMany({ where: { cubeId }, include: { card: true } }),
      db.draft.findMany({ where: { cubeId } }),
      this.getPerformanceMetrics(cubeId),
      this.getCommunityMetrics(cubeId),
    ]);

    return {
      totalCards: cards.length,
      colorDistribution: this.calculateColorDistribution(cards),
      typeDistribution: this.calculateTypeDistribution(cards),
      rarityDistribution: this.calculateRarityDistribution(cards),
      avgCMC: this.calculateAvgCMC(cards),
      draftCount: drafts.length,
      avgDraftDuration: this.calculateAvgDuration(drafts),
      popularCards: performance.popular,
      underperformedCards: performance.underperformed,
      ...community,
      recentChanges: await this.getRecentChanges(cubeId),
      growthRate: await this.calculateGrowthRate(cubeId),
    };
  }
}
```

### 16.2 Visualization Components

```typescript
// Color Distribution Pie Chart
export function ColorDistributionChart({ data }: { data: Record<string, number> }) {
  const chartData = Object.entries(data).map(([color, count]) => ({
    name: color,
    value: count,
    fill: COLOR_MAP[color],
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={chartData}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          outerRadius={100}
          label
        />
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

// Performance Trends Line Chart
export function PerformanceTrends({ data }: { data: TimeSeriesData[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="date" />
        <YAxis />
        <Tooltip />
        <Legend />
        <Line type="monotone" dataKey="pickRate" stroke="#8884d8" />
        <Line type="monotone" dataKey="winRate" stroke="#82ca9d" />
      </LineChart>
    </ResponsiveContainer>
  );
}
```

---

## 17. Security Considerations

### 17.1 Authentication Flow

```typescript
// Passwordless authentication with OTP
export const authOptions: NextAuthOptions = {
  providers: [
    EmailProvider({
      server: process.env.EMAIL_SERVER,
      from: process.env.EMAIL_FROM,
      maxAge: 10 * 60, // 10 minutes
    }),
    // SMS OTP provider (custom implementation)
    CredentialsProvider({
      id: "sms-otp",
      name: "SMS OTP",
      credentials: {
        phone: { label: "Phone Number", type: "tel" },
        otp: { label: "One-Time Password", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.phone || !credentials?.otp) {
          return null;
        }

        // Verify OTP from Redis cache
        const storedOTP = await redis.get(`otp:${credentials.phone}`);

        if (!storedOTP || storedOTP !== credentials.otp) {
          return null;
        }

        // Delete used OTP
        await redis.del(`otp:${credentials.phone}`);

        // Find or create user
        let user = await db.user.findUnique({
          where: { phone: credentials.phone },
        });

        if (!user) {
          user = await db.user.create({
            data: { phone: credentials.phone },
          });
        }

        return {
          id: user.id,
          phone: user.phone,
          email: user.email,
          name: user.name,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
    signOut: "/logout",
    error: "/auth/error",
    verifyRequest: "/auth/verify",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
};

// Helper function to send OTP via SMS
async function sendOTP(phone: string): Promise<void> {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Store OTP in Redis with 10-minute expiration
  await redis.setex(`otp:${phone}`, 600, otp);

  // Send SMS (using Twilio, AWS SNS, or similar)
  await smsService.send({
    to: phone,
    message: `Your MTG Cube Rec verification code is: ${otp}. Valid for 10 minutes.`,
  });
}
```

### 17.2 Authorization Middleware

```typescript
// tRPC middleware for authorization
const isAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({
    ctx: {
      session: ctx.session,
    },
  });
});

const isOwner = t.middleware(async ({ ctx, input, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  const cube = await db.cube.findUnique({
    where: { id: input.cubeId },
    select: { ownerId: true },
  });

  if (cube?.ownerId !== ctx.session.user.id) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }

  return next({ ctx });
});

export const protectedProcedure = t.procedure.use(isAuthed);
export const ownerProcedure = t.procedure.use(isOwner);
```

### 17.3 Rate Limiting

```typescript
class RateLimiter {
  private redis: Redis;

  async checkLimit(
    key: string,
    limit: number,
    window: number,
  ): Promise<boolean> {
    const current = await this.redis.incr(key);

    if (current === 1) {
      await this.redis.expire(key, window);
    }

    return current <= limit;
  }

  async middleware(req: Request): Promise<Response | null> {
    const ip = req.headers.get("x-forwarded-for") || "unknown";
    const key = `ratelimit:${ip}:${req.url}`;

    const allowed = await this.checkLimit(key, 100, 3600); // 100 req/hour

    if (!allowed) {
      return new Response("Rate limit exceeded", { status: 429 });
    }

    return null;
  }
}
```

---

## 18. Accessibility Requirements

### 18.1 WCAG 2.1 AA Checklist

- [ ] All images have alt text
- [ ] Color contrast meets 4.5:1 for normal text
- [ ] Color contrast meets 3:1 for large text
- [ ] All interactive elements are keyboard accessible
- [ ] Focus indicators are visible
- [ ] Forms have proper labels
- [ ] Error messages are clear and associated with inputs
- [ ] Headings follow logical hierarchy
- [ ] Skip links are provided
- [ ] ARIA labels are used appropriately
- [ ] Dynamic content updates are announced
- [ ] Modal dialogs trap focus
- [ ] Tables have proper headers
- [ ] Page titles are descriptive
- [ ] Landmarks identify page regions

### 18.2 Keyboard Navigation

```typescript
// Keyboard navigation hook
export function useKeyboardNavigation(
  items: any[],
  onSelect: (item: any) => void,
) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((i) => Math.min(i + 1, items.length - 1));
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((i) => Math.max(i - 1, 0));
          break;
        case "Enter":
          e.preventDefault();
          onSelect(items[selectedIndex]);
          break;
        case "Escape":
          e.preventDefault();
          setSelectedIndex(0);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [items, selectedIndex, onSelect]);

  return selectedIndex;
}
```

---

## 19. Testing Strategy

### 19.1 Test Pyramid

```
                    ┌─────────────┐
                    │   E2E Tests │  (10%)
                    │  Playwright │
                    └─────────────┘
                  ┌───────────────────┐
                  │ Integration Tests │  (30%)
                  │   API, Database   │
                  └───────────────────┘
              ┌─────────────────────────────┐
              │       Unit Tests            │  (60%)
              │  Components, Utils, Logic   │
              └─────────────────────────────┘
```

### 19.2 Unit Tests

```typescript
// Component test example
describe('CardImage', () => {
  it('renders card image with correct src', () => {
    const card = mockCard();
    render(<CardImage card={card} />);

    const img = screen.getByAlt(card.name);
    expect(img).toHaveAttribute('src', card.imageUris.normal);
  });

  it('shows placeholder on image error', () => {
    const card = mockCard();
    render(<CardImage card={card} />);

    const img = screen.getByAlt(card.name);
    fireEvent.error(img);

    expect(img).toHaveAttribute('src', '/placeholder-card.png');
  });
});

// Utility function test
describe('calculatePickRate', () => {
  it('calculates correct pick rate', () => {
    const picks = [
      { cardId: '1', packContents: ['1', '2', '3'] },
      { cardId: '2', packContents: ['1', '2', '3'] },
      { cardId: '1', packContents: ['1', '2', '3'] },
    ];

    const rate = calculatePickRate('1', picks);
    expect(rate).toBe(2 / 3); // Picked 2 out of 3 times seen
  });
});
```

### 19.3 Integration Tests

```typescript
// API integration test
describe("Cubes API", () => {
  it("creates a new cube", async () => {
    const user = await createTestUser();
    const input = {
      name: "Test Cube",
      description: "A test cube",
      size: 360,
    };

    const result = await caller(user).cubes.create(input);

    expect(result).toMatchObject(input);
    expect(result.id).toBeDefined();
    expect(result.ownerId).toBe(user.id);
  });

  it("requires authentication to create cube", async () => {
    const input = {
      name: "Test Cube",
      size: 360,
    };

    await expect(caller(null).cubes.create(input)).rejects.toThrow(
      "UNAUTHORIZED",
    );
  });
});
```

### 19.4 E2E Tests

```typescript
// Playwright E2E test
test("user can create and draft a cube", async ({ page }) => {
  // Login
  await page.goto("/login");
  await page.fill('[name="email"]', "test@example.com");
  await page.fill('[name="password"]', "password");
  await page.click('button[type="submit"]');

  // Create cube
  await page.goto("/create");
  await page.fill('[name="name"]', "My Test Cube");
  await page.fill('[name="description"]', "A cube for testing");
  await page.click('button:has-text("Create Cube")');

  // Add cards
  await page.click("text=Add Cards");
  await page.fill('[placeholder="Search cards"]', "Lightning Bolt");
  await page.click("text=Lightning Bolt");
  await page.click('button:has-text("Add to Cube")');

  // Start draft
  await page.click("text=Draft");
  await page.click('button:has-text("Start Draft")');

  // Make picks
  await page.click(".draft-pack .card:first-child");
  await expect(page.locator(".draft-pool")).toContainText("Lightning Bolt");
});
```

---

## 20. Deployment Strategy

### 20.1 Infrastructure

```yaml
# Production Architecture
Frontend:
  Platform: Vercel
  Regions: Global Edge Network
  Features:
    - Automatic HTTPS
    - Edge caching
    - Serverless functions
    - Preview deployments

Database:
  Platform: Railway / Render
  Type: PostgreSQL 15
  Features:
    - Automated backups
    - Point-in-time recovery
    - Connection pooling
    - Read replicas

Cache:
  Platform: Upstash Redis
  Features:
    - Global replication
    - Automatic scaling
    - Persistence

CDN:
  Platform: Cloudflare
  Features:
    - Image optimization
    - DDoS protection
    - WAF rules
```

### 20.2 CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: "20"
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check
      - run: npm run test
      - run: npm run test:e2e

  deploy:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: "--prod"
```

### 20.3 Environment Configuration

```bash
# .env.example
# Database
DATABASE_URL="postgresql://user:pass@host:5432/db"

# Redis
REDIS_URL="redis://default:pass@host:6379"

# Auth
NEXTAUTH_URL="https://yourdomain.com"
NEXTAUTH_SECRET="your-secret-key"

# Email/SMS OTP
EMAIL_SERVER="smtp://user:pass@smtp.example.com:587"
EMAIL_FROM="noreply@yourdomain.com"
SMS_SERVICE_API_KEY="your-sms-service-api-key"
SMS_SERVICE_URL="https://api.smsservice.com"

# External APIs
SCRYFALL_API_URL="https://api.scryfall.com"

# Monitoring
SENTRY_DSN="your-sentry-dsn"
```

---

## 21. Success Metrics

### 21.1 Key Performance Indicators (KPIs)

**User Engagement**

- Daily Active Users (DAU)
- Monthly Active Users (MAU)
- Average session duration
- Pages per session
- Return user rate

**Feature Adoption**

- Cubes created per week
- Drafts completed per week
- Recommendations accepted rate
- Primer completion rate
- Community engagement (comments, favorites)

**Technical Performance**

- Page load time (p50, p95, p99)
- API response time (p50, p95, p99)
- Error rate
- Uptime percentage
- Cache hit rate

**Business Metrics**

- User growth rate
- User retention (7-day, 30-day)
- Feature usage distribution
- Support ticket volume
- User satisfaction score

### 21.2 Analytics Implementation

```typescript
// Analytics tracking
class Analytics {
  track(event: string, properties?: Record<string, any>) {
    // Send to analytics service
    if (typeof window !== "undefined") {
      window.gtag?.("event", event, properties);
    }
  }

  page(path: string) {
    this.track("page_view", { page_path: path });
  }

  cubeCreated(cubeId: string) {
    this.track("cube_created", { cube_id: cubeId });
  }

  draftCompleted(draftId: string, duration: number) {
    this.track("draft_completed", {
      draft_id: draftId,
      duration_seconds: duration,
    });
  }

  recommendationAccepted(recommendationId: string) {
    this.track("recommendation_accepted", {
      recommendation_id: recommendationId,
    });
  }
}
```

---

## 22. Appendices

### Appendix A: Glossary

- **Cube**: A curated set of Magic cards designed for drafting
- **Mainboard**: The primary set of cards in a cube
- **Maybeboard**: Cards under consideration for inclusion
- **Singleton**: Rule requiring only one copy of each card
- **Archetype**: A strategy or theme supported by the cube
- **As-Fan**: Average number of cards with a property per pack
- **Wheel**: A card that goes around the table and returns
- **Pick Rate**: Percentage of times a card is picked when seen
- **Win Rate**: Percentage of games won by decks containing a card

### Appendix B: API Rate Limits

| Tier          | Requests/Hour | Requests/Day |
| ------------- | ------------- | ------------ |
| Anonymous     | 100           | 1,000        |
| Authenticated | 1,000         | 10,000       |
| Premium       | 10,000        | 100,000      |

### Appendix C: Browser Support

| Browser | Minimum Version |
| ------- | --------------- |
| Chrome  | 90+             |
| Firefox | 88+             |
| Safari  | 14+             |
| Edge    | 90+             |

### Appendix D: References

- [Spec-driven Development](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- [EDHREC](https://edhrec.com)
- [Scryfall API](https://scryfall.com/docs/api)
- [WCAG 2.1](https://www.w3.org/WAI/WCAG21/quickref/)
- [Next.js Documentation](https://nextjs.org/docs)
- [tRPC Documentation](https://trpc.io/docs)
- [Prisma Documentation](https://www.prisma.io/docs)

---

**Document Status**: Draft  
**Last Updated**: June 3, 2026  
**Next Review**: Implementation Phase
