# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ChoiceCore is a minimalist game engine for narrative games with binary choices, inspired by Reigns. Games are loaded as plugins via URL parameters (e.g., `?game=eltern_simulator`). The engine features swipe, keyboard and button input, effect previews, saved runs and offline play.

## Featured Game: Eltern Simulator

**Eltern Simulator** is a complete German parenting simulation game with:
- 🇩🇪 Full German language content and authentic parenting scenarios
- 🎯 4-power system: `geld` (money), `kinder_glueck` (children's happiness), `eltern_nerven` (parent's nerves), `kinder_gesundheit` (children's health)
- 📖 Complex story sequences with proper narrative flow and dependencies
- 👆 Swipe, tap or arrow keys, with exact effect previews
- 📱 Layouts for phones, landscape and desktop
- 🎪 Multiple interconnected story arcs including morning routines, pet adventures, and birthday celebrations

## Architecture

Static site, no build step, no backend, no third-party requests. The YAML parser and fonts are vendored.

- `src/main.js` - Wires engine, view, input, storage and offline support together
- `src/engine.js` - Pure game logic without DOM access: powers, deck, stories, boosters, escalation, snapshots. Takes an injectable `rng`
- `src/loader.js` - Loads `game.yaml` and its manifests, normalizes powers, rejects invalid content
- `src/validate.js` - Content checks; errors name the file, card and reason
- `src/view.js` - All rendering and animation
- `src/swipe.js`, `src/sound.js`, `src/storage.js`, `src/strings.js` - Drag input, WebAudio, localStorage profile, UI texts (de/en)
- `sw.js` - Network-first service worker; the page sends it the list of files to cache

## Key Concepts

- **Cards**: Two choices (`left`/`right`), each with `label` and a list of `effects`. `title` is optional
- **Powers**: `label`, `icon`, `min`, `max`, optional `start`, and `endings.min/max` with `title` and `texts`, all in `game.yaml`
- **Game over**: A power reaches its min or max
- **Escalation**: `escalation: {every_cards, step}` in `game.yaml` makes effects grow during a run. Previews include it
- **Damping**: `damping` weakens effects towards the nearer limit and strengthens those away from it
- **Routine**: `routine: {every_cards, text, effects}` applies a recurring change, shown on the meters. It never ends the game
- **Story states**: `locked` → `offered` → `active` → `resolved`
  - `locked` until `after_cards` and `requires_story_completed` are met; only then does the trigger card enter the deck
  - Rejecting resolves a story. Accepting draws its `story_cards` by `probability`; it resolves once all drawn cards were played
  - Both outcomes satisfy `requires_story_completed`
- **Story cards** live only in story YAML files and never repeat. Main deck cards repeat only after the deck is used up

## Development Commands

```bash
npx serve                  # play at the printed URL
npm test                   # engine and content tests, no install needed
npm run test:browser       # Playwright tests; set CHROMIUM_PATH to use a system Chromium (needed on NixOS)
npm run simulate           # balance report for random and careful play
npm run cards -- eltern_simulator <id>  # review cards against the guide; --list prints all cards
```

Run `npm run simulate` after changing effects. Current targets: random play lasts a median of 25-35 cards, careful play 70-90, every ending occurs and none exceeds about 40% of runs.

## Working with Eltern Simulator

The game implements sophisticated German parenting scenarios with authentic language and situations:

**Sample Story Flow:**
1. After 1 card, `morgen_stress` is offered; accepting may add `hausaufgaben_drama`
2. After 2 cards, `schlange_wunsch` can start the snake story
3. `teenager_krise`, `krankes_kind`, `geburtstag_einladung` and `kita_alltag` depend on earlier stories

**Power Management:**
- `geld`: 0-100 (money for family expenses)
- `kinder_glueck`: 0-100 (children's happiness and satisfaction)
- `eltern_nerven`: 0-100 (parent's stress and patience levels)
- `kinder_gesundheit`: 0-100 (children's physical and mental health)

## YAML Schema Notes

- All file references in `game.yaml` must be explicit manifests (no auto-discovery)
- Powers support custom min/max values: `{name: geld, min: 0, max: 100}`
- Card effects use object syntax: `{power_name: +/-value}` or `{power_name: value}`
- Story triggers support `after_cards` count and `requires_story_completed` arrays
- Images are file names relative to `assets.base_path`

## Creating New Games

1. Study `games/eltern_simulator/` structure and content
2. Follow [CARD_GENERATION_GUIDE.md](CARD_GENERATION_GUIDE.md) for detailed instructions
3. Use authentic language and scenarios for target audience
4. Implement proper story dependencies and narrative flow
5. Test thoroughly with automated testing suite
6. Ensure responsive design compatibility
