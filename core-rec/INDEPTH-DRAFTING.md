Feature Request: Configurable Cube Drafting Engine

Implement a configurable drafting feature for an existing Magic: The Gathering cube application.

The cube and its cards already exist in the application. Do not build cube creation, cube editing, card importing, card search, or card-data management as part of this feature.

The drafting feature should receive an existing cube, use cards from that cube to generate randomized packs, and manage a complete draft involving human and AI players.

The implementation should fit into the existing project architecture and reuse the project’s current:

- Cube model
- Card or cube-entry model
- Database layer
- Authentication system
- User interface components
- API conventions
- State-management patterns
- Logging and error-handling conventions

Before implementing, inspect the existing project and identify the models and services that already represent cubes and cube card entries. Do not create duplicate cube or card systems.

⸻

1. Feature Overview

A user should be able to start a draft from an existing cube.

During draft setup, the user configures:

- Total number of players
- Which players are human
- Which players are AI
- Cards per pack
- Number of rounds
- Number of cards selected by a player during each turn
- Number of cards burned by a player during each turn
- Pack passing direction
- Optional random seed

There must always be at least one human player.

The draft engine must:

1. Validate that the selected cube contains enough cards.
2. Randomly select cards from the cube.
3. Create packs from those selected cards.
4. Assign packs to player seats.
5. Allow human players to select cards during each turn.
6. Allow AI players to select cards automatically during each turn.
7. Allow the configured number of cards to be burned during each turn.
8. Remove selected and burned cards from their packs.
9. Pass incomplete packs between players.
10. Continue until every pack is empty.
11. Continue through all configured rounds.
12. Present the drafted card pool for every player.

A pack does not have a separately configured total number of selected cards or burned cards.

Instead, the final selected and burned totals are derived from:

- The number of cards in the pack
- The number of cards selected per turn
- The number of cards burned per turn
- The final-turn behavior when fewer cards remain than would normally be processed

For example:

- Cards per pack: 15
- Cards selected per turn: 1
- Cards burned per turn: 2

Each complete turn removes 3 cards from the pack.

The pack therefore has 5 turns:

- Turn 1: 1 selected, 2 burned
- Turn 2: 1 selected, 2 burned
- Turn 3: 1 selected, 2 burned
- Turn 4: 1 selected, 2 burned
- Turn 5: 1 selected, 2 burned

The pack produces:

- 5 drafted cards
- 10 burned cards
- 0 remaining cards

⸻

2. Existing Cube Assumptions

The cube already exists before the user opens the draft setup screen.

The drafting feature should receive either:

- A cube ID
- A cube object
- A cube version or snapshot reference

Use whichever approach best matches the existing application.

The draft engine must use the cube’s actual card entries, not merely unique card names.

For example, a cube may contain two copies of the same card. Those copies must be treated as separate cube entries and must have separate internal identifiers.

The drafting feature must not modify the original cube.

Starting or completing a draft must not:

- Delete cards from the cube
- Change card quantities in the cube
- Reorder the cube permanently
- Edit card metadata
- Add cards to the cube
- Remove cards from the cube

The draft should use a temporary or persisted draft-specific selection of cube entries.

If the cube can be edited after a draft begins, the active draft must preserve either:

- A snapshot of the selected cube entries
- The exact cube-entry IDs selected for the draft
- A versioned reference that guarantees the same card entries remain available

An active draft must not change merely because the source cube was later edited.

⸻

3. Player Configuration

The user must configure the total number of participants.

Every participant must be either:

- Human
- AI

At least one player must be human.

Use fields or equivalent concepts for:

- totalPlayers
- humanPlayerCount
- aiPlayerCount
- players

The following relationship must always be true:

totalPlayers = humanPlayerCount + aiPlayerCount

Validation rules:

- Total players must be at least 2.
- Human player count must be at least 1.
- AI player count may be 0.
- Human player count may equal total player count.
- The number of configured player records must equal total players.
- Every player must have a unique identifier.
- Every player must have a unique seat.
- Every player must be designated as human or AI.

Do not assume that the draft always has eight players.

Examples of legal player configurations include:

- 2 humans
- 1 human and 1 AI
- 4 humans and 4 AI
- 1 human and 7 AI
- 8 humans
- 1 human and 15 AI

The interface may impose a practical maximum if necessary, but this limit should be explicit and configurable rather than embedded throughout the draft logic.

⸻

4. Player Seats

Every participant occupies a seat at the virtual draft table.

Seats determine where packs are passed.

For example, with four players:

- Seat 0
- Seat 1
- Seat 2
- Seat 3

Seat assignments must remain fixed throughout the draft.

The user should be able to:

