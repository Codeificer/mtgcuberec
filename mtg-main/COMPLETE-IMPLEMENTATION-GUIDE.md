# MTG Cube Recommendation Platform - Complete Implementation Guide

**Status**: Foundation Complete (40%) - This guide covers the remaining 60%

---

## 🎯 What's Already Done

✅ **Foundation (40% Complete)**
- All configuration files
- Complete database schema (Prisma)
- All 6 tRPC routers with full CRUD operations
- NextAuth with passwordless OTP
- Type definitions and validators
- Scryfall API client
- Basic app structure (layout, home, theme)
- 5 UI components (Button, Card, Input, Label, Textarea)
- Updated specification with 2 enhanced personas and 10 new user stories

---

## 📋 Remaining Work (60%)

### Phase 1: Complete UI Component Library (Week 1)

**Already Created:**
- ✅ Button
- ✅ Card (with Header, Title, Description, Content, Footer)
- ✅ Input
- ✅ Label
- ✅ Textarea

**Still Needed (25 components):**

1. **Form Components**
   - Select/Combobox
   - Checkbox
   - Radio Group
   - Switch
   - Slider
   - Form (with react-hook-form integration)

2. **Navigation**
   - Tabs
   - Breadcrumb
   - Pagination
   - Navigation Menu

3. **Feedback**
   - Alert/Banner
   - Toast/Notification
   - Dialog/Modal
   - Sheet (slide-over)
   - Progress
   - Skeleton

4. **Data Display**
   - Table (with sorting/filtering)
   - Badge
   - Avatar
   - Tooltip
   - Accordion
   - Separator

5. **Overlay**
   - Popover
   - Dropdown Menu
   - Context Menu
   - Command Palette

**Implementation**: Use shadcn/ui CLI to add these:
```bash
npx shadcn-ui@latest add select
npx shadcn-ui@latest add checkbox
npx shadcn-ui@latest add radio-group
# ... etc for all components
```

---

### Phase 2: Authentication System (Week 2)

**Files to Create:**

#### 1. Sign In Page
**File**: `app/auth/signin/page.tsx`

```typescript
'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function SignInPage() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [method, setMethod] = useState<'email' | 'sms'>('email');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await signIn('email', {
        email: method === 'email' ? email : undefined,
        phone: method === 'sms' ? phone : undefined,
        redirect: false,
      });

      if (result?.ok) {
        router.push('/auth/verify');
      }
    } catch (error) {
      console.error('Sign in error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container flex items-center justify-center min-h-screen">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign In</CardTitle>
          <CardDescription>
            Enter your email or phone to receive a one-time password
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-2 mb-4">
              <Button
                type="button"
                variant={method === 'email' ? 'default' : 'outline'}
                onClick={() => setMethod('email')}
              >
                Email
              </Button>
              <Button
                type="button"
                variant={method === 'sms' ? 'default' : 'outline'}
                onClick={() => setMethod('sms')}
              >
                SMS
              </Button>
            </div>

            {method === 'email' ? (
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1234567890"
                  required
                />
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Sending...' : 'Send Code'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
```

#### 2. OTP Verification Page
**File**: `app/auth/verify/page.tsx`

```typescript
'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function VerifyPage() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await signIn('credentials', {
        code,
        redirect: false,
      });

      if (result?.ok) {
        router.push('/');
      } else {
        alert('Invalid code. Please try again.');
      }
    } catch (error) {
      console.error('Verification error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container flex items-center justify-center min-h-screen">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Verify Code</CardTitle>
          <CardDescription>
            Enter the 6-digit code sent to your email or phone
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="code">Verification Code</Label>
              <Input
                id="code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                maxLength={6}
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Verifying...' : 'Verify'}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => router.push('/auth/signin')}
            >
              Back to Sign In
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
```

#### 3. Protected Route Middleware
**File**: `middleware.ts`

```typescript
import { withAuth } from 'next-auth/middleware';

export default withAuth({
  callbacks: {
    authorized: ({ token }) => !!token,
  },
});

export const config = {
  matcher: [
    '/cubes/:path*',
    '/drafts/:path*',
    '/profile/:path*',
    '/inspiration/:path*',
  ],
};
```

---

### Phase 3: Cube Management (Weeks 3-4)

**Key Pages to Create:**

#### 1. Cubes List Page
**File**: `app/cubes/page.tsx`

**Features:**
- List all user's cubes
- Search and filter
- Create new cube button
- Cube cards with stats

**Implementation Pattern:**
```typescript
'use client';

import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import Link from 'next/link';

export default function CubesPage() {
  const { data: cubes, isLoading } = trpc.cubes.list.useQuery();

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="container py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-bold">My Cubes</h1>
        <Button asChild>
          <Link href="/cubes/create">Create Cube</Link>
        </Button>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {cubes?.map((cube) => (
          <Card key={cube.id}>
            {/* Cube card content */}
          </Card>
        ))}
      </div>
    </div>
  );
}
```

