# MTG Cube Recommendation Platform - Implementation Roadmap

**Current Status:** Foundation Complete (40% done)  
**Last Updated:** June 8, 2026

---

## ✅ Completed (Foundation Layer)

### Configuration & Setup
- [x] package.json with all dependencies
- [x] TypeScript configuration (tsconfig.json)
- [x] Next.js configuration (next.config.js)
- [x] Tailwind CSS + PostCSS configuration
- [x] ESLint and Prettier configuration
- [x] Environment variable templates (.env.example)
- [x] Git configuration (.gitignore)

### Database & Backend Infrastructure
- [x] Complete Prisma schema (all models defined)
- [x] Database client setup (lib/db.ts)
- [x] Redis cache client (lib/redis.ts)
- [x] tRPC setup (server/trpc.ts)
- [x] NextAuth configuration with passwordless OTP (server/auth.ts)
- [x] Type definitions (types/index.ts)
- [x] Zod validators (lib/validators.ts)
- [x] Utility functions (lib/utils.ts)
- [x] Scryfall API client (lib/api/scryfall.ts)

### API Layer (tRPC Routers)
- [x] Cubes router (server/routers/cubes.ts) - 787 lines
- [x] Cards router (server/routers/cards.ts)
- [x] Drafts router (server/routers/drafts.ts)
- [x] Users router (server/routers/users.ts)
- [x] Community router (server/routers/community.ts)
- [x] Analytics router (server/routers/analytics.ts)
- [x] Root router (server/root.ts)
- [x] API routes (app/api/trpc/[trpc]/route.ts, app/api/auth/[...nextauth]/route.ts)
- [x] tRPC client provider (lib/trpc/client.tsx)

### App Structure (Partial)
- [x] Root layout (app/layout.tsx)
- [x] Global styles (app/globals.css)
- [x] Home page (app/page.tsx)
- [x] Theme provider (components/theme-provider.tsx)
- [x] Basic UI components (Button, Card, Input)

### Documentation
- [x] Updated SPEC.md with enhanced personas
- [x] README.md with setup instructions
- [x] SPEC-UPDATES-SUMMARY.md

---

## 🚧 In Progress

### UI Components Library
- [ ] Complete shadcn/ui component set (need ~30 more components)
  - [ ] Form components (Label, Textarea, Select, Checkbox, Radio)
  - [ ] Navigation (Tabs, Breadcrumb, Pagination)
  - [ ] Feedback (Alert, Toast, Dialog, Sheet)
  - [ ] Data Display (Table, Badge, Avatar, Tooltip)
  - [ ] Layout (Separator, Scroll Area, Aspect Ratio)
  - [ ] Overlay (Popover, Dropdown Menu, Context Menu)

---

## 📋 To Do (Remaining 60%)

### Phase 1: Core UI Components (Week 1)
**Priority: HIGH**

1. **Form Components** (2 days)
   - [ ] Label component
   - [ ] Textarea component
   - [ ] Select/Combobox component
   - [ ] Checkbox component
   - [ ] Radio Group component
   - [ ] Form wrapper with react-hook-form integration

2. **Navigation Components** (1 day)
   - [ ] Navigation bar component
   - [ ] Tabs component
   - [ ] Breadcrumb component
   - [ ] Pagination component

3. **Feedback Components** (2 days)
   - [ ] Alert/Banner component
   - [ ] Toast/Notification system
   - [ ] Dialog/Modal component
   - [ ] Sheet (slide-over) component
   - [ ] Loading spinner/skeleton

4. **Data Display Components** (2 days)
   - [ ] Table component with sorting/filtering
   - [ ] Badge component
   - [ ] Avatar component
   - [ ] Tooltip component
   - [ ] Card grid layouts

---

### Phase 2: Authentication & User Management (Week 2)
**Priority: HIGH**

1. **Authentication Pages** (3 days)
   - [ ] Sign in page (app/auth/signin/page.tsx)
   - [ ] OTP verification page (app/auth/verify/page.tsx)
   - [ ] Sign out confirmation
   - [ ] Protected route middleware
   - [ ] Session management utilities

2. **User Profile** (2 days)
   - [ ] Profile page (app/profile/page.tsx)
   - [ ] Profile edit form
   - [ ] Avatar upload
   - [ ] Preferences settings
   - [ ] Account deletion

---

### Phase 3: Cube Management (Week 3-4)
**Priority: HIGH**