- Accept automatically assigned seats
- Reorder players before starting
- Randomize seating before starting

Once the draft begins, seat assignments must not change.

Each seat must have:

- Exactly one player
- No more than one current pack during an active pick step

Every player must keep the same seat through all draft rounds.

⸻

5. Pack and Round Configuration

The user must be able to configure:

- cardsPerPack
- roundCount
- cardsSelectedPerTurn
- cardsBurnedPerTurn

Each player receives one new pack at the beginning of every round.

Therefore:

packsPerRound = totalPlayers

The total number of packs is:

totalPacks = totalPlayers × roundCount

The total number of cards placed into packs is:

totalCardsRequired = cardsPerPack × totalPlayers × roundCount

For example:

- 8 players
- 15 cards per pack
- 3 rounds

The draft requires:

15 × 8 × 3 = 360 cards

Another example:

- 4 players
- 12 cards per pack
- 4 rounds

The draft requires:

12 × 4 × 4 = 192 cards

The drafting feature must display this calculation during setup.

⸻

6. Cube Size Validation

The selected cube may have any size.

The draft may only start when:

totalCardsRequired <= cubeCardCount

The engine must use exactly:

cardsPerPack × totalPlayers × roundCount

cube entries to generate the draft packs.

Every generated pack must contain exactly cardsPerPack cards when the round begins.

If the cube does not contain enough cards, prevent the draft from starting.

Display a useful error such as:

“This draft requires 360 cards, but the selected cube contains only 330 cards. Reduce the number of players, cards per pack, or rounds.”

Do not compensate for a small cube by:

- Duplicating cards
- Reusing cube entries
- Creating empty card placeholders
- Generating smaller packs
- Silently reducing the number of rounds
- Silently changing the configuration

If the cube contains more cards than required, randomly select only the required number.

For example:

- Cube size: 540
- Required draft cards: 360
- Cards used in packs: 360
- Unused cube cards: 180

Unused cards must not appear during the draft.

⸻

7. Card Identity and Integrity

Each cube entry must be treated as a distinct draftable object.

Two cube entries may have the same card name, but they must still have different entry IDs.

A specific cube entry may be used only once in a draft.

During the draft, every selected cube entry must exist in exactly one state:

- Inside an unopened pack
- Inside an active pack
- Drafted by a player
- Burned

Unused cube entries are outside the active draft-card set and may be tracked separately for debugging or review.

A card must never be:

- In two packs
- Drafted by two players
- Both drafted and burned
- Both available in a pack and already drafted
- Reintroduced after being burned
- Reintroduced after being drafted

The engine must maintain card conservation throughout the draft.

For the cards selected for pack creation:

selectedDraftCards = cardsRemainingInPacks + draftedCards + burnedCards

This relationship must remain true after every resolved turn.

Because every pack must eventually become empty, a completed draft must satisfy:

selectedDraftCards = draftedCards + burnedCards

There should be no discarded or unresolved cards under the normal turn-based behavior.

⸻

8. Cards Selected per Turn

The user must configure cardsSelectedPerTurn.

This value means:

The maximum number of cards a player adds to their drafted card pool each time they receive and act on a pack.

Recommended default:

cardsSelectedPerTurn = 1

Examples include:

- Select 1 card per turn
- Select 2 cards per turn
- Select 3 cards per turn

Validation rules:

- Cards selected per turn must be at least 1.
- Cards selected per turn must not exceed cards per pack.
- The engine must never require more selections than the number of cards currently remaining in the pack.
- Selected cards must be removed from the pack.
- Selected cards must be added to the acting player’s drafted pool.
- A selected card must not also be burned.

This value is applied on every turn while enough cards remain.

When fewer cards remain than the normal selected-card count, the engine must dynamically reduce the required number of selections.

For example:

- Cards selected per turn: 2
- Cards burned per turn: 1
- Cards remaining in pack: 1

The player selects the final card.

No cards are burned because the pack is empty after the selection.

⸻

9. Cards Burned per Turn

The user must configure cardsBurnedPerTurn.

A burned card is removed from the pack without being added to any player’s drafted pool.

This value means:

The maximum number of cards a player burns each time they receive and act on a pack.

Recommended default:

cardsBurnedPerTurn = 0

Validation rules:

- Cards burned per turn must be 0 or greater.
- Cards burned per turn must be less than cards per pack unless a special zero-pick format is introduced later.
- Because at least one card must be selected per turn, the configuration must leave room for at least one selected card on a normal full turn.
- The engine must never require more burns than the number of cards remaining after the current player’s selections.

A burned card:

- Is removed from the current pack
- Cannot be drafted later
- Cannot return to the pack
- Must be recorded in draft history
- Must not appear in any player’s card pool

