# MTG Cube Recommendation Platform - Specification-Driven Development Document

**Version:** 1.0  
**Date:** June 3, 2026  
**Status:** Draft  
**Reference:** [Spec-driven Development with Gen AI](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Vision](#2-product-vision)
3. [Goals and Non-Goals](#3-goals-and-non-goals)
4. [User Personas](#4-user-personas)
   - Persona 1: The Competitive Curator
   - Persona 2: The Casual Designer
   - Persona 3: The Theme Specialist
   - Persona 4: The Data Analyst
   - **Persona 5: The Active Drafter (Non-Designer)** - Updated
   - **Persona 6: The Cube Explorer (Inspiration Seeker)** - Updated
5. [User Stories](#5-user-stories)
   - Epic 1: Cube Management
   - Epic 2: Recommendations
   - Epic 3: Draft Simulation
   - Epic 4: Analytics
   - Epic 5: Community Features
   - **Epic 6: Draft Participation (US-6.1 through US-6.10)** - 4 new stories added
   - **Epic 7: Cube Discovery & Inspiration (US-7.1 through US-7.12)** - 6 new stories added
6. [Functional Requirements](#6-functional-requirements)
7. [Non-Functional Requirements](#7-non-functional-requirements)
8. [System Architecture](#8-system-architecture)
9. [Data Models](#9-data-models)
10. [API Specification](#10-api-specification)
11. [External API Integration](#11-external-api-integration)
12. [Caching Strategy](#12-caching-strategy)
13. [Frontend Architecture](#13-frontend-architecture)
14. [Recommendation Engine](#14-recommendation-engine)
15. [Draft Simulator](#15-draft-simulator)
16. [Analytics System](#16-analytics-system)
17. [Security Considerations](#17-security-considerations)
18. [Accessibility Requirements](#18-accessibility-requirements)
19. [Testing Strategy](#19-testing-strategy)
20. [Deployment Strategy](#20-deployment-strategy)
21. [Success Metrics](#21-success-metrics)
22. [Appendices](#22-appendices)

---

## 1. Executive Summary

This document specifies a comprehensive Magic: The Gathering cube recommendation platform inspired by EDHREC but focused on cube design, tuning, playtesting, and recommendation workflows. The platform will help cube designers make data-driven decisions about card selection, archetype support, and cube balance through intelligent recommendations, draft simulation, and community-driven analytics.

### Key Features

- **Cube Management**: Create, organize, and maintain cube lists with mainboard, maybeboard, and basics through intuitive UI
- **Intelligent Recommendations**: AI-powered suggestions for card additions, cuts, and swaps based on cube goals
- **Draft Simulation**: Practice drafting and analyze draft patterns
- **Analytics Dashboard**: Comprehensive statistics on card performance, archetypes, and balance
- **Community Features**: Share cubes, primers, and playtest reports
- **Integration**: Seamless connection with Scryfall and magicthegathering.io for card data

### Technology Stack

- **Frontend**: Next.js 14+ (App Router), React 18+, TypeScript
- **Styling**: Tailwind CSS, shadcn/ui components
- **State Management**: React Query (TanStack Query), Zustand
- **Backend**: Next.js API Routes, tRPC
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis for API response caching
- **Authentication**: NextAuth.js
- **Deployment**: Vercel (frontend), Railway/Render (database)

---

## 2. Product Vision

### Vision Statement

To become the definitive platform for Magic: The Gathering cube designers, providing data-driven insights and intelligent recommendations that help creators build, tune, and maintain exceptional draft environments.

### Problem Statement

Cube designers currently face several challenges:

1. **Information Overload**: Thousands of cards to consider with limited guidance
2. **Balancing Difficulty**: Hard to maintain color balance, curve, and archetype support
3. **Isolated Decisions**: Limited access to aggregate data on card performance
4. **Testing Overhead**: Difficult to validate changes without extensive playtesting
5. **Fragmented Tools**: Data scattered across multiple platforms (Scryfall, CubeCobra, EDHREC)

### Solution Overview

A unified platform that:

- Aggregates cube data from the community to provide statistical insights
- Offers intelligent recommendations based on cube goals and constraints
- Simulates draft environments to validate design decisions
- Tracks performance metrics across multiple playtests
- Integrates seamlessly with existing MTG data sources

---

## 3. Goals and Non-Goals

### Goals

#### Primary Goals

1. **Intelligent Recommendations**: Provide actionable, context-aware card suggestions
2. **Draft Simulation**: Enable realistic draft practice and analysis
3. **Performance Analytics**: Track and visualize card and archetype performance
4. **Community Building**: Foster knowledge sharing through primers and reports
5. **Data Integration**: Seamlessly connect with major MTG data sources

#### Secondary Goals

1. **Mobile Responsiveness**: Full functionality on mobile devices
2. **Accessibility**: WCAG 2.1 AA compliance
3. **Performance**: Sub-second page loads, instant search
4. **Scalability**: Support 100k+ users and 1M+ cubes
5. **Extensibility**: Plugin architecture for community contributions

### Non-Goals

#### Explicit Non-Goals

1. **Deck Building**: Not a general deck builder (focus on cube design)
2. **Trading Platform**: No marketplace or trading features
3. **Tournament Organization**: No event management or pairings
4. **Card Pricing**: No real-time price tracking (link to external sources)
5. **Social Network**: Not a general MTG social platform
6. **Rules Engine**: No automated rules enforcement or gameplay
7. **Collection Management**: Not a personal collection tracker

#### Out of Scope (Future Consideration)

1. Advanced AI-powered draft bots with learning
2. Video content hosting and streaming
3. Mobile native applications
4. Real-time multiplayer draft lobbies
5. Cube marketplace or rental system

---

## 4. User Personas

### Persona 1: The Competitive Curator

**Name**: Alex Chen  
**Age**: 28  
**Experience**: 8 years cubing, competitive player  
**Cube Type**: Powered Vintage Cube (540 cards)

**Goals**:

- Maintain a high-power, balanced cube
- Stay current with new set releases
- Optimize archetype support and color balance
- Track performance metrics rigorously

**Pain Points**:

- Difficult to evaluate new cards objectively
- Time-consuming to analyze draft data
- Hard to identify underperforming cards
- Wants data-driven decision making

**Technical Proficiency**: High  
**Usage Pattern**: Daily, 30-60 minutes  
**Key Features**: Recommendations, Analytics, Draft Simulator

---

### Persona 2: The Casual Designer

**Name**: Jordan Martinez  
**Age**: 35  
**Experience**: 3 years cubing, casual player  
**Cube Type**: Unpowered Legacy Cube (360 cards)

**Goals**:

- Create fun, interactive draft experiences
- Support multiple viable archetypes
- Stay within budget constraints
- Learn from experienced designers

**Pain Points**:

- Overwhelmed by card choices
- Unsure about proper color balance
- Lacks playtesting group
- Needs guidance on cube construction

**Technical Proficiency**: Medium  
**Usage Pattern**: Weekly, 1-2 hours  
**Key Features**: Recommendations, Primers, Sample Packs

---

### Persona 3: The Theme Specialist

**Name**: Sam Patel  
**Age**: 42  
**Experience**: 10 years cubing, theme enthusiast  
**Cube Type**: Peasant Graveyard Cube (450 cards)

**Goals**:

- Build cohesive thematic experiences
- Discover synergistic card packages
- Document design philosophy
- Share knowledge with community

**Pain Points**:

- Hard to find niche card interactions
- Limited resources for theme-specific advice
- Wants to showcase unique designs
- Needs better search and filtering

**Technical Proficiency**: Medium-High  
**Usage Pattern**: 2-3 times per week, 1-2 hours  
**Key Features**: Smart Search, Packages, Blog/Primer

---

### Persona 4: The Data Analyst

**Name**: Riley Thompson
**Age**: 31
**Experience**: 5 years cubing, data scientist
**Cube Type**: Modern Cube (540 cards)

**Goals**:

- Analyze draft patterns and trends
- Optimize cube mathematically
- Track win rates and performance
- Export data for custom analysis

**Pain Points**:

- Limited access to aggregate data
- Wants more detailed statistics
- Needs API access for custom tools
- Desires advanced filtering options

**Technical Proficiency**: Very High
**Usage Pattern**: Daily, 1-3 hours
**Key Features**: Analytics, API, Export Tools

---

### Persona 5: The Active Drafter (Non-Designer)

**Name**: Taylor Kim
**Age**: 26
**Experience**: 4 years playing Magic, 1 year drafting cubes
**Cube Ownership**: None (participates in friends' cubes as one of 8 players)
**Role**: Draft Participant ONLY - does NOT design or maintain cubes

**Background**:
Taylor discovered cube drafting through friends and immediately fell in love with the format. They have no interest in designing their own cube - they simply enjoy the drafting experience and gameplay. Taylor participates in 2-3 draft sessions per week across different playgroups and online communities, always as one of the 7 other players (not the cube owner). They treat cube drafting like a competitive sport, focusing on improving their draft skills, win rates, and understanding of different archetypes.

**Goals**:

- Find and join interesting cube draft sessions (as a participant, not organizer)
- Track personal draft performance and improvement across all cubes
- Build a collection of favorite drafted decks for reference and sharing
- Learn draft strategies for different cube archetypes and power levels
- Connect with cube communities and playgroups to find more draft opportunities
- Improve win rate and become known as a skilled drafter
- Understand which strategies work best for their playstyle

**Pain Points**:

- Hard to find available draft sessions that fit their schedule
- No way to track personal draft statistics across different cubes and platforms
- Difficult to review past draft decisions and learn from mistakes
- Limited visibility into upcoming draft opportunities
- Can't easily share drafted decks with friends or get feedback
- No way to compare their performance against other drafters
- Difficult to identify which cube types or archetypes they excel at
- Can't save or bookmark cubes they want to draft again

**Technical Proficiency**: Medium
**Usage Pattern**: 2-3 times per week, 30-60 minutes per session
**Key Features**: Draft Browser, Draft History, Performance Tracking, Deck Builder, Win Rate Analytics, Draft Session Notifications

**Key Distinction**: Taylor is purely a draft participant. They never create, modify, or maintain cubes. They are always one of the 7 other players joining someone else's cube draft, not the cube owner/designer.

---

### Persona 6: The Cube Explorer (Inspiration Seeker)

**Name**: Morgan Lee
**Age**: 29
**Experience**: 6 years playing Magic, curious about cube format
**Cube Ownership**: None (actively researching to build their first cube)
**Role**: Prospective Cube Designer - browsing for ideas and inspiration

**Background**:
Morgan has been playing Magic for years and recently became fascinated with the cube format after participating in a few draft sessions. They're seriously considering building their own cube but feel overwhelmed by the possibilities. Morgan spends time browsing different cubes online, reading primers, and saving interesting card choices and synergies. They're in the research and inspiration-gathering phase, trying to figure out what type of cube would fit their playgroup and personal preferences. Morgan wants to learn from experienced designers before committing to building their own cube.

**Goals**:

- Learn about different cube formats, philosophies, and design approaches
- Explore interesting card choices, synergies, and packages across various cubes
- Understand what makes a good cube and common design principles
- Get inspired by creative cube designs and unique themes
- Decide what type of cube to build (power level, theme, size, etc.)
- Save and organize ideas for their future cube (inspiration board)
- Read beginner-friendly primers and guides from experienced designers
- Compare different approaches to similar themes or archetypes
- Understand the reasoning behind specific card inclusions and exclusions

**Pain Points**:

- Overwhelmed by the variety of cube types and design philosophies
- Doesn't know where to start or what questions to ask
- Hard to understand design decisions without context or explanation
- Can't easily compare different approaches to similar themes
- Needs beginner-friendly explanations, not just card lists
- Difficult to save and organize interesting ideas from multiple cubes
- No way to see "why" certain cards are included beyond just the list
- Can't easily filter cubes by characteristics they're interested in
- Wants to see real playtest feedback, not just theory

**Technical Proficiency**: Medium
**Usage Pattern**: Weekly, 20-40 minutes (browsing and research sessions)
**Key Features**: Cube Discovery, Primers, Featured Cubes, Educational Content, Inspiration Boards, Comparison Tools, Beginner Guides

**Key Distinction**: Morgan is NOT yet a cube designer but is actively researching to become one. They're in the inspiration and learning phase, casually browsing others' cubes to gather ideas, understand design principles, and figure out what type of cube they want to create. They need educational content and the ability to save ideas for future reference.

---

## 5. User Stories

### Epic 1: Cube Management

#### US-1.1: Organize Cube Sections

**As a** cube designer
**I want to** organize my cube into custom sections and categories
**So that** I can view and manage cards by color, type, or theme

**Acceptance Criteria**:

- Create custom categories (e.g., "Removal", "Ramp", "Finishers")
- Drag-and-drop cards between categories
- Filter and sort within categories
- Save category preferences per cube
- Export with category information
- Quick categorization with suggested category templates (e.g., "By Color", "By Card Type", "By Archetype")
- Personalize category views with custom colors and icons
- Auto-categorize cards based on card properties (color, type, CMC)

---

#### US-1.2: Manage Maybeboard

**As a** cube designer  
**I want to** maintain a maybeboard of cards under consideration  
**So that** I can track potential additions and compare options

**Acceptance Criteria**:

- Add cards to maybeboard with notes
- Compare maybeboard cards side-by-side
- Move cards between mainboard and maybeboard
- Track history of maybeboard changes
- Filter maybeboard by criteria

---

### Epic 2: Recommendations

#### US-2.1: Get Card Recommendations

**As a** cube designer  
**I want to** receive personalized card recommendations  
**So that** I can discover cards that fit my cube's goals

**Acceptance Criteria**:

- Recommendations based on cube composition
- Filter by budget, power level, and format
- Explain reasoning for each recommendation
- Show similar cubes using recommended cards
- Save recommendations for later review

---

#### US-2.2: Identify Cuts

**As a** cube designer  
**I want to** identify underperforming cards in my cube  
**So that** I can make informed decisions about what to remove

**Acceptance Criteria**:

- Highlight cards with low pick rates
- Show cards with poor win rates
- Identify redundant effects
- Compare to similar cubes
- Suggest replacement options

---

#### US-2.3: Optimize Mana Base

**As a** cube designer  
**I want to** receive recommendations for mana fixing  
**So that** I can ensure proper color balance and support

**Acceptance Criteria**:

- Analyze current mana fixing distribution
- Recommend lands by color pair
- Consider cube size and format
- Suggest utility lands
- Show impact on color balance

---

### Epic 3: Draft Simulation

#### US-3.1: Practice Draft

**As a** cube designer  
**I want to** practice drafting my cube against AI opponents  
**So that** I can test the draft environment without a full pod

**Acceptance Criteria**:

- 8-player draft simulation
- Configurable AI difficulty
- Save draft results
- Review draft picks
- Export drafted decks

---

#### US-3.2: Generate Sample Packs

**As a** cube designer  
**I want to** generate random sample packs from my cube  
**So that** I can quickly evaluate pack quality and variety

**Acceptance Criteria**:

- Generate packs with proper rarity distribution
- Show multiple packs simultaneously
- Regenerate with one click
- Analyze pack power level
- Share pack screenshots

---

#### US-3.3: Analyze Draft Data

**As a** cube designer  
**I want to** view analytics from draft simulations  
**So that** I can identify patterns and balance issues

**Acceptance Criteria**:

- Track card pick rates
- Show color pair frequency
- Identify wheel cards
- Display archetype success rates
- Export draft data

---

### Epic 4: Analytics

#### US-4.1: View Cube Statistics

**As a** cube designer  
**I want to** see comprehensive statistics about my cube  
**So that** I can understand its composition and balance

**Acceptance Criteria**:

- Color distribution charts
- Mana curve visualization
- Card type breakdown
- Average CMC by color
- Rarity distribution

---

#### US-4.2: Track Performance Metrics

**As a** cube designer  
**I want to** track card performance across playtests  
**So that** I can make data-driven tuning decisions

**Acceptance Criteria**:

- Record draft pick rates
- Track win rates by card
- Monitor archetype performance
- Compare across time periods
- Export performance data

---

#### US-4.3: Compare to Similar Cubes

**As a** cube designer  
**I want to** compare my cube to similar cubes  
**So that** I can learn from successful designs

**Acceptance Criteria**:

- Find cubes with similar goals
- Compare card overlap
- Show unique cards in each cube
- Highlight popular additions
- View similarity score

---

### Epic 5: Community Features

#### US-5.1: Write Cube Primer

**As a** cube designer  
**I want to** write a detailed primer explaining my cube's design  
**So that** I can share my philosophy and help others learn

**Acceptance Criteria**:

- Rich text editor with markdown support
- Embed card images and links
- Organize into sections
- Version history
- Public/private visibility

---

#### US-5.2: Share Playtest Reports

**As a** cube designer  
**I want to** publish playtest reports with draft results  
**So that** I can document changes and share experiences

**Acceptance Criteria**:

- Record draft participants and decks
- Add commentary and notes
- Include match results
- Link to cube version
- Tag relevant cards

---

#### US-5.3: Discover Cubes

**As a** cube enthusiast
**I want to** discover interesting cubes by theme, power level, or format
**So that** I can find inspiration and new ideas

**Acceptance Criteria**:

- Search by multiple criteria
- Filter by tags and categories
- Sort by popularity or recency
- View featured cubes
- Save favorites

---

### Epic 6: Draft Participation

#### US-6.1: Browse Available Drafts

**As an** active drafter
**I want to** browse and filter available draft sessions
**So that** I can find drafts that match my schedule and interests

**Acceptance Criteria**:

- View list of public/open draft sessions
- Filter by cube type, power level, and format
- See draft start time and player count
- View cube details before joining
- Bookmark interesting drafts for later

---

#### US-6.2: Join Draft Session

**As an** active drafter
**I want to** join a draft session with a simple click
**So that** I can quickly participate without complex setup

**Acceptance Criteria**:

- One-click join for public drafts
- Accept invitations for private drafts
- See current player roster
- Receive notifications when draft starts
- Option to leave before draft begins

---

#### US-6.3: Track Draft History

**As an** active drafter
**I want to** view my complete draft history across all cubes
**So that** I can review past drafts and track my progress

**Acceptance Criteria**:

- List all completed drafts chronologically
- View drafted decks with full card lists
- See draft date, cube name, and final record
- Filter by cube, date range, or archetype
- Export draft history data

---

#### US-6.4: Analyze Personal Performance

**As an** active drafter
**I want to** see statistics about my drafting patterns
**So that** I can identify strengths and areas for improvement

**Acceptance Criteria**:

- View win rate by color combination
- See most/least drafted cards
- Track archetype success rates
- Compare performance across different cubes
- Visualize improvement over time

---

#### US-6.5: Save Favorite Decks

**As an** active drafter
**I want to** save and organize my favorite drafted decks
**So that** I can reference successful builds and share them

**Acceptance Criteria**:

- Mark decks as favorites
- Add personal notes to saved decks
- Organize into collections
- Share deck links with others
- Export deck lists in multiple formats

---

#### US-6.6: Review Draft Picks

**As an** active drafter
**I want to** review my pick-by-pick decisions after a draft
**So that** I can learn from my choices and improve

**Acceptance Criteria**:

- View each pack and the card picked
- See what other cards were available
- Add notes about key decisions
- Compare picks to AI recommendations
- Share interesting draft moments

---

#### US-6.7: Compare Performance Across Cubes

**As an** active drafter (Taylor)
**I want to** compare my performance across different cubes and formats
**So that** I can identify which cube types and power levels I excel at

**Acceptance Criteria**:

- View win rate by cube type (Vintage, Legacy, Modern, Peasant, etc.)
- See performance metrics by power level
- Compare stats across different cube sizes (360, 450, 540, etc.)
- Filter by date range to track improvement over time
- View archetype success rate across different cubes
- Identify which cube designers' cubes I perform best in

---

#### US-6.8: Receive Draft Session Notifications

**As an** active drafter (Taylor)
**I want to** receive notifications when new draft sessions are available
**So that** I don't miss opportunities to draft cubes I'm interested in

**Acceptance Criteria**:

- Set preferences for cube types and power levels
- Receive notifications for matching draft sessions
- Option for email, SMS, or in-app notifications
- Snooze notifications during specific times
- Quick join from notification
- See estimated start time for upcoming drafts

---

#### US-6.9: Bookmark Favorite Cubes

**As an** active drafter (Taylor)
**I want to** bookmark cubes I enjoy drafting
**So that** I can easily find them again and get notified of new sessions

**Acceptance Criteria**:

- Add cubes to favorites/bookmarks
- Organize bookmarks with custom tags or categories
- Receive notifications when bookmarked cubes have new draft sessions
- View my complete draft history for each bookmarked cube
- See when bookmarked cubes are updated or modified
- Quick access to bookmarked cubes from profile

---

#### US-6.10: View Drafter Leaderboards

**As an** active drafter (Taylor)
**I want to** see how I rank against other drafters
**So that** I can gauge my skill level and stay motivated to improve

**Acceptance Criteria**:

- View leaderboards by win rate, total drafts, or other metrics
- Filter leaderboards by cube type or time period
- See my current ranking and percentile
- View top drafters' profiles and public stats
- Compare my stats to specific players
- See leaderboards for specific cubes or cube designers

---

### Epic 7: Cube Discovery & Inspiration

#### US-7.1: Explore Featured Cubes

**As a** cube explorer (Morgan)
**I want to** discover curated and featured cubes
**So that** I can see high-quality examples of different cube types

**Acceptance Criteria**:

- View featured cubes on homepage
- See cubes organized by category (Vintage, Modern, Theme, etc.)
- Read brief descriptions of each cube's focus
- Filter featured cubes by power level
- Access detailed cube information

---

#### US-7.2: Read Beginner-Friendly Primers

**As a** cube explorer (Morgan)
**I want to** read accessible primers that explain cube concepts
**So that** I can learn about the format without feeling overwhelmed

**Acceptance Criteria**:

- Browse primers tagged as "beginner-friendly"
- See glossary of cube terminology
- View example card choices with explanations
- Access step-by-step cube building guides
- Find answers to common questions

---

#### US-7.3: Compare Cube Approaches

**As a** cube explorer (Morgan)
**I want to** compare different cubes side-by-side
**So that** I can understand different design philosophies

**Acceptance Criteria**:

- Select multiple cubes for comparison
- View card overlap and unique choices
- See statistical differences (curve, colors, types)
- Read designer commentary on differences
- Save comparisons for later reference

---

#### US-7.4: Browse by Theme

**As a** cube explorer (Morgan)
**I want to** explore cubes organized by theme or mechanic
**So that** I can find designs that match my interests

**Acceptance Criteria**:

- Filter cubes by theme tags (Graveyard, Artifacts, Tribal, etc.)
- View theme-specific card packages
- See how themes are supported across colors
- Read about theme implementation strategies
- Discover related themes

---

#### US-7.5: View Cube Showcases

**As a** cube explorer (Morgan)
**I want to** watch or read cube showcases and highlights
**So that** I can see cubes in action and understand their appeal

**Acceptance Criteria**:

- View featured draft highlights
- Read playtest reports with commentary
- See example drafted decks
- Watch draft videos (if available)
- Access designer interviews

---

#### US-7.6: Create Inspiration Board

**As a** cube explorer (Morgan)
**I want to** save interesting cards and ideas to a personal board
**So that** I can collect inspiration for a potential future cube

**Acceptance Criteria**:

- Pin cards from any cube to personal board
- Add notes about why cards are interesting
- Organize by color, theme, or category
- Share inspiration board with others
- Export as a starting point for cube building

---

#### US-7.7: Understand Card Inclusion Reasoning

**As a** cube explorer (Morgan)
**I want to** understand why specific cards are included in cubes
**So that** I can learn design principles and make informed choices for my own cube

**Acceptance Criteria**:

- View designer notes on specific card inclusions
- See which archetypes or synergies a card supports
- Read explanations for unusual or surprising card choices
- View card performance data in that specific cube
- See alternative cards that were considered
- Access related primer sections explaining the card's role

---

#### US-7.8: Filter Cubes by Characteristics

**As a** cube explorer (Morgan)
**I want to** filter and search cubes by specific characteristics
**So that** I can find cubes that match what I'm interested in building

**Acceptance Criteria**:

- Filter by power level (Vintage, Legacy, Modern, Peasant, Pauper, etc.)
- Filter by cube size (360, 450, 540, etc.)
- Filter by theme (tribal, graveyard, artifacts, etc.)
- Filter by design philosophy (singleton, duplicates allowed, etc.)
- Search by specific cards or archetypes included
- Sort by popularity, rating, or recent updates

---

#### US-7.9: View Playtest Feedback and Results

**As a** cube explorer (Morgan)
**I want to** read real playtest feedback from cube drafts
**So that** I can understand how design decisions play out in practice

**Acceptance Criteria**:

- View playtest reports for cubes I'm interested in
- See which archetypes performed well or poorly
- Read player feedback on specific cards or strategies
- View draft data showing pick rates and win rates
- See designer responses to playtest feedback
- Filter playtest reports by date or cube version

---

#### US-7.10: Follow Cube Design Journeys

**As a** cube explorer (Morgan)
**I want to** follow the evolution of cubes over time
**So that** I can learn from the iterative design process

**Acceptance Criteria**:

- View cube changelog with explanations for changes
- See before/after comparisons of cube updates
- Read designer commentary on why changes were made
- Track specific cards' journey in and out of the cube
- View version history with dates
- Subscribe to updates for cubes I'm following

---

#### US-7.11: Access Beginner Cube Building Guides

**As a** cube explorer (Morgan)
**I want to** access step-by-step guides for building my first cube
**So that** I can start my cube design journey with confidence

**Acceptance Criteria**:

- Browse beginner-friendly cube building tutorials
- Access glossary of cube terminology
- View recommended starting points for different cube types
- See common mistakes and how to avoid them
- Access budget-friendly cube building guides
- Find answers to frequently asked questions
- View example starter cube lists with explanations

---

#### US-7.12: Compare Similar Cubes Side-by-Side

**As a** cube explorer (Morgan)
**I want to** compare multiple cubes with similar themes side-by-side
**So that** I can understand different approaches to the same concept

**Acceptance Criteria**:

- Select 2-3 cubes for side-by-side comparison
- View card overlap and unique cards
- Compare archetype support across cubes
- See different mana curve distributions
- Read designer notes explaining their approach
- View performance metrics for each cube
- Export comparison data for reference

---

## 6. Functional Requirements

### 6.1 Cube Management

#### FR-1.1: Cube Creation

- **FR-1.1.1**: System shall support manual cube creation with name, description, and settings
- **FR-1.1.2**: System shall support bulk card addition via text list
- **FR-1.1.3**: System shall auto-complete card names during manual entry
- **FR-1.1.4**: System shall detect and warn about duplicate cards
- **FR-1.1.5**: System shall validate card data and report errors
- **FR-1.1.6**: System shall parse mainboard, maybeboard, and basic lands separately
- **FR-1.1.7**: System shall create cubes through intuitive UI wizard
- **FR-1.1.8**: System shall provide card search and selection interface
- **FR-1.1.9**: System shall support adding cards one at a time or in bulk
- **FR-1.1.10**: System shall save draft cubes for later completion

#### FR-1.2: Cube Organization

- **FR-1.2.1**: System shall organize cards by color (WUBRG, multicolor, colorless)
- **FR-1.2.2**: System shall organize cards by type (creature, instant, sorcery, etc.)
- **FR-1.2.3**: System shall support custom categories and tags
- **FR-1.2.4**: System shall allow drag-and-drop card organization
- **FR-1.2.5**: System shall support multiple view modes (grid, list, table)
- **FR-1.2.6**: System shall filter cards by multiple criteria simultaneously
- **FR-1.2.7**: System shall sort cards by name, CMC, color, type, or custom order
- **FR-1.2.8**: System shall display card images with hover preview
- **FR-1.2.9**: System shall show card details in modal or side panel
- **FR-1.2.10**: System shall support mass card operations (tag, move, delete)

#### FR-1.3: Maybeboard Management

- **FR-1.3.1**: System shall maintain separate maybeboard for each cube
- **FR-1.3.2**: System shall allow adding cards to maybeboard with notes
- **FR-1.3.3**: System shall support moving cards between mainboard and maybeboard
- **FR-1.3.4**: System shall track maybeboard change history
- **FR-1.3.5**: System shall compare maybeboard cards side-by-side
- **FR-1.3.6**: System shall filter and search maybeboard independently
- **FR-1.3.7**: System shall show recommendations for maybeboard cards
- **FR-1.3.8**: System shall export maybeboard separately or combined
- **FR-1.3.9**: System shall set priority levels for maybeboard cards
- **FR-1.3.10**: System shall archive removed cards with removal reason

#### FR-1.4: Cube Settings

- **FR-1.4.1**: System shall configure cube size (360, 450, 540, 720, custom)
- **FR-1.4.2**: System shall set cube format (Vintage, Legacy, Modern, Peasant, Pauper, custom)
- **FR-1.4.3**: System shall define power level (Powered, Unpowered, Budget)
- **FR-1.4.4**: System shall specify singleton rules (strict, relaxed, none)
- **FR-1.4.5**: System shall set budget constraints per card or total
- **FR-1.4.6**: System shall define supported archetypes and themes
- **FR-1.4.7**: System shall configure basic land counts
- **FR-1.4.8**: System shall set visibility (public, unlisted, private)
- **FR-1.4.9**: System shall enable/disable community features
- **FR-1.4.10**: System shall configure draft settings (pack size, number of packs)

---

### 6.2 Card Search and Discovery

#### FR-2.1: Smart Search

- **FR-2.1.1**: System shall support full-text search across card names
- **FR-2.1.2**: System shall search by oracle text and rules text
- **FR-2.1.3**: System shall filter by color identity
- **FR-2.1.4**: System shall filter by mana cost and CMC
- **FR-2.1.5**: System shall filter by card type and subtype
- **FR-2.1.6**: System shall filter by rarity
- **FR-2.1.7**: System shall filter by set and legality
- **FR-2.1.8**: System shall support advanced filter syntax (CubeCobra-style)
- **FR-2.1.9**: System shall save and name custom searches
- **FR-2.1.10**: System shall suggest search refinements

#### FR-2.2: Card Details

- **FR-2.2.1**: System shall display high-resolution card images
- **FR-2.2.2**: System shall show all printings and versions
- **FR-2.2.3**: System shall display oracle text and rulings
- **FR-2.2.4**: System shall show price information (link to external)
- **FR-2.2.5**: System shall display legality by format
- **FR-2.2.6**: System shall show cube inclusion statistics
- **FR-2.2.7**: System shall display related cards and combos
- **FR-2.2.8**: System shall show card performance metrics
- **FR-2.2.9**: System shall link to external resources (Scryfall, EDHREC)
- **FR-2.2.10**: System shall support card comparison view

#### FR-2.3: Card Packages

- **FR-2.3.1**: System shall define synergistic card packages
- **FR-2.3.2**: System shall browse packages by theme or archetype
- **FR-2.3.3**: System shall show package popularity and usage
- **FR-2.3.4**: System shall add entire packages to cube or maybeboard
- **FR-2.3.5**: System shall create custom packages
- **FR-2.3.6**: System shall share packages with community
- **FR-2.3.7**: System shall rate and review packages
- **FR-2.3.8**: System shall suggest packages for cube
- **FR-2.3.9**: System shall track package performance
- **FR-2.3.10**: System shall export packages as lists

---

### 6.3 Recommendations Engine

#### FR-3.1: Card Recommendations

- **FR-3.1.1**: System shall generate personalized card recommendations
- **FR-3.1.2**: System shall explain reasoning for each recommendation
- **FR-3.1.3**: System shall filter recommendations by budget
- **FR-3.1.4**: System shall filter recommendations by power level
- **FR-3.1.5**: System shall filter recommendations by format legality
- **FR-3.1.6**: System shall prioritize recommendations by relevance
- **FR-3.1.7**: System shall show similar cubes using recommended cards
- **FR-3.1.8**: System shall compare recommended cards to current cards
- **FR-3.1.9**: System shall save recommendations for later review
- **FR-3.1.10**: System shall track recommendation acceptance rate

#### FR-3.2: Cut Recommendations

- **FR-3.2.1**: System shall identify underperforming cards
- **FR-3.2.2**: System shall highlight cards with low pick rates
- **FR-3.2.3**: System shall show cards with poor win rates
- **FR-3.2.4**: System shall identify redundant effects
- **FR-3.2.5**: System shall suggest replacement options for cuts
- **FR-3.2.6**: System shall explain why cards are underperforming
- **FR-3.2.7**: System shall compare to similar cubes
- **FR-3.2.8**: System shall consider cube goals in recommendations
- **FR-3.2.9**: System shall allow dismissing recommendations
- **FR-3.2.10**: System shall track cut recommendation accuracy

#### FR-3.3: Swap Recommendations

- **FR-3.3.1**: System shall suggest card swaps (cut + add)
- **FR-3.3.2**: System shall maintain color balance in swaps
- **FR-3.3.3**: System shall maintain curve balance in swaps
- **FR-3.3.4**: System shall consider archetype support in swaps
- **FR-3.3.5**: System shall show before/after comparison
- **FR-3.3.6**: System shall estimate impact of swaps
- **FR-3.3.7**: System shall batch multiple swaps together
- **FR-3.3.8**: System shall preview swaps before applying
- **FR-3.3.9**: System shall undo swaps with one click
- **FR-3.3.10**: System shall track swap history

#### FR-3.4: Balance Recommendations

- **FR-3.4.1**: System shall analyze color balance
- **FR-3.4.2**: System shall analyze mana curve distribution
- **FR-3.4.3**: System shall analyze archetype support
- **FR-3.4.4**: System shall recommend mana fixing adjustments
- **FR-3.4.5**: System shall suggest creature/spell ratio changes
- **FR-3.4.6**: System shall identify missing card types
- **FR-3.4.7**: System shall recommend removal density
- **FR-3.4.8**: System shall suggest ramp and acceleration
- **FR-3.4.9**: System shall analyze win condition distribution
- **FR-3.4.10**: System shall provide actionable balance improvements

---

### 6.4 Draft Simulation

#### FR-4.1: Practice Draft

- **FR-4.1.1**: System shall simulate 8-player draft pods
- **FR-4.1.2**: System shall generate random packs from cube
- **FR-4.1.3**: System shall implement AI drafters with configurable skill
- **FR-4.1.4**: System shall track all picks in draft
- **FR-4.1.5**: System shall show pack contents and available picks
- **FR-4.1.6**: System shall provide pick suggestions
- **FR-4.1.7**: System shall display drafted cards by color/type
- **FR-4.1.8**: System shall save draft results and decks
- **FR-4.1.9**: System shall allow draft replay and review
- **FR-4.1.10**: System shall export drafted decks

#### FR-4.2: Sample Packs

- **FR-4.2.1**: System shall generate random sample packs
- **FR-4.2.2**: System shall display multiple packs simultaneously
- **FR-4.2.3**: System shall regenerate packs with one click
- **FR-4.2.4**: System shall analyze pack power level
- **FR-4.2.5**: System shall highlight synergies within packs
- **FR-4.2.6**: System shall show pack rarity distribution
- **FR-4.2.7**: System shall share pack screenshots
- **FR-4.2.8**: System shall save interesting packs
- **FR-4.2.9**: System shall compare packs across versions
- **FR-4.2.10**: System shall generate themed packs

#### FR-4.3: Draft Analysis

- **FR-4.3.1**: System shall track card pick rates
- **FR-4.3.2**: System shall show color pair frequency
- **FR-4.3.3**: System shall identify wheel cards (late picks)
- **FR-4.3.4**: System shall display archetype success rates
- **FR-4.3.5**: System shall show average pick position per card
- **FR-4.3.6**: System shall analyze draft convergence
- **FR-4.3.7**: System shall identify contested cards
- **FR-4.3.8**: System shall show AI drafter preferences
- **FR-4.3.9**: System shall export draft analytics
- **FR-4.3.10**: System shall compare drafts over time

---

### 6.5 Analytics and Reporting

#### FR-5.1: Cube Statistics

- **FR-5.1.1**: System shall display color distribution charts
- **FR-5.1.2**: System shall show mana curve visualization
- **FR-5.1.3**: System shall display card type breakdown
- **FR-5.1.4**: System shall show average CMC by color
- **FR-5.1.5**: System shall display rarity distribution
- **FR-5.1.6**: System shall show creature/non-creature ratio
- **FR-5.1.7**: System shall analyze mana fixing density
- **FR-5.1.8**: System shall display archetype support matrix
- **FR-5.1.9**: System shall show card tag distribution
- **FR-5.1.10**: System shall compare statistics to similar cubes

#### FR-5.2: Performance Metrics

- **FR-5.2.1**: System shall track card pick rates across drafts
- **FR-5.2.2**: System shall track win rates by card
- **FR-5.2.3**: System shall monitor archetype performance
- **FR-5.2.4**: System shall show card performance trends
- **FR-5.2.5**: System shall identify overperforming cards
- **FR-5.2.6**: System shall identify underperforming cards
- **FR-5.2.7**: System shall track color pair win rates
- **FR-5.2.8**: System shall show deck composition statistics
- **FR-5.2.9**: System shall analyze match results
- **FR-5.2.10**: System shall export performance data

#### FR-5.3: Comparison Tools

- **FR-5.3.1**: System shall find similar cubes by composition
- **FR-5.3.2**: System shall compare card overlap between cubes
- **FR-5.3.3**: System shall show unique cards in each cube
- **FR-5.3.4**: System shall highlight popular additions
- **FR-5.3.5**: System shall calculate similarity scores
- **FR-5.3.6**: System shall compare statistics side-by-side
- **FR-5.3.7**: System shall show trending cards in category
- **FR-5.3.8**: System shall compare across time periods
- **FR-5.3.9**: System shall export comparison reports
- **FR-5.3.10**: System shall save comparison configurations

#### FR-5.4: Visualization

- **FR-5.4.1**: System shall display interactive charts and graphs
- **FR-5.4.2**: System shall show mana curve as histogram
- **FR-5.4.3**: System shall display color pie charts
- **FR-5.4.4**: System shall show archetype support heatmap
- **FR-5.4.5**: System shall visualize card relationships
- **FR-5.4.6**: System shall display performance trends over time
- **FR-5.4.7**: System shall show draft pick flow diagrams
- **FR-5.4.8**: System shall export visualizations as images
- **FR-5.4.9**: System shall customize visualization colors and styles
- **FR-5.4.10**: System shall support responsive chart layouts

---

### 6.6 Content and Community

#### FR-6.1: Cube Primer

- **FR-6.1.1**: System shall provide rich text editor for primers
- **FR-6.1.2**: System shall support markdown formatting
- **FR-6.1.3**: System shall embed card images and links
- **FR-6.1.4**: System shall organize primer into sections
- **FR-6.1.5**: System shall maintain version history
- **FR-6.1.6**: System shall set public/private visibility
- **FR-6.1.7**: System shall generate table of contents
- **FR-6.1.8**: System shall preview before publishing
- **FR-6.1.9**: System shall share primer links
- **FR-6.1.10**: System shall track primer views

#### FR-6.2: Blog and Changelog

- **FR-6.2.1**: System shall create blog posts about cube updates
- **FR-6.2.2**: System shall automatically generate changelog entries
- **FR-6.2.3**: System shall tag posts by category
- **FR-6.2.4**: System shall show chronological post history
- **FR-6.2.5**: System shall embed cards in blog posts
- **FR-6.2.6**: System shall support comments on posts
- **FR-6.2.7**: System shall share posts on social media
- **FR-6.2.8**: System shall subscribe to cube updates
- **FR-6.2.9**: System shall export blog as RSS feed
- **FR-6.2.10**: System shall archive old posts

#### FR-6.3: Playtest Reports

- **FR-6.3.1**: System shall create playtest report templates
- **FR-6.3.2**: System shall record draft participants and decks
- **FR-6.3.3**: System shall add commentary and notes
- **FR-6.3.4**: System shall include match results
- **FR-6.3.5**: System shall link to cube version
- **FR-6.3.6**: System shall tag relevant cards
- **FR-6.3.7**: System shall rate draft experience
- **FR-6.3.8**: System shall share reports publicly
- **FR-6.3.9**: System shall aggregate report data
- **FR-6.3.10**: System shall export reports as PDF

#### FR-6.4: Discovery and Search

- **FR-6.4.1**: System shall search cubes by name and description
- **FR-6.4.2**: System shall filter by format and power level
- **FR-6.4.3**: System shall filter by size and tags
- **FR-6.4.4**: System shall sort by popularity or recency
- **FR-6.4.5**: System shall show featured cubes
- **FR-6.4.6**: System shall save favorite cubes
- **FR-6.4.7**: System shall follow cube updates
- **FR-6.4.8**: System shall recommend similar cubes
- **FR-6.4.9**: System shall browse by category
- **FR-6.4.10**: System shall share cube links

---

### 6.7 User Management

#### FR-7.1: Authentication

- **FR-7.1.1**: System shall support passwordless authentication via email
- **FR-7.1.2**: System shall support passwordless authentication via phone number (SMS)
- **FR-7.1.3**: System shall send temporary one-time passwords (OTP) for login
- **FR-7.1.4**: System shall expire OTPs after 10 minutes
- **FR-7.1.5**: System shall implement rate limiting on OTP requests
- **FR-7.1.6**: System shall verify email addresses or phone numbers
- **FR-7.1.7**: System shall maintain secure session management
- **FR-7.1.8**: System shall log authentication events
- **FR-7.1.9**: System shall support account deletion
- **FR-7.1.10**: System shall allow users to update contact information

#### FR-7.2: User Profiles

- **FR-7.2.1**: System shall display user profile page
- **FR-7.2.2**: System shall show user's cubes
- **FR-7.2.3**: System shall display user statistics
- **FR-7.2.4**: System shall support profile customization
- **FR-7.2.5**: System shall show user activity feed
- **FR-7.2.6**: System shall display badges and achievements
- **FR-7.2.7**: System shall support bio and links
- **FR-7.2.8**: System shall show follower/following counts
- **FR-7.2.9**: System shall set profile visibility
- **FR-7.2.10**: System shall export user data

#### FR-7.3: Permissions

- **FR-7.3.1**: System shall implement role-based access control
- **FR-7.3.2**: System shall support cube ownership
- **FR-7.3.3**: System shall allow cube collaboration
- **FR-7.3.4**: System shall set granular permissions
- **FR-7.3.5**: System shall support admin roles
- **FR-7.3.6**: System shall audit permission changes
- **FR-7.3.7**: System shall enforce privacy settings
- **FR-7.3.8**: System shall support API key management
- **FR-7.3.9**: System shall implement content moderation
- **FR-7.3.10**: System shall handle permission inheritance

---

## 7. Non-Functional Requirements

### 7.1 Performance

#### NFR-1.1: Response Time

- **NFR-1.1.1**: Page load time shall be under 1 second for cached content
- **NFR-1.1.2**: API response time shall be under 200ms for 95th percentile
- **NFR-1.1.3**: Search results shall appear within 500ms
- **NFR-1.1.4**: Card image loading shall use progressive enhancement
- **NFR-1.1.5**: Draft simulation shall complete within 2 seconds
- **NFR-1.1.6**: Recommendation generation shall complete within 5 seconds
- **NFR-1.1.7**: Analytics calculations shall complete within 3 seconds
- **NFR-1.1.8**: Import operations shall process 540 cards in under 10 seconds
- **NFR-1.1.9**: Export operations shall complete within 5 seconds
- **NFR-1.1.10**: Real-time updates shall propagate within 1 second

#### NFR-1.2: Scalability

- **NFR-1.2.1**: System shall support 100,000 concurrent users
- **NFR-1.2.2**: System shall handle 1,000,000+ cubes
- **NFR-1.2.3**: System shall process 10,000 requests per second
- **NFR-1.2.4**: Database shall scale horizontally
- **NFR-1.2.5**: Cache layer shall support distributed deployment
- **NFR-1.2.6**: API shall support rate limiting per user
- **NFR-1.2.7**: System shall handle traffic spikes (10x normal)
- **NFR-1.2.8**: Background jobs shall process asynchronously
- **NFR-1.2.9**: System shall support multi-region deployment
- **NFR-1.2.10**: System shall auto-scale based on load

#### NFR-1.3: Efficiency

- **NFR-1.3.1**: Bundle size shall be under 200KB (gzipped)
- **NFR-1.3.2**: Images shall be optimized and lazy-loaded
- **NFR-1.3.3**: API responses shall be compressed
- **NFR-1.3.4**: Database queries shall use proper indexing
- **NFR-1.3.5**: Cache hit rate shall exceed 80%
- **NFR-1.3.6**: CDN shall serve static assets
- **NFR-1.3.7**: Code shall be tree-shaken and minified
- **NFR-1.3.8**: Critical CSS shall be inlined
- **NFR-1.3.9**: Fonts shall be subset and preloaded
- **NFR-1.3.10**: Third-party scripts shall load asynchronously

---

### 7.2 Security

#### NFR-2.1: Authentication & Authorization

- **NFR-2.1.1**: Passwords shall be hashed with bcrypt (cost factor 12+)
- **NFR-2.1.2**: Sessions shall expire after 30 days of inactivity
- **NFR-2.1.3**: JWT tokens shall be signed and verified
- **NFR-2.1.4**: OAuth flows shall follow PKCE standard
- **NFR-2.1.5**: API keys shall be securely generated and stored
- **NFR-2.1.6**: Rate limiting shall prevent brute force attacks
- **NFR-2.1.7**: CSRF tokens shall protect state-changing operations
- **NFR-2.1.8**: Permission checks shall occur on every request
- **NFR-2.1.9**: Sensitive operations shall require re-authentication
- **NFR-2.1.10**: Account lockout shall trigger after failed attempts

#### NFR-2.2: Data Protection

- **NFR-2.2.1**: All data in transit shall use TLS 1.3+
- **NFR-2.2.2**: Sensitive data at rest shall be encrypted
- **NFR-2.2.3**: Database connections shall use SSL
- **NFR-2.2.4**: API keys shall be stored in secure vault
- **NFR-2.2.5**: User data shall be anonymized in logs
- **NFR-2.2.6**: PII shall be handled per GDPR requirements
- **NFR-2.2.7**: Backups shall be encrypted
- **NFR-2.2.8**: File uploads shall be scanned for malware
- **NFR-2.2.9**: Input validation shall prevent injection attacks
- **NFR-2.2.10**: Output encoding shall prevent XSS

#### NFR-2.3: Infrastructure Security

- **NFR-2.3.1**: Security headers shall be properly configured
- **NFR-2.3.2**: Dependencies shall be regularly updated
- **NFR-2.3.3**: Vulnerability scanning shall run automatically
- **NFR-2.3.4**: Secrets shall never be committed to version control
- **NFR-2.3.5**: Production environment shall be isolated
- **NFR-2.3.6**: Logging shall capture security events
- **NFR-2.3.7**: Monitoring shall alert on suspicious activity
- **NFR-2.3.8**: Incident response plan shall be documented
- **NFR-2.3.9**: Security audits shall occur quarterly
- **NFR-2.3.10**: Penetration testing shall occur annually

---

### 7.3 Accessibility

#### NFR-3.1: WCAG 2.1 AA Compliance

- **NFR-3.1.1**: All interactive elements shall be keyboard accessible
- **NFR-3.1.2**: Focus indicators shall be clearly visible
- **NFR-3.1.3**: Color contrast shall meet 4.5:1 ratio for text
- **NFR-3.1.4**: Images shall have descriptive alt text
- **NFR-3.1.5**: Forms shall have proper labels and error messages
- **NFR-3.1.6**: Headings shall follow logical hierarchy
- **NFR-3.1.7**: ARIA labels shall be used appropriately
- **NFR-3.1.8**: Skip links shall be provided
- **NFR-3.1.9**: Tables shall have proper headers
- **NFR-3.1.10**: Media shall have captions/transcripts

#### NFR-3.2: Screen Reader Support

- **NFR-3.2.1**: Semantic HTML shall be used throughout
- **NFR-3.2.2**: Dynamic content updates shall be announced
- **NFR-3.2.3**: Modal dialogs shall trap focus
- **NFR-3.2.4**: Navigation shall be consistent across pages
- **NFR-3.2.5**: Error messages shall be associated with inputs
- **NFR-3.2.6**: Loading states shall be announced
- **NFR-3.2.7**: Complex widgets shall follow ARIA patterns
- **NFR-3.2.8**: Page titles shall be descriptive
- **NFR-3.2.9**: Landmarks shall identify page regions
- **NFR-3.2.10**: Screen reader testing shall be performed

#### NFR-3.3: Responsive Design

- **NFR-3.3.1**: Layout shall adapt to viewport sizes 320px-2560px
- **NFR-3.3.2**: Touch targets shall be minimum 44x44px
- **NFR-3.3.3**: Text shall be readable without zooming
- **NFR-3.3.4**: Horizontal scrolling shall be avoided
- **NFR-3.3.5**: Mobile navigation shall be accessible
- **NFR-3.3.6**: Forms shall be mobile-friendly
- **NFR-3.3.7**: Tables shall be responsive or scrollable
- **NFR-3.3.8**: Images shall scale appropriately
- **NFR-3.3.9**: Breakpoints shall follow mobile-first approach
- **NFR-3.3.10**: Testing shall cover multiple devices

---

### 7.4 Reliability

#### NFR-4.1: Availability

- **NFR-4.1.1**: System uptime shall be 99.9% (excluding maintenance)
- **NFR-4.1.2**: Planned maintenance shall be scheduled off-peak
- **NFR-4.1.3**: Maintenance windows shall be announced 48 hours ahead
- **NFR-4.1.4**: Graceful degradation shall handle service failures
- **NFR-4.1.5**: Health checks shall monitor all services
- **NFR-4.1.6**: Automatic failover shall occur within 30 seconds
- **NFR-4.1.7**: Load balancing shall distribute traffic evenly
- **NFR-4.1.8**: Circuit breakers shall prevent cascade failures
- **NFR-4.1.9**: Retry logic shall handle transient failures
- **NFR-4.1.10**: Status page shall show real-time system health

#### NFR-4.2: Data Integrity

- **NFR-4.2.1**: Database transactions shall be ACID compliant
- **NFR-4.2.2**: Data validation shall occur at all layers
- **NFR-4.2.3**: Referential integrity shall be enforced
- **NFR-4.2.4**: Backups shall occur daily
- **NFR-4.2.5**: Backup restoration shall be tested monthly
- **NFR-4.2.6**: Point-in-time recovery shall be supported
- **NFR-4.2.7**: Data migrations shall be reversible
- **NFR-4.2.8**: Audit logs shall track all data changes
- **NFR-4.2.9**: Checksums shall verify data integrity
- **NFR-4.2.10**: Replication shall maintain consistency

#### NFR-4.3: Error Handling

- **NFR-4.3.1**: Errors shall be logged with context
- **NFR-4.3.2**: User-facing errors shall be clear and actionable
- **NFR-4.3.3**: Stack traces shall not be exposed to users
- **NFR-4.3.4**: Error boundaries shall prevent app crashes
- **NFR-4.3.5**: Failed operations shall be retryable
- **NFR-4.3.6**: Partial failures shall be handled gracefully
- **NFR-4.3.7**: Timeout errors shall have appropriate messages
- **NFR-4.3.8**: Network errors shall trigger offline mode
- **NFR-4.3.9**: Error monitoring shall alert on critical issues
- **NFR-4.3.10**: Error rates shall be tracked and analyzed

---

### 7.5 Maintainability

#### NFR-5.1: Code Quality

- **NFR-5.1.1**: Code shall follow TypeScript strict mode
- **NFR-5.1.2**: Linting shall enforce consistent style
- **NFR-5.1.3**: Code coverage shall exceed 80%
- **NFR-5.1.4**: Functions shall be under 50 lines
- **NFR-5.1.5**: Cyclomatic complexity shall be under 10
- **NFR-5.1.6**: Code reviews shall be required for all changes
- **NFR-5.1.7**: Documentation shall be maintained inline
- **NFR-5.1.8**: API documentation shall be auto-generated
- **NFR-5.1.9**: Deprecated features shall be clearly marked
- **NFR-5.1.10**: Technical debt shall be tracked and prioritized

#### NFR-5.2: Monitoring & Observability

- **NFR-5.2.1**: Application metrics shall be collected
- **NFR-5.2.2**: Logs shall be centralized and searchable
- **NFR-5.2.3**: Distributed tracing shall track requests
- **NFR-5.2.4**: Performance metrics shall be visualized
- **NFR-5.2.5**: Alerts shall notify on threshold breaches
- **NFR-5.2.6**: Dashboards shall show key metrics
- **NFR-5.2.7**: User analytics shall track behavior
- **NFR-5.2.8**: Error tracking shall group similar issues
- **NFR-5.2.9**: Synthetic monitoring shall test critical paths
- **NFR-5.2.10**: SLOs shall be defined and measured

#### NFR-5.3: Deployment

- **NFR-5.3.1**: CI/CD pipeline shall automate deployments
- **NFR-5.3.2**: Deployments shall be zero-downtime
- **NFR-5.3.3**: Rollbacks shall be automated and fast
- **NFR-5.3.4**: Feature flags shall control rollouts
- **NFR-5.3.5**: Canary deployments shall test changes
- **NFR-5.3.6**: Infrastructure shall be defined as code
- **NFR-5.3.7**: Environments shall be reproducible
- **NFR-5.3.8**: Secrets shall be managed securely
- **NFR-5.3.9**: Database migrations shall be automated
- **NFR-5.3.10**: Deployment documentation shall be maintained

---

### 7.6 Usability

#### NFR-6.1: User Experience

- **NFR-6.1.1**: Interface shall be intuitive for new users
- **NFR-6.1.2**: Common tasks shall require minimal clicks
- **NFR-6.1.3**: Feedback shall be immediate and clear
- **NFR-6.1.4**: Loading states shall show progress
- **NFR-6.1.5**: Empty states shall guide next actions
- **NFR-6.1.6**: Error messages shall suggest solutions
- **NFR-6.1.7**: Confirmations shall prevent accidental actions
- **NFR-6.1.8**: Undo shall be available for destructive actions
