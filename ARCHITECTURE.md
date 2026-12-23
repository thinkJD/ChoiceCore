REIGNS-STYLE GAME ENGINE — ARCHITECTURE DOCUMENT
================================================

Overview
--------

This is a static, client-only game engine inspired by the Reigns series. Games are loaded
as plugins, each in its own folder, fully self-contained. The engine is written with 
human and AI collaboration in mind: configuration is YAML-based, logic is modular, and 
code generation should be predictable.

Goals:
- Run entirely in the browser with modern UI/UX
- Load game via URL param (?game=game_name)
- Accept GitHub PRs with new games
- Real-time visual feedback and interactive elements
- Future-proof for save games, UI editors, and modding

Core Concepts
-------------

- Cards:
  - Two binary choices (left/right)
  - Optional image (referenced by relative URL)
  - Description text
  - Choice-based effects: adjust powers, trigger follow-ups, apply boosters
  - Can be part of a story sequence
  - Support hover previews showing power change effects

- Powers:
  - Numeric values with per-power bounds (default 0–100 if not specified in game.yaml)
  - Game over when out of bounds (using configured bounds, unless modified)
  - Boosters can temporarily override caps
  - Visual representation with vertical progress bars
  - Real-time preview of changes on hover

- Boosters:
  - Active for N rounds
  - Can:
    - Modify caps (e.g. raise money max to 200)
    - Modify effects (e.g. halve losses)
    - Affect specific powers or global logic

- Stories:
  - Sequence of cards that tell a narrative
  - Triggered by card count or prior completions
  - Injected into deck with configurable insertion windows
  - Support completion tracking and dependencies
  - Excluded from main deck to prevent duplication

Plugin Structure
----------------

Each game is a folder under `/games/`. Example:

  /games/
    eltern_simulator/
      game.yaml
      cards/
        *.yaml
      boosters/
        *.yaml (optional)
      stories/
        *.yaml
      assets/
        images/
          *.png

`game.yaml` defines:
--------------------

  name: "Eltern Simulator"
  entry_card: intro
  powers:
    - name: geld
      min: 0
      max: 100
    - name: kinder_glueck
      min: 0
      max: 100
    - name: eltern_nerven
      min: 0
      max: 100
    - name: kinder_gesundheit
      min: 0
      max: 100
  load:
    cards:
      - "cards/intro.yaml"
      - "cards/oma_besuch.yaml"
      # ... other cards
    stories:
      - "stories/morgen_routine.yaml"
      - "stories/schlangen_abenteuer.yaml"
      # ... other stories
  assets:
    base_path: "assets/images/"

Game Engine Flow
----------------

1. Parse URL param (?game=...)
2. Fetch /games/{game}/game.yaml
3. Load all referenced YAML files
4. Construct:
   - Powers with visual representations
   - Initial draw stack (excluding story cards)
   - Story triggers and tracking
   - Booster registry
5. Begin game loop with entry_card
6. At each step:
   - Render current card with hover preview system
   - Apply choice effects with visual feedback
   - Update power displays with smooth animations
   - Trigger story sequences based on conditions
   - Check game over conditions

UI
--

- Drag, buttons or arrow keys; each previews its exact effects first
- Runs, best score and found endings are kept in localStorage
- Fits phones, landscape and desktop; respects reduced motion
- Installable and playable offline through `sw.js`

Story System Architecture
-------------------------

Each story moves through `locked`, `offered`, `active` and `resolved`:

1. Locked until `after_cards` and `requires_story_completed` are met
2. Offered: its `trigger_cards` enter the next few draws (`offer_window`, default 4)
3. Rejecting resolves it. Accepting draws `story_cards` by `probability` and mixes them into the next `mix_in_next` cards
4. Resolved once every drawn card was played

Stories without `trigger_cards` start by themselves. The `cards` format with `insert_window` keeps its order.

YAML Object Examples
--------------------

CARD:

  id: krank_kind
  image: krank.svg
  description: "Dein Kind ist krank und möchte zu Hause bleiben."
  left:
    label: "Zu Hause lassen"
    effects:
      - geld: -50  # Lost work day
      - kinder_glueck: +15
      - kinder_gesundheit: +10
  right:
    label: "Trotzdem zur Schule"
    effects:
      - eltern_nerven: -20
      - kinder_gesundheit: -15
      - kinder_glueck: -10

STORY:

  id: morgen_routine
  cards: [morgen_stress, hausaufgaben_drama]
  trigger:
    after_cards: 1
  insert_window: 3

Technical Implementation
------------------------

```
src/engine.js     Game logic, no DOM, injectable rng, snapshot/restore
src/loader.js     Loads and normalizes YAML
src/validate.js   Content checks with file, card and reason
src/view.js       Rendering and animation
src/main.js       Wires engine, view, input, storage and offline support
src/swipe.js  src/sound.js  src/storage.js  src/strings.js
src/vendor/       js-yaml
sw.js             Network-first cache
```

Tests: `npm test` and `npm run test:browser`. Balance: `npm run simulate`.

Planned Features (Future Iterations)
------------------------------------

- In-browser editor for card/game creation
- Game selector UI with game previews
- Hot-reload of YAML during development
- More complex card conditions (flag logic, card history)
- Multi-language support framework
- Advanced statistics and analytics

Contribution Model
------------------

- Each game is a standalone folder
- PRs can add new games under `/games/`
- Use comprehensive Card Generation Guide for new games
- Automated testing validates game logic
- Modern UI/UX standards maintained across games
- Documentation and examples provided for common patterns

Performance Considerations
--------------------------

- Lazy loading of game assets
- Efficient YAML parsing and caching
- Minimal DOM manipulation for smooth animations
- CSS-based animations over JavaScript where possible
- Responsive design patterns for cross-device compatibility