The acting player chooses which cards to burn unless the product explicitly supports random burns as a separate future option.

⸻

10. Cards Processed per Turn

Calculate:

cardsProcessedPerTurn = cardsSelectedPerTurn + cardsBurnedPerTurn

This value represents the maximum number of cards removed from a pack during a normal full turn.

Validation rules:

- cardsProcessedPerTurn >= 1
- cardsProcessedPerTurn <= cardsPerPack

The number of turns needed to empty a pack is:

turnsPerPack = ceiling(cardsPerPack / cardsProcessedPerTurn)

Examples:

Example 1

- Cards per pack: 15
- Selected per turn: 1
- Burned per turn: 2
- Processed per turn: 3

Result:

turnsPerPack = ceiling(15 / 3) = 5

Example 2

- Cards per pack: 15
- Selected per turn: 1
- Burned per turn: 0
- Processed per turn: 1

Result:

turnsPerPack = 15

Example 3

- Cards per pack: 14
- Selected per turn: 2
- Burned per turn: 1
- Processed per turn: 3

Result:

turnsPerPack = ceiling(14 / 3) = 5

The first four turns remove 3 cards each, leaving 2 cards for the final turn.

⸻

11. Final-Turn Behavior

A pack size may not be evenly divisible by cardsProcessedPerTurn.

The engine must handle the final turn automatically.

Use the following priority:

1. Fulfill selected cards first.
2. Fulfill burned cards from any cards that remain after selections.
3. Complete the pack when no cards remain.

For a pack with remainingCards:

requiredSelections = minimum(cardsSelectedPerTurn, remainingCards)

After those selections:

remainingAfterSelections = remainingCards - requiredSelections

Then:

requiredBurns = minimum(cardsBurnedPerTurn, remainingAfterSelections)

This guarantees that:

- The player always receives selected cards before burns are applied.
- The engine never asks for an impossible number of cards.
- Every pack becomes empty.
- No separate remainder policy is needed.
- No cards are discarded.

Example:

- Pack has 2 cards remaining
- Selected per turn: 1
- Burned per turn: 2

The player:

- Selects 1 card
- Burns 1 card

Example:

- Pack has 1 card remaining
- Selected per turn: 1
- Burned per turn: 2

The player:

- Selects 1 card
- Burns 0 cards

Example:

- Pack has 2 cards remaining
- Selected per turn: 3
- Burned per turn: 1

The player:

- Selects both remaining cards
- Burns 0 cards

The user interface must display the actual required selections and burns for the current turn, not merely the configured maximum values.

⸻

12. Order of Selection and Burn Actions

Within a player’s turn, use the following order:

1. Determine how many selections are required based on the current pack size.
2. Determine the maximum possible burns after those selections.
3. Allow the player to select the required drafted cards.
4. Allow the player to select the required burned cards from the remaining cards.
5. Validate the complete action.
6. Submit the action.
7. Resolve selected cards.
8. Resolve burned cards.
9. Determine whether the pack is empty.
10. Complete the pack if it is empty.
11. Pass the pack if it still contains cards.

A card cannot be selected as both a drafted card and a burned card.

For human players, visually distinguish:

- Cards selected for the player’s pool
- Cards selected to be burned
- Cards not selected

The human player should be able to undo selections before submitting.

Once submitted and resolved, the action should normally be final.

⸻

13. Derived Pick and Burn Totals

Do not configure total picks or total burns per pack.

Instead, derive those totals from the turn configuration.

Let:

- packSize = cardsPerPack
- selectedPerTurn = cardsSelectedPerTurn
- burnedPerTurn = cardsBurnedPerTurn
- processedPerTurn = selectedPerTurn + burnedPerTurn

Calculate:

fullTurns = floor(packSize / processedPerTurn)

remainingCards = packSize modulo processedPerTurn

The selected cards produced by each pack are:

selectedCardsPerPack = (fullTurns × selectedPerTurn) + minimum(selectedPerTurn, remainingCards)

The burned cards produced by each pack are:

burnedCardsPerPack = (fullTurns × burnedPerTurn) + maximum(0, remainingCards - selectedPerTurn)

The following must always be true:

selectedCardsPerPack + burnedCardsPerPack = cardsPerPack

Example:

- Pack size: 15
- Selected per turn: 1
- Burned per turn: 2
- Full turns: 5
- Remaining cards: 0

Result:

- Selected per pack: 5
- Burned per pack: 10

Example:

- Pack size: 14
- Selected per turn: 2
- Burned per turn: 1
- Full turns: 4
- Remaining cards: 2

Result:

- Selected per pack: (4 × 2) + 2 = 10
- Burned per pack: (4 × 1) + 0 = 4

