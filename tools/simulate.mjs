import { Engine } from '../src/engine.js';
import { loadGameFromDisk, seededRng } from './load_game.mjs';

const MAX_CARDS = 500;
const [gameName = 'eltern_simulator', runs = '1500'] = process.argv.slice(2);
const config = await loadGameFromDisk(gameName);
Object.assign(config, JSON.parse(process.env.OVERRIDES ?? '{}'));

console.log('mean effect per choice:', meanEffects(config));
for (const [name, policy] of Object.entries({ random: randomPolicy, careful: carefulPolicy })) {
  report(name, Array.from({ length: Number(runs) }, (_, seed) => play(config, policy, seededRng(seed + 1))));
}

function play(gameConfig, policy, rng) {
  const engine = new Engine(gameConfig, { rng });
  let ending = null;
  while (!ending && engine.cardCount < MAX_CARDS) ({ ending } = engine.choose(policy(engine, rng)));
  const resolved = Object.entries(engine.stories).filter(([, story]) => story.status === 'resolved').map(([id]) => id);
  return { cards: engine.cardCount, ending: ending ? `${ending.power}:${ending.boundary}` : 'survived', resolved };
}

function randomPolicy(_engine, rng) {
  return rng() < 0.5 ? 'left' : 'right';
}

function carefulPolicy(engine, rng) {
  const imbalance = direction => {
    const deltas = engine.preview(direction);
    return engine.config.powers.reduce((sum, { name, min, max }) => {
      const distance = (engine.powers[name].value + (deltas[name] ?? 0) - (min + max) / 2) / ((max - min) / 2);
      return sum + distance ** 4;
    }, 0);
  };
  return rng() < 0.15 ? randomPolicy(engine, rng) : imbalance('left') <= imbalance('right') ? 'left' : 'right';
}

function report(name, results) {
  const lengths = results.map(result => result.cards).sort((a, b) => a - b);
  const quantile = q => lengths[Math.min(lengths.length - 1, Math.floor(lengths.length * q))];
  console.log(`\n${name}: p10 ${quantile(0.1)}, median ${quantile(0.5)}, p90 ${quantile(0.9)}, max ${lengths.at(-1)}`);
  console.log('  endings:', shares(results.map(result => result.ending), results.length));
  console.log('  stories resolved:', shares(results.flatMap(result => result.resolved), results.length));
}

function shares(items, total) {
  const counts = {};
  for (const item of items) counts[item] = (counts[item] ?? 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([key, count]) => [key, `${((100 * count) / total).toFixed(1)}%`]));
}

function meanEffects({ cards, stories, powers }) {
  const choices = [...cards, ...stories.flatMap(story => [...(story.trigger_cards ?? []), ...(story.story_cards ?? [])])]
    .flatMap(card => [card.left, card.right]);
  return Object.fromEntries(powers.map(({ name }) => {
    const deltas = choices.map(choice => (choice.effects ?? []).reduce((sum, effect) => sum + (effect[name] ?? 0), 0));
    return [name, Number((deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length).toFixed(2))];
  }));
}