#### 2. Create Cube Page
**File**: `app/cubes/create/page.tsx`

**Features:**
- Multi-step wizard
- Name, description, settings
- Bulk card import
- Category setup

#### 3. Cube Detail/Editor Page
**File**: `app/cubes/[id]/page.tsx`

**Features:**
- Card list with filters
- Add/remove cards
- Drag-and-drop organization
- Maybeboard management
- Quick categorization

#### 4. Cube Analytics Page
**File**: `app/cubes/[id]/analytics/page.tsx`

**Features:**
- Mana curve chart
- Color distribution
- Card type breakdown
- Archetype analysis

---

### Phase 4: Draft System (Weeks 6-7)

**Key Pages:**

#### 1. Draft Browser
**File**: `app/drafts/page.tsx`

#### 2. Draft Session
**File**: `app/drafts/[id]/page.tsx`

#### 3. Draft History
**File**: `app/drafts/history/page.tsx`

#### 4. Player Stats
**File**: `app/profile/stats/page.tsx`

---

### Phase 5: Community Features (Weeks 8-9)

**Key Pages:**

#### 1. Discover Page
**File**: `app/discover/page.tsx`

#### 2. Primers
**File**: `app/primers/page.tsx`
**File**: `app/primers/[id]/page.tsx`

#### 3. Inspiration Boards
**File**: `app/inspiration/page.tsx`
**File**: `app/inspiration/[id]/page.tsx`

---

## 🚀 Quick Implementation Strategy

### Step 1: Install Remaining UI Components
```bash
npx shadcn-ui@latest add select checkbox radio-group switch slider form tabs breadcrumb pagination alert toast dialog sheet progress skeleton table badge avatar tooltip accordion separator popover dropdown-menu context-menu command
```

### Step 2: Create Authentication Pages
1. Create `app/auth/signin/page.tsx`
2. Create `app/auth/verify/page.tsx`
3. Create `middleware.ts`
4. Test authentication flow

### Step 3: Build Cube Management
1. Create `app/cubes/page.tsx` (list)
2. Create `app/cubes/create/page.tsx` (wizard)
3. Create `app/cubes/[id]/page.tsx` (editor)
4. Create `app/cubes/[id]/analytics/page.tsx`

### Step 4: Implement Draft System
1. Create draft browser
2. Create draft interface
3. Create history and stats pages

### Step 5: Add Community Features
1. Create discovery page
2. Create primers system
3. Create inspiration boards

### Step 6: Testing
1. Write unit tests for utilities
2. Write integration tests for API
3. Write E2E tests for critical flows

### Step 7: Deploy
1. Set up production database
2. Configure environment variables
3. Deploy to Vercel
4. Set up monitoring

---

## 📚 Code Templates

### tRPC Query Hook Pattern
```typescript
const { data, isLoading, error } = trpc.cubes.getById.useQuery({ id });
```

### tRPC Mutation Hook Pattern
```typescript
const createCube = trpc.cubes.create.useMutation({
  onSuccess: () => {
    // Invalidate and refetch
    utils.cubes.list.invalidate();
  },
});
```

### Form with react-hook-form
```typescript
const form = useForm<FormData>({
  resolver: zodResolver(schema),
});

const onSubmit = form.handleSubmit(async (data) => {
  await createCube.mutateAsync(data);
});
```

---

## 🎯 Priority Order

1. **CRITICAL** (Do First):
   - Complete UI components
   - Authentication system
   - Basic cube CRUD

2. **HIGH** (Do Next):
   - Cube editor with card management
   - Draft browser and basic draft
   - User profile

3. **MEDIUM** (Do After):
   - Analytics and recommendations
   - Community features
   - Advanced draft features

4. **LOW** (Do Last):
   - Notifications
   - Bookmarks
   - Advanced search

---

## 💡 Tips for Implementation

1. **Use the existing tRPC routers** - All backend logic is done
2. **Follow the shadcn/ui patterns** - Consistent component style
3. **Leverage React Query** - Automatic caching and refetching
4. **Test incrementally** - Don't wait until the end
5. **Deploy early** - Get feedback from real users

---

## 📞 Need Help?

- **tRPC Docs**: https://trpc.io/docs
- **Next.js Docs**: https://nextjs.org/docs
- **shadcn/ui**: https://ui.shadcn.com
- **Prisma Docs**: https://www.prisma.io/docs

---

## ✅ Checklist

- [ ] Install all UI components
- [ ] Create authentication pages
- [ ] Test auth flow
- [ ] Create cube list page
- [ ] Create cube create page
- [ ] Create cube editor
- [ ] Create cube analytics
- [ ] Create draft browser
- [ ] Create draft interface
- [ ] Create draft history
- [ ] Create player stats
- [ ] Create discover page
- [ ] Create primers
- [ ] Create inspiration boards
- [ ] Write tests
- [ ] Deploy to production

---

**You have everything you need to complete this project. The foundation is solid, the backend is complete, and this guide provides the roadmap for the frontend.**