Total:

10 + 4 = 14

⸻

14. Pack Generation

When the draft begins:

1. Read the entries from the existing cube.
2. Calculate the required card count.
3. Confirm the cube contains enough entries.
4. Randomize the cube entries.
5. Select exactly the required number of entries.
6. Divide those entries into packs.
7. Give every pack exactly cardsPerPack entries.
8. Assign one pack per seat for each round.
9. Keep future-round packs unopened until their rounds begin.

The total number of generated packs must be:

totalPlayers × roundCount

Every pack should have:

- A unique pack ID
- Round number
- Originating seat
- Current seat
- Current version
- Available card entries
- Drafted-card history
- Burned-card history
- Turn history
- Pass history
- Current status

Possible pack statuses include:

- Unopened
- Active
- Complete

⸻

15. Randomization

Pack generation should support an optional random seed.

When the same values are supplied:

- Same cube version
- Same cube contents
- Same draft configuration
- Same player seats
- Same seed

the initially generated packs should be identical.

This is important for:

- Testing
- Debugging
- Reproducing reported issues
- Replaying draft setups

Do not scatter uncontrolled random calls throughout the feature.

Use the project’s existing randomization approach when one exists. Otherwise, isolate randomization behind a service or utility that can accept a seed.

AI choices may use separate deterministic random values derived from:

- Draft seed
- AI player ID
- Round
- Turn number
- Pack ID

This prevents AI decisions from unexpectedly changing pack generation.

⸻

16. Round Flow

At the beginning of each round:

1. Every player receives one unopened pack assigned to their seat.
2. All packs for that round become active.
3. Human players are shown their assigned packs.
4. AI players evaluate their assigned packs.
5. Every player submits a legal turn action.
6. All actions are validated.
7. All actions are resolved.
8. Empty packs are marked complete.
9. Non-empty packs are passed.
10. The next turn begins.
11. Continue until every pack from the round is empty and complete.
12. Start the next round.

A new round must not begin while any pack from the current round contains cards.

At the end of the last round, mark the draft complete.

⸻

17. Simultaneous Turn Resolution

Treat each draft turn as simultaneous.

During a turn:

- Every active seat has its current pack.
- Every player selects cards from that pack.
- Every player selects required burns.
- AI decisions are generated.
- Human decisions are collected.
- The engine waits until all active packs have a submitted action.
- The engine validates all actions.
- The engine resolves all valid actions.
- Empty packs complete.
- Remaining packs are passed.

Do not pass one player’s pack while another player is still deciding during the same turn.

A turn advances only after every active pack has been resolved for that turn.

This provides consistent draft behavior and prevents timing advantages.

⸻

18. Passing Packs

Support passing packs:

- Left
- Right

Recommended default:

- Round 1 passes left.
- Round 2 passes right.
- Round 3 passes left.
- Continue alternating for additional rounds.

Assuming seats are numbered from 0 through playerCount - 1:

Passing left means:

nextSeat = (currentSeat + 1) modulo playerCount

Passing right means:

nextSeat = (currentSeat - 1 + playerCount) modulo playerCount

Only non-empty active packs should be passed.

An empty, completed pack must not be passed again.

After passing:

- Every active pack must belong to exactly one seat.
- No seat may receive two active packs.
- No pack may disappear.
- No pack may be duplicated.
- Completed packs must remain unassigned.

Because every pack removes cards at the same configured rate, packs that begin with the same size should normally complete during the same turn.

The engine must still determine pack completion independently for each pack rather than relying only on a global turn count.

⸻

19. Human Player Experience

A human player should be able to see:

- Their name
- Their seat
- Current round
- Current turn number
- Current passing direction
- Cards remaining in the current pack
- Number of cards they must select
- Number of cards they must burn
- Their drafted card pool
- Overall draft progress
- Current pack progress

For the current pack, allow the player to:

- Inspect card details
- Select drafted cards
- Select burned cards
- Remove a card from the current selection
- Submit after making all required choices

Disable submission until the action is legal.

Show clear messages such as:

- “Select 1 card for your draft pool.”
- “Select 2 cards to burn.”
- “This final turn requires 1 selection and 1 burn.”
- “You have selected all required cards.”
- “This card is already selected for your draft pool.”
- “A card cannot be both selected and burned.”
- “The pack no longer contains this card. Refresh the current draft state.”

The interface should clearly distinguish configured maximums from current-turn requirements.

For example:

- Configured: Select 1 and burn 2 per turn
- Current final turn: Select 1 and burn 1

⸻

20. Multiple Human Players

The feature must support more than one human player.

If human players are using separate authenticated devices, each human should see only their own current pack and drafted pool.

