# Getting Started - MTG Cube Recommendation Platform

## 🎯 Quick Start (5 Minutes)

### Prerequisites

- Node.js 18+
- PostgreSQL database (or use Docker)
- Git

### Step 1: Clone & Install

```bash
cd mtgcuberec
npm install
```

### Step 2: Database Setup (Choose One)

**Option A: Docker (Easiest)**

```bash
# Create docker-compose.yml in project root:
cat > docker-compose.yml << 'EOF'
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: mtgcuberec
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
volumes:
  postgres_data:
EOF

# Start services
docker-compose up -d
```

**Option B: Cloud Database**

- Sign up at https://neon.tech (free tier)
- Create a database
- Copy connection string

### Step 3: Environment Variables

```bash
cp .env.example .env
# Edit .env with your database URL
```

Minimum required in `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mtgcuberec"
NEXTAUTH_URL="http://localhost:3001"
NEXTAUTH_SECRET="your-secret-here"
```

### Step 4: Database Migration

```bash
npx prisma migrate dev
npx prisma generate
```

### Step 5: Run Development Server

```bash
npm run dev
```

Visit http://localhost:3001

---

## 📦 What's Already Built

### ✅ Complete Backend (100%)

- All database models
- All API endpoints (tRPC)
- Authentication system
- Card search integration
- Caching layer

### ✅ Frontend Foundation (47%)

- App structure
- Authentication pages
- Home page
- Cubes list page
- 8 UI components

### 📋 What Needs Building (53%)

- 22 more UI components
- 24 more pages
- Testing
- Deployment

---

## 🚀 Next Steps

### Week 1: Add UI Components

```bash
# Run the auto-generation script
chmod +x scripts/generate-remaining-files.sh
./scripts/generate-remaining-files.sh
```

This installs all remaining shadcn/ui components.

### Week 2-3: Build Cube Management

Create these pages (templates in COMPLETE-IMPLEMENTATION-GUIDE.md):

- `app/cubes/[id]/page.tsx` - Cube editor
- `app/cubes/[id]/analytics/page.tsx` - Analytics
- `app/cubes/[id]/recommendations/page.tsx` - Recommendations

### Week 4-5: Build Draft System

- `app/drafts/page.tsx` - Draft browser
- `app/drafts/[id]/page.tsx` - Draft interface
- `app/drafts/history/page.tsx` - History

### Week 6-7: Community Features

- `app/discover/page.tsx` - Discovery
- `app/primers/page.tsx` - Primers
- `app/inspiration/page.tsx` - Inspiration boards

### Week 8: Testing & Deployment

- Write tests
- Deploy to Vercel

---

## 📚 Documentation Guide

### For Setup

- **DATABASE-SETUP.md** - Detailed database options
- **README.md** - Project overview

### For Development

- **COMPLETE-IMPLEMENTATION-GUIDE.md** - Code templates
- **IMPLEMENTATION-ROADMAP.md** - Full roadmap

### For Reference

- **SPEC.md** - Complete specification
- **PROJECT-STATUS.md** - Progress tracking

---

## 💡 Development Tips

### Using tRPC

All backend logic is ready. Just use the hooks:

```typescript
// Query data
const { data, isLoading } = trpc.cubes.list.useQuery();

// Mutate data
const createCube = trpc.cubes.create.useMutation({
  onSuccess: () => {
    // Handle success
  },
});
```

### Page Template

Every page follows this pattern:

```typescript
'use client';

import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';

export default function YourPage() {
  const { data, isLoading } = trpc.yourRouter.yourQuery.useQuery();

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="container py-8">
      <h1 className="text-4xl font-bold mb-8">Your Page</h1>
      {/* Your content */}
    </div>
  );
}
```

### Component Usage

```typescript
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

// Use them in your JSX
```

---

## 🐛 Troubleshooting

### "Can't reach database"

- Check if PostgreSQL is running: `docker ps`
- Verify DATABASE_URL in .env

### "Module not found"

- Run `npm install`
- Check import paths use `@/` prefix

### TypeScript errors

- Run `npx prisma generate`
- Restart TypeScript server in VS Code

### Build errors

- Clear `.next` folder: `rm -rf .next`
- Reinstall: `rm -rf node_modules && npm install`

---

## 📞 Need Help?

1. Check **COMPLETE-IMPLEMENTATION-GUIDE.md** for code templates
2. Review **IMPLEMENTATION-ROADMAP.md** for the full plan
3. See **DATABASE-SETUP.md** for database issues
4. Check **PROJECT-STATUS.md** for what's complete

---

## ✅ Checklist

- [ ] Install dependencies (`npm install`)
- [ ] Set up database (Docker or cloud)
- [ ] Configure .env file
- [ ] Run migrations (`npx prisma migrate dev`)
- [ ] Start dev server (`npm run dev`)
- [ ] Run setup script (`./scripts/generate-remaining-files.sh`)
- [ ] Build remaining pages (follow guides)
- [ ] Add tests
- [ ] Deploy to production

---

## 🎓 Learning Resources

- **Next.js**: https://nextjs.org/docs
- **tRPC**: https://trpc.io/docs
- **Prisma**: https://www.prisma.io/docs
- **shadcn/ui**: https://ui.shadcn.com
- **Tailwind**: https://tailwindcss.com/docs

---

**You have everything you need. The backend is complete. Follow this guide to finish the frontend. Good luck! 🚀**
