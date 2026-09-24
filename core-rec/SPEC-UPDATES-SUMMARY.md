# MTG Cube Recommendation Platform - Specification Updates Summary

**Date:** June 8, 2026  
**Update Type:** Persona Enhancement & User Story Expansion  
**Version:** 1.1

---

## Overview

This document summarizes the updates made to the MTG Cube Recommendation Platform specification to better distinguish between different user types and expand functionality for draft participants and cube explorers.

---

## Updated Personas

### Persona 5: The Active Drafter (Non-Designer) - Taylor Kim

**Previous Name:** The Active Drafter  
**New Name:** The Active Drafter (Non-Designer)

**Key Enhancements:**

1. **Role Clarification**
   - Explicitly stated Taylor is NOT a cube designer
   - Emphasized role as one of 8 draft participants (not the cube owner)
   - Added clear distinction that they never create, modify, or maintain cubes

2. **Expanded Background**
   - Added detail about participating in 2-3 drafts per week
   - Emphasized competitive focus on drafting skills
   - Highlighted treating cube drafting like a sport

3. **Enhanced Goals**
   - Added goal to build reputation as skilled drafter
   - Included understanding which strategies work best for their playstyle
   - Added focus on improving win rates

4. **New Pain Points**
   - Can't compare performance against other drafters
   - Difficult to identify which cube types they excel at
   - Can't save or bookmark cubes they want to draft again

5. **Updated Key Features**
   - Added Win Rate Analytics
   - Added Draft Session Notifications
   - Added comparison tools for performance tracking

---

### Persona 6: The Cube Explorer (Inspiration Seeker) - Morgan Lee

**Previous Name:** The Casual Browser  
**New Name:** The Cube Explorer (Inspiration Seeker)

**Key Enhancements:**

1. **Role Clarification**
   - Renamed to emphasize active research and inspiration-seeking
   - Clarified they're prospective cube designers in learning phase
   - Added context that they're actively researching to build first cube

2. **Expanded Background**
   - Added detail about being fascinated after participating in drafts
   - Emphasized feeling overwhelmed by possibilities
   - Highlighted research and inspiration-gathering phase

3. **Enhanced Goals**
   - Added goal to understand design principles
   - Included saving and organizing ideas (inspiration board)
   - Added focus on understanding reasoning behind card choices
   - Included comparing different approaches to similar themes

4. **New Pain Points**
   - No way to see "why" certain cards are included
   - Can't easily filter cubes by characteristics
   - Wants to see real playtest feedback, not just theory
   - Difficult to save and organize ideas from multiple cubes

5. **Updated Key Features**
   - Added Inspiration Boards
   - Added Comparison Tools
   - Added Beginner Guides
   - Added access to designer reasoning and commentary

---

## New User Stories

### Epic 6: Draft Participation (4 New Stories)

#### US-6.7: Compare Performance Across Cubes
**Priority:** Medium | **Effort:** 5 points

Allows draft participants to view their win rates and performance metrics across different cube types, power levels, and sizes to identify where they excel.

**Key Acceptance Criteria:**
- View win rate by cube type (Vintage, Legacy, Modern, Peasant, etc.)
- See performance metrics by power level
- Compare stats across different cube sizes
- Filter by date range to track improvement
- View archetype success rate across different cubes

---

#### US-6.8: Receive Draft Session Notifications
**Priority:** Medium | **Effort:** 3 points

Enables draft participants to receive notifications when new draft sessions matching their preferences become available.

**Key Acceptance Criteria:**
- Set preferences for cube types and power levels
- Receive notifications for matching draft sessions
- Option for email, SMS, or in-app notifications
- Snooze notifications during specific times
- Quick join from notification

---

#### US-6.9: Bookmark Favorite Cubes
**Priority:** Low | **Effort:** 3 points

Allows draft participants to bookmark cubes they enjoy and receive notifications when new sessions are available.

**Key Acceptance Criteria:**
- Add cubes to favorites/bookmarks
- Organize bookmarks with custom tags
- Receive notifications for bookmarked cube sessions
- View complete draft history for bookmarked cubes
- See when bookmarked cubes are updated

---

#### US-6.10: View Drafter Leaderboards
**Priority:** Low | **Effort:** 5 points

Provides competitive leaderboards so draft participants can compare their skills against other players.

**Key Acceptance Criteria:**
- View leaderboards by win rate, total drafts, or other metrics
- Filter leaderboards by cube type or time period
- See current ranking and percentile
- View top drafters' profiles and public stats
- Compare stats to specific players

---

### Epic 7: Cube Discovery & Inspiration (6 New Stories)

#### US-7.7: Understand Card Inclusion Reasoning
**Priority:** High | **Effort:** 5 points

Helps cube explorers understand why specific cards are included in cubes to learn design principles.

**Key Acceptance Criteria:**
- View designer notes on specific card inclusions
- See which archetypes or synergies a card supports
- Read explanations for unusual card choices
- View card performance data in that specific cube
- See alternative cards that were considered