If multiple humans are using the same device, support a handoff mode.

Suggested handoff flow:

1. Hide the current pack.
2. Display the name of the next human player.
3. Show a “Ready” or “Reveal Pack” action.
4. Reveal that player’s pack after confirmation.
5. Hide other players’ current packs and drafted pools.
6. Allow the current player to select and burn cards.
7. After submission, hide the screen before showing another human player’s information.

Do not expose one human player’s hidden information to another human unless an open-information setting is intentionally enabled.

⸻

21. AI Players

AI players should use the same legal draft-action structure as human players.

An AI should receive only information it is allowed to know.

The AI may receive:

- Its current pack
- Its own previously drafted cards
- Current round
- Current turn number
- Current passing direction
- Required selections for the current turn
- Required burns for the current turn
- Public draft settings
- Cards it previously saw
- Card ratings or metadata available in the existing application

The AI should not automatically receive:

- Other players’ current packs
- Other players’ drafted card pools
- Future unopened packs
- Cards not selected for the draft
- Hidden burn information
- Exact pack contents for future rounds

Create an extensible AI strategy interface.

At minimum, include a random legal strategy so the feature can operate without a sophisticated draft bot.

Possible future strategies include:

- Card-rating strategy
- Color-preference strategy
- Synergy strategy
- Archetype strategy
- Mana-curve strategy
- Signal-aware strategy

The engine should ask an AI strategy to return:

- Card-entry IDs to add to its drafted pool
- Card-entry IDs to burn

The AI request should specify the exact number of selections and burns required during the current turn.

The engine must validate AI actions exactly as it validates human actions.

Do not trust an AI response merely because it came from internal code.

⸻

22. AI Failure Behavior

An AI may return an invalid result because of an error or incomplete strategy.

Examples include:

- Selecting a card not in the pack
- Selecting the same card twice
- Selecting the same card as both drafted and burned
- Selecting too many cards
- Selecting too few cards
- Burning too many cards
- Burning too few cards
- Returning no response
- Throwing an exception
- Timing out

When this occurs:

1. Reject the invalid AI action.
2. Log the failure.
3. Retry if the application has a retry policy.
4. Fall back to a guaranteed-valid random action.
5. Continue the draft without changing previously resolved state.

The fallback must:

- Select exactly the required number of cards
- Burn exactly the required number of cards
- Never duplicate a card
- Never select a card as both drafted and burned
- Use only cards currently available in the pack

An AI failure must not permanently block a draft.

⸻

23. Draft Action Validation

Every submitted human or AI action must be validated.

Validate that:

- The draft exists.
- The draft is active.
- The draft is currently accepting actions.
- The player exists.
- The player controls the expected seat.
- The pack exists.
- The pack is assigned to that seat.
- The pack is active.
- The action belongs to the current round.
- The action belongs to the current turn.
- The submitted pack version matches the authoritative version.
- Every selected entry currently exists in the pack.
- Every burned entry currently exists in the pack.
- No entry is selected more than once.
- No entry is burned more than once.
- No entry is both selected and burned.
- The exact required number of selected cards was provided.
- The exact required number of burned cards was provided.
- The pack has not already completed.
- The action has not already been applied.

The required numbers must be calculated from the pack’s current number of remaining cards.

Invalid actions must not partially update the draft.

Either the complete action succeeds or none of it succeeds.

⸻

24. Preventing Duplicate Actions

Every action should have a unique action ID.

Submitting the same action more than once must not:

- Add cards to a drafted pool twice
- Burn cards twice
- Remove cards from a pack twice
- Advance the pack twice
- Pass the pack twice
- Advance the turn twice

This is important when:

- A player double-clicks submit
- A network request is retried
- A browser reconnects
- A client does not receive the first success response

Use idempotent action handling.

When an already-resolved action ID is submitted again, return the original successful result or an equivalent idempotent response without reapplying any state changes.

⸻

25. Stale Pack Protection

Every pack should have a version number or equivalent revision value.

When a client receives a pack, it also receives the current pack version.

When submitting an action, the client includes that version.

Reject the action when the submitted version no longer matches the authoritative pack version.

This prevents a player from submitting a selection from an older version of a pack after the pack has already changed.

Return a clear conflict response and provide the client with the current state.

Increment the pack version whenever:

- Cards are selected
- Cards are burned
- The pack is passed
- The pack changes status

⸻

26. Pack Completion

A pack is complete when it contains zero cards.

There are no separately configured total selections or total burns for a pack.

Pack completion is determined only by applying the configured per-turn rules until every card has been either:

- Selected by a player
- Burned

Examples:

Traditional Pack

