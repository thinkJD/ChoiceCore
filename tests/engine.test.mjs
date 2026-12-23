import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Engine } from '../src/engine.js';
import { loadGameConfig } from '../src/loader.js';
import yaml from '../src/vendor/js-yaml.mjs';
import { loadGameFromDisk, seededRng } from '../tools/load_game.mjs';
import { reviewCard } from '../tools/review_cards.mjs';
import { validateGame } from '../src/validate.js';

const game = await loadGameFromDisk('eltern_simulator');
const withoutEndings = { ...game, powers: game.powers.map(power => ({ ...power, min: -1e9, max: 1e9, start: 0 })), escalation: undefined, routine: undefined };

test('every referenced image exists', () => {
  const cards = [...game.cards, ...game.stories.flatMap(story => [...(story.trigger_cards ?? []), ...(story.story_cards ?? [])])];
  const images = [...cards.map(card => card.image), ...game.powers.map(power => power.icon)];
  for (const image of images) assert.ok(existsSync(new URL(`../${game.imagePath}${image}`, import.meta.url)), image);
});

test('story cards appear only after their trigger was unlocked and accepted', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const engine = new Engine(withoutEndings, { rng: seededRng(seed) });
    const rng = seededRng(seed + 1000);
    const accepted = new Set();
    for (let step = 0; step < 120; step++) {
      const card = engine.currentCard;
      const story = game.stories.find(({ id }) => id === card.story);
      if (story?.trigger_cards.some(({ id }) => id === card.id)) {
        assert.ok(engine.cardCount >= story.trigger.after_cards, `${card.id} came too early`);
      } else if (story) {
        assert.ok(accepted.has(story.id), `${card.id} appeared without acceptance`);
      }
      const direction = rng() < 0.5 ? 'left' : 'right';
      if (card[direction].accept_story) accepted.add(card[direction].accept_story);
      engine.choose(direction);
    }
  }
});

test('story and entry cards never repeat, main cards only after the deck is used up', () => {
  const engine = new Engine(withoutEndings, { rng: seededRng(7) });
  const seen = new Map();
  for (let step = 0; step < 300; step++) {
    const { id } = engine.currentCard;
    seen.set(id, (seen.get(id) ?? 0) + 1);
    if (engine.mainCardIds.includes(id) && seen.get(id) === 2) {
      assert.ok(engine.mainCardIds.every(mainId => seen.has(mainId)), `${id} repeated too early`);
    }
    engine.choose(step % 2 ? 'left' : 'right');
  }
  for (const [id, count] of seen) if (!engine.mainCardIds.includes(id)) assert.equal(count, 1, id);
});

test('every story can be resolved, whether accepted or rejected', () => {
  for (const direction of ['left', 'right']) {
    const engine = new Engine(withoutEndings, { rng: seededRng(3) });
    for (let step = 0; step < 250; step++) engine.choose(direction);
    for (const [id, { status }] of Object.entries(engine.stories)) assert.equal(status, 'resolved', id);
  }
});

test('the preview matches the applied change', () => {
  const engine = new Engine({ ...withoutEndings, escalation: game.escalation }, { rng: seededRng(5) });
  for (let step = 0; step < 60; step++) {
    const before = structuredClone(engine.powers);
    const preview = engine.preview('left');
    engine.choose('left');
    for (const name of Object.keys(before)) assert.equal(engine.powers[name].value - before[name].value, preview[name] ?? 0);
  }
});

test('a restored snapshot continues the same run', () => {
  const engine = new Engine(game, { rng: seededRng(11) });
  for (let step = 0; step < 5; step++) engine.choose('left');
  const restored = new Engine(game, { state: JSON.parse(JSON.stringify(engine.snapshot())) });
  assert.deepEqual(restored.snapshot(), engine.snapshot());
  assert.throws(() => new Engine(game, { state: { ...engine.snapshot(), currentCardId: 'removed_card' } }));
});

test('a power at its limit ends the game', () => {
  const engine = new Engine(game, { rng: seededRng(1) });
  engine.powers.geld.value = 0;
  assert.deepEqual(engine.getEnding(), { power: 'geld', boundary: 'min' });
  engine.powers.geld.value = 100;
  assert.deepEqual(engine.getEnding(), { power: 'geld', boundary: 'max' });
});