1. **Cube List & Discovery** (3 days)
   - [ ] My cubes page (app/cubes/page.tsx)
   - [ ] Cube list component with filters
   - [ ] Cube card component
   - [ ] Create cube button/modal
   - [ ] Cube search functionality

2. **Cube Creation** (3 days)
   - [ ] Create cube wizard (app/cubes/create/page.tsx)
   - [ ] Bulk card import interface
   - [ ] Card autocomplete search
   - [ ] Category setup
   - [ ] Cube settings form

3. **Cube Editor** (4 days)
   - [ ] Cube detail page (app/cubes/[id]/page.tsx)
   - [ ] Card list view with filters
   - [ ] Card grid view
   - [ ] Drag-and-drop card organization
   - [ ] Quick categorization tools
   - [ ] Maybeboard management
   - [ ] Card add/remove functionality

4. **Cube Analytics** (2 days)
   - [ ] Cube statistics page (app/cubes/[id]/analytics/page.tsx)
   - [ ] Mana curve visualization
   - [ ] Color distribution charts
   - [ ] Card type breakdown
   - [ ] Archetype analysis

---

### Phase 4: Card Recommendations (Week 5)
**Priority: HIGH**

1. **Recommendation Engine UI** (3 days)
   - [ ] Recommendations page (app/cubes/[id]/recommendations/page.tsx)
   - [ ] Card suggestion cards
   - [ ] Reasoning display
   - [ ] Accept/reject actions
   - [ ] Swap suggestions
   - [ ] Cut recommendations

2. **Card Details** (2 days)
   - [ ] Card detail modal/page
   - [ ] Card image display
   - [ ] Card stats and info
   - [ ] Similar cards section
   - [ ] Card in cube context

---

### Phase 5: Draft System (Week 6-7)
**Priority: HIGH**

1. **Draft Session Management** (3 days)
   - [ ] Draft browser page (app/drafts/page.tsx)
   - [ ] Create draft session form
   - [ ] Draft session card component
   - [ ] Join draft functionality
   - [ ] Draft lobby/waiting room

2. **Draft Interface** (4 days)
   - [ ] Draft page (app/drafts/[id]/page.tsx)
   - [ ] Pack display component
   - [ ] Card selection interface
   - [ ] Picked cards display
   - [ ] Draft timer
   - [ ] Real-time updates (if multiplayer)

3. **Draft History & Analysis** (3 days)
   - [ ] Draft history page (app/drafts/history/page.tsx)
   - [ ] Draft detail view
   - [ ] Pick-by-pick replay
   - [ ] Draft statistics
   - [ ] Saved decks page
   - [ ] Deck builder interface

4. **Player Statistics** (2 days)
   - [ ] Player stats page (app/profile/stats/page.tsx)
   - [ ] Win rate charts
   - [ ] Archetype performance
   - [ ] Cube type comparison
   - [ ] Leaderboards page

---

### Phase 6: Community Features (Week 8-9)
**Priority: MEDIUM**

1. **Cube Discovery** (3 days)
   - [ ] Discover page (app/discover/page.tsx)
   - [ ] Featured cubes section
   - [ ] Cube filters (power level, theme, size)
   - [ ] Cube comparison tool
   - [ ] Cube showcase cards

2. **Primers & Guides** (3 days)
   - [ ] Primer list page (app/primers/page.tsx)
   - [ ] Primer detail page (app/primers/[id]/page.tsx)
   - [ ] Primer editor (app/cubes/[id]/primer/edit/page.tsx)
   - [ ] Markdown editor component
   - [ ] Beginner guides section

3. **Inspiration Boards** (2 days)
   - [ ] Inspiration boards page (app/inspiration/page.tsx)
   - [ ] Board detail page (app/inspiration/[id]/page.tsx)
   - [ ] Create/edit board interface
   - [ ] Card pinning functionality
   - [ ] Board sharing

4. **Playtest Reports** (2 days)
   - [ ] Playtest reports page (app/cubes/[id]/reports/page.tsx)
   - [ ] Create report form
   - [ ] Report detail view
   - [ ] Report comments

5. **Blog Posts** (2 days)
   - [ ] Blog list page (app/blog/page.tsx)
   - [ ] Blog post page (app/blog/[id]/page.tsx)
   - [ ] Blog editor (app/blog/create/page.tsx)
   - [ ] Blog comments

---

### Phase 7: Advanced Features (Week 10)
**Priority: MEDIUM**