---

#### US-7.8: Filter Cubes by Characteristics
**Priority:** High | **Effort:** 5 points

Enables cube explorers to find cubes matching their interests through advanced filtering.

**Key Acceptance Criteria:**
- Filter by power level, size, theme, and design philosophy
- Search by specific cards or archetypes
- Sort by popularity, rating, or recent updates
- Save filter presets for quick access
- View filter result counts before applying

---

#### US-7.9: View Playtest Feedback and Results
**Priority:** Medium | **Effort:** 3 points

Allows cube explorers to read real playtest feedback to understand how designs work in practice.

**Key Acceptance Criteria:**
- View playtest reports for cubes of interest
- See which archetypes performed well or poorly
- Read player feedback on specific cards
- View draft data showing pick rates and win rates
- See designer responses to feedback

---

#### US-7.10: Follow Cube Design Journeys
**Priority:** Medium | **Effort:** 5 points

Enables cube explorers to follow cube evolution over time to learn from the iterative design process.

**Key Acceptance Criteria:**
- View cube changelog with explanations
- See before/after comparisons of updates
- Read designer commentary on changes
- Track specific cards' journey in/out of cube
- Subscribe to updates for followed cubes

---

#### US-7.11: Access Beginner Cube Building Guides
**Priority:** High | **Effort:** 8 points

Provides step-by-step guides for cube explorers to start their cube design journey with confidence.

**Key Acceptance Criteria:**
- Browse beginner-friendly tutorials
- Access glossary of cube terminology
- View recommended starting points for different cube types
- See common mistakes and how to avoid them
- Access budget-friendly building guides
- Find FAQ answers

---

#### US-7.12: Compare Similar Cubes Side-by-Side
**Priority:** Medium | **Effort:** 5 points

Allows cube explorers to compare multiple cubes with similar themes to understand different approaches.

**Key Acceptance Criteria:**
- Select 2-3 cubes for side-by-side comparison
- View card overlap and unique cards
- Compare archetype support across cubes
- See different mana curve distributions
- Read designer notes explaining approaches
- Export comparison data

---

## Terminology Updates

All user stories in Epic 7 have been updated to use the new persona name:

- **Old:** "As a casual browser"
- **New:** "As a cube explorer (Morgan)"

This change better reflects the active, research-oriented nature of this persona.

---

## Table of Contents Updates

The Table of Contents has been updated to:
1. List all 6 personas with their updated names
2. Highlight which personas were updated (Persona 5 & 6)
3. Show the expanded user story counts for Epic 6 and Epic 7
4. Mark new additions with bold formatting

---

## Impact Summary

### Quantitative Changes
- **2 personas enhanced** with clearer role definitions
- **10 new user stories** added (4 for Epic 6, 6 for Epic 7)
- **6 existing user stories** updated with new persona names
- **Total user stories:** Now 42 (was 32)

### Qualitative Improvements
- **Clearer persona distinctions** between designers, players, and explorers
- **Better coverage** of draft participant needs
- **Enhanced learning path** for prospective cube designers
- **More competitive features** for active drafters
- **Improved educational content** for cube explorers

---

## Implementation Priority

### High Priority (Should implement first)
1. US-7.7: Understand Card Inclusion Reasoning
2. US-7.8: Filter Cubes by Characteristics
3. US-7.11: Access Beginner Cube Building Guides

### Medium Priority (Important but can wait)
1. US-6.7: Compare Performance Across Cubes
2. US-6.8: Receive Draft Session Notifications
3. US-7.9: View Playtest Feedback and Results
4. US-7.10: Follow Cube Design Journeys
5. US-7.12: Compare Similar Cubes Side-by-Side

### Low Priority (Nice to have)
1. US-6.9: Bookmark Favorite Cubes
2. US-6.10: View Drafter Leaderboards

---

## Next Steps

1. **Review and Approve:** Stakeholders should review these changes
2. **Update Functional Requirements:** Ensure FR sections align with new user stories
3. **Update Database Schema:** Add any new models needed (bookmarks, notifications, etc.)
4. **Update API Specifications:** Add endpoints for new functionality
5. **Update UI Mockups:** Create designs for new features
6. **Prioritize Implementation:** Determine sprint allocation for new stories

---

## Questions for Stakeholders

1. Should leaderboards be public or opt-in only?
2. What notification channels should we support initially (email, SMS, in-app)?
3. Should inspiration boards be private, public, or user-controlled?
4. What level of detail should designer notes include?
5. Should we implement a rating/review system for cubes?

---

## Conclusion

These updates significantly enhance the specification by:
- Clearly distinguishing between cube designers, draft players, and inspiration seekers
- Providing comprehensive features for each user type
- Creating a more complete learning path for new cube designers
- Adding competitive elements for active drafters
- Maintaining focus on the core value proposition while expanding user coverage

The changes maintain backward compatibility with existing features while opening new opportunities for user engagement and platform growth.