test('the routine applies on schedule and never ends the game', () => {
  const engine = new Engine({ ...miniConfig(), routine: { every_cards: 2, effects: [{ p: -200 }] } });
  assert.equal(engine.choose('left').routine, null);
  const { ending, routine } = engine.choose('left');
  assert.equal(ending, null);
  assert.deepEqual(routine, { p: -49 });
  assert.equal(engine.powers.p.value, 1);
});

test('damping weakens effects towards the nearer limit and strengthens those away from it', () => {
  const engine = new Engine({ ...miniConfig(), damping: 0.5 });
  assert.equal(engine.preview('right').p, -10);
  engine.powers.p.value = 90;
  assert.equal(engine.preview('right').p, -14);
  engine.powers.p.value = 10;
  assert.equal(engine.preview('right').p, -6);
});

test('boosters change effects, are previewed and expire', () => {
  const engine = new Engine({ ...miniConfig(), boosters: [{ id: 'calm', duration: 2, modifiers: [{ effect_modifier: { power: 'p', type: 'loss', multiplier: 0.5 } }] }] });
  engine.choose('left');
  assert.equal(engine.preview('right').p, -5);
  engine.choose('right');
  engine.choose('right');
  assert.equal(engine.preview('right').p, -10);
});

test('legacy sequential stories keep their order', () => {
  const step = id => ({ id, description: id, left: { label: 'l' }, right: { label: 'r' } });
  for (let seed = 1; seed <= 50; seed++) {
    const config = { ...miniConfig(), stories: [{ id: 's', trigger: { after_cards: 1 }, insert_window: 3, cards: [step('one'), step('two'), step('three')] }] };
    const engine = new Engine(config, { rng: seededRng(seed) });
    const order = [];
    for (let i = 0; i < 12; i++) { engine.choose('left'); order.push(engine.currentCardId); }
    assert.deepEqual(order.filter(id => ['one', 'two', 'three'].includes(id)), ['one', 'two', 'three']);
  }
});

test('broken content is rejected with file and reason', async () => {
  const files = {
    'games/demo/game.yaml': 'entry_card: a\npowers: [p]\nload: { cards: [a.yaml] }',
    'games/demo/a.yaml': 'id: a\ndescription: d\nleft_choice: { text: x }\nright: { label: r, effects: [{ q: 1 }] }',
  };
  await assert.rejects(loadGameConfig('demo', async path => files[path]), error =>
    error.message.includes('a.yaml (a): left.label is missing') && error.message.includes('unknown power "q"'));
});

test('the examples in the card guide are valid and follow its own rules', () => {
  const guide = readFileSync(new URL('../CARD_GENERATION_GUIDE.md', import.meta.url), 'utf8');
  const examples = [...guide.matchAll(/```yaml\n([\s\S]*?)```/g)].map(([, source]) => yaml.load(source));
  const cards = examples.filter(example => example.left);
  const stories = examples.filter(example => example.trigger);
  assert.equal(cards.length + stories.length, examples.length);
  const located = { cards: cards.map(data => ({ file: 'guide', data })), stories: stories.map(data => ({ file: 'guide', data })) };
  assert.deepEqual(validateGame({ ...game, cards, stories, entry_card: cards[0].id }, located), []);
  for (const card of [...cards, ...stories.flatMap(story => [...story.trigger_cards, ...story.story_cards])]) {
    assert.deepEqual(reviewCard(card, game.powers.map(power => power.name)), [], card.id);
    assert.ok(existsSync(new URL(`../${game.imagePath}${card.image}`, import.meta.url)), card.image);
  }
});

function miniConfig() {
  const card = id => ({ id, description: id, left: { label: 'l', effects: [], booster: id === 'start' ? 'calm' : undefined }, right: { label: 'r', effects: [{ p: -10 }] } });
  return { entry_card: 'start', powers: [{ name: 'p', min: 0, max: 100, start: 50 }], cards: ['start', 'a', 'b', 'c', 'd'].map(card), stories: [], boosters: [{ id: 'calm', duration: 1, modifiers: [] }] };
}