- Pack size: 15
- Selected per turn: 1
- Burned per turn: 0

The pack completes after 15 turns.

It produces:

- 15 selected cards
- 0 burned cards

Pick-One, Burn-Two Pack

- Pack size: 15
- Selected per turn: 1
- Burned per turn: 2

The pack completes after 5 turns.

It produces:

- 5 selected cards
- 10 burned cards

Uneven Final Turn

- Pack size: 14
- Selected per turn: 2
- Burned per turn: 1

Turns 1 through 4 each remove:

- 2 selected cards
- 1 burned card

After four turns, 2 cards remain.

The final turn removes:

- 2 selected cards
- 0 burned cards

The pack completes after 5 turns.

It produces:

- 10 selected cards
- 4 burned cards

A completed pack must:

- Contain no available cards
- Stop accepting actions
- Stop being passed
- Retain its complete selection, burn, turn, and pass histories
- Have a completed status
- Have no current seat assignment after resolution, unless the existing architecture requires retaining the final seat for history

⸻

27. Draft State

Use explicit draft statuses.

Suggested statuses:

- Setup
- Ready
- In progress
- Paused
- Complete
- Cancelled
- Error

Also track:

- Current round
- Current turn
- Active packs
- Completed packs
- Packs waiting for player decisions
- Actions already submitted for the current turn

The engine should control all state transitions.

The client must not be able to declare that:

- A round is complete
- A pack is complete
- A pack should pass
- A turn is complete
- The draft is complete

These decisions must be made by the authoritative draft engine.

⸻

28. Saving and Resuming Drafts

The feature should support saving and resuming an active draft if the existing application supports persistence.

Persist enough information to restore the exact draft state:

- Draft configuration
- Selected cube ID
- Cube version or snapshot reference
- Selected draft card-entry IDs
- Generated packs
- Remaining pack contents
- Pack versions
- Pack assignments
- Pack histories
- Player seats
- Player types
- Player drafted pools
- Burned cards
- Current round
- Current turn
- Submitted actions
- Draft status
- Random seed
- AI strategy settings

When a draft is resumed:

- Do not regenerate packs.
- Do not reshuffle cards.
- Do not repeat resolved selections.
- Do not repeat resolved burns.
- Do not move packs to different seats.
- Do not restart the current round.
- Continue from the exact pending turn.

Validate draft integrity after loading.

If integrity validation fails, stop the draft from advancing and report the issue rather than silently inventing replacement state.

⸻

29. Draft History

Track enough history to explain how every card moved through the draft.

For each selected card, record:

- Player
- Seat
- Card entry
- Pack
- Round
- Turn
- Selection order within the turn
- Sequence number or timestamp

For each burned card, record:

- Player responsible for the burn
- Seat
- Card entry
- Pack
- Round
- Turn
- Burn order within the turn
- Sequence number or timestamp

For each pass, record:

- Pack
- Previous seat
- New seat
- Round
- Turn
- Passing direction

For each completed pack, record:

- Pack
- Final seat
- Round
- Completion turn
- Total selected cards
- Total burned cards

The history should support debugging and post-draft review.

It does not need to expose hidden draft information to players during the draft.

⸻

30. Draft Completion

The draft is complete only when:

- Every configured round has been completed.
- Every generated pack is empty and complete.
- No pack remains assigned for another turn.
- No human action is pending.
- No AI action is pending.
- Every card selected for pack generation has been drafted or burned.

At completion, show:

- Each player’s drafted card pool
- Human and AI designation
- Seat order
- Number of cards drafted by each player
- Burned cards, subject to visibility rules
- Unused cube-card count
- Draft settings
- Number of turns per pack
- Draft history or summary

The user should be able to sort or group drafted cards using the existing card-display capabilities.

Useful grouping options may include:

- Color
- Color identity
- Mana value
- Card type
- Card name
- Selection order

⸻

31. Configuration Screen

The draft setup screen should use the already selected cube.

Display:

- Cube name
- Cube card count
- Total players
- Human players
- AI players
- Cards per pack
- Number of rounds
- Cards selected per turn
- Cards burned per turn
- Cards processed during a normal turn
- Calculated turns per pack
- Calculated selected cards per pack
- Calculated burned cards per pack
- Passing direction per round
- Total packs
- Total cards required
- Calculated total drafted cards
- Calculated total burned cards
- Number of unused cube cards

Update calculated values immediately when configuration changes.

Example:

- Cube size: 450
- Players: 8
- Cards per pack: 15
- Rounds: 3
- Selected per turn: 1
- Burned per turn: 2
- Cards processed per turn: 3
- Turns per pack: 5
- Selected cards per pack: 5
- Burned cards per pack: 10
- Total packs: 24
- Cards required: 360
- Total drafted cards: 120
- Total burned cards: 240
- Unused cube cards: 90

