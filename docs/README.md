# Documentation Index

> Overview and navigation for all system-wide documentation.

---

## Documentation Files

| File                                                                   | Contents                                                                                                                                   |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md)                                 | System architecture, application responsibilities, data flows, architectural constraints                                                   |
| [`DATABASE.md`](./DATABASE.md)                                         | Both databases (core-rec + MTG analysis), schemas, entities, Redis, commands                                                               |
| [`AUTHENTICATION.md`](./AUTHENTICATION.md)                             | NextAuth OTP providers, roles, session structure, security                                                                                 |
| [`API.md`](./API.md)                                                   | tRPC router map, mtg-api Hono routes, client usage                                                                                         |
| [`CONVENTIONS.md`](./CONVENTIONS.md)                                   | Code style, patterns, naming, testing, imports                                                                                             |
| [`DEPLOYMENT.md`](./DEPLOYMENT.md)                                     | Docker, environment variables, build commands, production checklist                                                                        |
| [`DECISIONS.md`](./DECISIONS.md)                                       | Architectural decision records (ADRs)                                                                                                      |
| [`CURRENT_STATE.md`](./CURRENT_STATE.md)                               | What is currently implemented, known limitations, active work                                                                              |
| [`TESTING.md`](./TESTING.md)                                           | localhost:3001 quality gate, test layers, automatic discovery, CI                                                                          |
| [`COOKIE_CONSENT.md`](./COOKIE_CONSENT.md)                             | Shared consent model, site catalogs, regulator sources, and technology-change checklist                                                    |
| [`TCGREC_CARD_MARKETPLACE_PLAN.md`](./TCGREC_CARD_MARKETPLACE_PLAN.md) | Phased plan for a unified Shop with user-owned card inventory, recommendation purchasing, seller offers, checkout, moderation, and payouts |

---

## Quick Navigation

**Working on core-rec?** → Start with [`../apps/core-rec/AGENTS.md`](../apps/core-rec/AGENTS.md)

**Working on the analysis service?** → Start with [`../apps/mtg-api/AGENTS.md`](../apps/mtg-api/AGENTS.md) or [`../apps/mtg-admin/AGENTS.md`](../apps/mtg-admin/AGENTS.md)

**Modifying shared packages?**

- Types: [`../packages/mtg-types/AGENTS.md`](../packages/mtg-types/AGENTS.md)
- Scoring engine: [`../packages/mtg-scoring/AGENTS.md`](../packages/mtg-scoring/AGENTS.md)
- Analysis DB: [`../packages/mtg-db/AGENTS.md`](../packages/mtg-db/AGENTS.md)

**Setting up locally?** → [`DEPLOYMENT.md`](./DEPLOYMENT.md)

**Understanding why something is built the way it is?** → [`DECISIONS.md`](./DECISIONS.md)