1. **Notifications System** (2 days)
   - [ ] Notification center component
   - [ ] Email notification templates
   - [ ] SMS notification integration
   - [ ] Notification preferences
   - [ ] Draft session alerts

2. **Bookmarks & Favorites** (1 day)
   - [ ] Bookmark functionality
   - [ ] Favorites page
   - [ ] Bookmark organization

3. **Search & Filters** (2 days)
   - [ ] Global search component
   - [ ] Advanced filter interface
   - [ ] Search results page
   - [ ] Filter presets

---

### Phase 8: Testing (Week 11-12)
**Priority: HIGH**

1. **Unit Tests** (3 days)
   - [ ] API route tests
   - [ ] tRPC router tests
   - [ ] Utility function tests
   - [ ] Component tests
   - [ ] Validator tests

2. **Integration Tests** (3 days)
   - [ ] Authentication flow tests
   - [ ] Cube CRUD tests
   - [ ] Draft flow tests
   - [ ] API integration tests

3. **E2E Tests** (4 days)
   - [ ] User registration/login flow
   - [ ] Cube creation flow
   - [ ] Draft participation flow
   - [ ] Community interaction flow
   - [ ] Mobile responsiveness tests

---

### Phase 9: Polish & Optimization (Week 13)
**Priority: MEDIUM**

1. **Performance Optimization** (2 days)
   - [ ] Image optimization
   - [ ] Code splitting
   - [ ] Bundle size optimization
   - [ ] Database query optimization
   - [ ] Cache strategy refinement

2. **Accessibility** (2 days)
   - [ ] WCAG 2.1 AA compliance audit
   - [ ] Screen reader testing
   - [ ] Keyboard navigation
   - [ ] Focus management
   - [ ] ARIA labels

3. **Error Handling** (1 day)
   - [ ] Error boundary components
   - [ ] 404 page
   - [ ] 500 page
   - [ ] Error logging
   - [ ] User-friendly error messages

---

### Phase 10: Deployment & DevOps (Week 14)
**Priority: HIGH**

1. **Database Setup** (1 day)
   - [ ] Production database provisioning
   - [ ] Run migrations
   - [ ] Seed initial data
   - [ ] Backup strategy

2. **Deployment** (2 days)
   - [ ] Vercel deployment configuration
   - [ ] Environment variables setup
   - [ ] Domain configuration
   - [ ] SSL certificates
   - [ ] CDN setup

3. **Monitoring** (1 day)
   - [ ] Error tracking (Sentry)
   - [ ] Analytics (Vercel Analytics)
   - [ ] Performance monitoring
   - [ ] Uptime monitoring

4. **CI/CD** (1 day)
   - [ ] GitHub Actions workflows
   - [ ] Automated testing
   - [ ] Automated deployment
   - [ ] Preview deployments

---

## 📊 Progress Tracking

### Overall Progress: 40% Complete

| Phase | Status | Progress |
|-------|--------|----------|
| Foundation | ✅ Complete | 100% |
| UI Components | 🚧 In Progress | 10% |
| Authentication | ⏳ Not Started | 0% |
| Cube Management | ⏳ Not Started | 0% |
| Recommendations | ⏳ Not Started | 0% |
| Draft System | ⏳ Not Started | 0% |
| Community | ⏳ Not Started | 0% |
| Advanced Features | ⏳ Not Started | 0% |
| Testing | ⏳ Not Started | 0% |
| Deployment | ⏳ Not Started | 0% |

---

## 🎯 Next Immediate Steps

1. **Complete UI Component Library** (shadcn/ui components)
2. **Build Authentication Pages** (signin, verify OTP)
3. **Create Cube Management Pages** (list, create, edit)
4. **Implement Draft System** (browse, join, draft interface)
5. **Add Community Features** (discovery, primers, inspiration)

---

## 📝 Notes

- **Database migrations** need to be run before first use: `npx prisma migrate dev`
- **Dependencies** need to be installed: `npm install`
- **Environment variables** must be configured before running
- **Redis** instance required for caching
- **Email/SMS** services needed for OTP authentication

---

## 🚀 Quick Start for Development

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your values

# Run database migrations
npx prisma migrate dev

# Generate Prisma Client
npx prisma generate

# Start development server
npm run dev
```

---

## 📚 Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [tRPC Documentation](https://trpc.io/docs)
- [Prisma Documentation](https://www.prisma.io/docs)
- [shadcn/ui Components](https://ui.shadcn.com)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Scryfall API](https://scryfall.com/docs/api)