Disable the start button while blocking validation errors exist.

⸻

32. Required Validation Messages

Validation errors should explain the problem and correction.

No Human Player

“At least one human player is required.”

Player Count Mismatch

“You configured 8 total players, but the player list contains 7 participants.”

Cube Too Small

“This draft requires 360 cards, but the cube contains only 330.”

Invalid Selected Cards per Turn

“Cards selected per turn must be at least 1.”

Invalid Burned Cards per Turn

“Cards burned per turn cannot be negative.”

Too Many Cards Processed per Turn

“This configuration attempts to process 18 cards per turn, but each pack contains only 15 cards.”

Duplicate Seat

“Two players are assigned to seat 3.”

Missing Player Type

“Every participant must be assigned as either a human or AI player.”

Display all relevant configuration errors together where practical.

⸻

33. Important Calculations

Use these calculations consistently.

AI Player Count

aiPlayerCount = totalPlayers - humanPlayerCount

Packs per Round

packsPerRound = totalPlayers

Total Packs

totalPacks = totalPlayers × roundCount

Total Cards Required

totalCardsRequired = cardsPerPack × totalPlayers × roundCount

Unused Cube Cards

unusedCubeCards = cubeCardCount - totalCardsRequired

Cards Processed per Normal Turn

cardsProcessedPerTurn = cardsSelectedPerTurn + cardsBurnedPerTurn

Turns per Pack

turnsPerPack = ceiling(cardsPerPack / cardsProcessedPerTurn)

Full Turns per Pack

fullTurnsPerPack = floor(cardsPerPack / cardsProcessedPerTurn)

Final-Turn Remaining Cards

finalTurnRemainingCards = cardsPerPack modulo cardsProcessedPerTurn

A remainder of zero means every turn is a full turn.

Selected Cards per Pack

selectedCardsPerPack = (fullTurnsPerPack × cardsSelectedPerTurn) + minimum(cardsSelectedPerTurn, finalTurnRemainingCards)

Burned Cards per Pack

burnedCardsPerPack = (fullTurnsPerPack × cardsBurnedPerTurn) + maximum(0, finalTurnRemainingCards - cardsSelectedPerTurn)

Total Drafted Cards

totalDraftedCards = selectedCardsPerPack × totalPacks

Total Burned Cards

totalBurnedCards = burnedCardsPerPack × totalPacks

The following must always be true:

selectedCardsPerPack + burnedCardsPerPack = cardsPerPack

And:

totalDraftedCards + totalBurnedCards = totalCardsRequired

⸻

34. Examples

Example A: Traditional Cube Draft

Configuration:

- Cube size: 540
- Players: 8
- Human players: 1
- AI players: 7
- Cards per pack: 15
- Rounds: 3
- Selected per turn: 1
- Burned per turn: 0

Results:

- Total packs: 24
- Cards required: 360
- Turns per pack: 15
- Selected cards per pack: 15
- Burned cards per pack: 0
- Total drafted cards: 360
- Total burned cards: 0
- Unused cube cards: 180
- Each player drafts 45 cards.

Example B: Pick One and Burn Two

Configuration:

- Cube size: 360
- Players: 2
- Human players: 1
- AI players: 1
- Cards per pack: 15
- Rounds: 4
- Selected per turn: 1
- Burned per turn: 2

Results:

- Total packs: 8
- Cards required: 120
- Turns per pack: 5
- Selected cards per pack: 5
- Burned cards per pack: 10
- Total drafted cards: 40
- Total burned cards: 80
- Each pack has exactly 5 turns.

Example C: Four Human Players

Configuration:

- Players: 4
- Human players: 4
- AI players: 0
- Cards per pack: 15
- Rounds: 3
- Selected per turn: 1
- Burned per turn: 0

The draft uses handoff mode when all players share one device.

Every pack has 15 turns.

Example D: Uneven Final Turn

Configuration:

- Players: 6
- Cards per pack: 14
- Rounds: 3
- Selected per turn: 2
- Burned per turn: 1

Pack behavior:

- Turns 1–4: Select 2 and burn 1
- Turn 5: Select 2 and burn 0

Each pack produces:

- 10 selected cards
- 4 burned cards
- 0 unresolved cards

Example E: Final Turn with Reduced Burn

Configuration:

- Cards per pack: 11
- Selected per turn: 1
- Burned per turn: 2

Pack behavior:

- Turns 1–3 remove 9 cards total.
- Turn 4 begins with 2 cards.
- The player selects 1.
- The player burns 1.
- The pack completes.

Each pack produces:

- 4 selected cards
- 7 burned cards

Example F: Invalid Cube Size

Configuration:

- Cube size: 200
- Players: 6
- Cards per pack: 15
- Rounds: 3

Required cards:

6 × 15 × 3 = 270

The draft must not start because the cube is 70 cards short.

⸻

35. Edge Cases

Handle the following cases:

- At least one human but no AI players
- One human with many AI players
- All players human
- Cube size exactly matches required cards
- Cube size is larger than required
- Cube size is one card smaller than required
- One card per pack
- One round
- Zero burns per turn
- One selected card per turn
- Multiple selected cards per turn
- Multiple burned cards per turn
- Cards per pack evenly divisible by cards processed per turn
- Cards per pack not evenly divisible by cards processed per turn
- Final turn has fewer cards than the configured selection count
- Final turn allows selections but no burns
- Final turn allows fewer burns than normal
- Selected per turn plus burned per turn equals pack size
- Duplicate card names with different cube-entry IDs
- AI submits an invalid action
- Human submits the same action twice
- Client submits an outdated pack version
- Draft is paused during a turn
- Client disconnects after submitting an action
- A completed pack is accidentally included in pass calculations
- Cube contents change after the draft is created
- The same seeded draft is generated more than once
- A player reconnects while an action is pending
- AI strategy fails during the final turn

If the cube can be edited while a draft is active, preserve a snapshot or the exact selected cube-entry IDs so the active draft does not change.

⸻

36. Automated Testing Expectations

Add tests for the drafting feature.

Test at least:

- Player-count validation
- At least one human requirement
- Cube-size validation
- Required-card calculation
- Pack count
- Initial pack size
- No duplicated cube entries
- Seeded pack generation
- Left passing
- Right passing
- Selected-card validation
- Burn validation
- Select-and-burn turn resolution
- Evenly divisible pack sizes
- Uneven final-turn behavior
- Selection-first final-turn priority
- AI fallback selection
- Duplicate-action prevention
- Stale pack-version rejection
- Saving and resuming
- Draft completion
- Card conservation

Include specific tests for:

Fifteen-Card Pick-One, Burn-Two Pack

Verify:

- The pack has 5 turns.
- Exactly 5 cards are drafted.
- Exactly 10 cards are burned.
- The pack is empty after turn 5.

Fourteen-Card Pick-Two, Burn-One Pack

Verify:

- The pack has 5 turns.
- The first 4 turns select 2 and burn 1.
- The final turn selects 2 and burns 0.
- Exactly 10 cards are drafted.
- Exactly 4 cards are burned.

Eleven-Card Pick-One, Burn-Two Pack

Verify:

- The pack has 4 turns.
- The final turn selects 1 and burns 1.
- Exactly 4 cards are drafted.
- Exactly 7 cards are burned.

For every complete draft, verify:

- Every selected draft card is accounted for.
- No card appears in more than one place.
- Every player receives the correct selected cards.
- Burned cards appear in no player pool.
- Completed packs are not passed.
- All generated packs eventually become empty.
- The draft cannot complete while cards remain in any pack.
- Total drafted cards plus total burned cards equals total cards used in packs.

⸻

37. Non-Negotiable Requirements

1. The cube already exists and must be reused.
1. Do not build cube creation or card importing.
1. The drafting feature must not modify the original cube.
1. There must be at least one human player.
1. AI players are optional.
1. Total players must equal human players plus AI players.
1. Cards per pack must be configurable.
1. Rounds must be configurable.
1. Cards selected per turn must be configurable.
1. Cards burned per turn must be configurable.
1. Do not configure selected cards per pack.
1. Do not configure burned cards per pack.
1. Selected and burned totals per pack must be derived from the turn rules.
1. A player selects cards before choosing burns during each turn.
1. Final-turn requirements must automatically decrease when fewer cards remain.
1. A pack is complete only when it contains zero cards.
1. Total cards required must be calculated as:

cardsPerPack × totalPlayers × roundCount

18. Total cards required must not exceed the selected cube’s card-entry count.
19. The engine must never invent, duplicate, or reuse cube entries.
20. Extra cube entries remain unused.
21. Selected cards, burned cards, and cards remaining in packs must remain distinct.
22. AI actions must follow the same legality rules as human actions.
23. Pack passing must be based on fixed player seats.
24. Actions must be validated by authoritative draft logic.
25. Failed actions must not partially change draft state.
26. Duplicate submissions must not resolve twice.
27. The draft must preserve state when paused and resumed.
28. The feature must include automated tests for card integrity and draft flow.
29. Do not assume eight players, three rounds, or fifteen-card packs.
30. Integrate with the existing application rather than replacing its current models and architecture.
