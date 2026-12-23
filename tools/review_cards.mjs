import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadGameFromDisk } from './load_game.mjs';

const LIMITS = { title: [8, 36], description: [80, 170], label: [8, 40], word: 16, effects: [2, 4], effect: 18, total: [8, 30] };
const SIDES = ['left', 'right'];

export function reviewCard(card, powerNames) {
  const warnings = [];
  checkLength('title', card.title ?? '', LIMITS.title);
  checkLength('description', card.description, LIMITS.description);
  const totals = SIDES.map(side => sumEffects(card[side]));

  SIDES.forEach((side, index) => {
    const { label } = card[side];
    const values = Object.values(totals[index]);
    const total = values.reduce((sum, value) => sum + Math.abs(value), 0);
    checkLength(`${side} label`, label, LIMITS.label);
    const longWord = label.split(/[\s-]+/).find(word => word.length > LIMITS.word);
    if (longWord) warnings.push(`${side} label has a word over ${LIMITS.word} characters: ${longWord}`);
    if (values.length < LIMITS.effects[0] || values.length > LIMITS.effects[1]) warnings.push(`${side} affects ${values.length} powers, expected ${LIMITS.effects.join('-')}`);
    if (values.some(value => Math.abs(value) > LIMITS.effect)) warnings.push(`${side} has an effect above ${LIMITS.effect}`);
    if (total < LIMITS.total[0] || total > LIMITS.total[1]) warnings.push(`${side} moves ${total} points in total, expected ${LIMITS.total.join('-')}`);
    if (!values.some(value => value < 0)) warnings.push(`${side} has no cost`);
    if (!values.some(value => value > 0)) warnings.push(`${side} has no benefit`);
  });

  const differences = powerNames.map(name => (totals[0][name] ?? 0) - (totals[1][name] ?? 0));
  if (differences.every(value => value >= 0)) warnings.push('left is at least as good as right for every power');
  else if (differences.every(value => value <= 0)) warnings.push('right is at least as good as left for every power');
  return warnings;

  function checkLength(name, text, [min, max]) {
    if (text.length < min || text.length > max) warnings.push(`${name} has ${text.length} characters, expected ${min}-${max}`);
  }
}

function sumEffects(choice) {
  const totals = {};
  for (const [power, delta] of (choice.effects ?? []).flatMap(Object.entries)) totals[power] = (totals[power] ?? 0) + delta;
  return totals;
}

async function main([gameName = 'eltern_simulator', ...args]) {
  const root = new URL(`../games/${gameName}/`, import.meta.url);
  const config = await loadGameFromDisk(gameName);
  const cards = [...config.cards, ...config.stories.flatMap(story => [...(story.trigger_cards ?? []), ...(story.story_cards ?? [])])];

  if (args.includes('--list')) {
    for (const card of cards) console.log(`${card.id}: ${card.title ? `${card.title}. ` : ''}${card.description}`);
    return;
  }

  const unknown = args.filter(id => !cards.some(card => card.id === id));
  const unregistered = ['cards', 'stories'].flatMap(folder => readdirSync(new URL(`${folder}/`, root)).map(file => `${folder}/${file}`))
    .filter(file => file.endsWith('.yaml') && !config.load[folderKey(file)].includes(file));
  for (const file of unregistered) console.log(`${file}: not registered in game.yaml`);
  for (const id of unknown) console.log(`${id}: no such card is loaded`);

  let flagged = unregistered.length + unknown.length;
  for (const card of cards.filter(({ id }) => !args.length || args.includes(id))) {
    const warnings = reviewCard(card, config.powers.map(power => power.name));
    const image = card.image ?? 'placeholder.svg';
    if (!existsSync(new URL(`${config.assets?.base_path ?? ''}${image}`, root))) warnings.push(`image ${image} does not exist`);
    if (!warnings.length) continue;
    flagged++;
    console.log(`${card.id}\n${warnings.map(warning => `  - ${warning}`).join('\n')}`);
  }
  console.log(flagged ? `\n${flagged} to look at` : 'All good');
  if (args.length && flagged) process.exitCode = 1;
}

function folderKey(file) {
  return file.split('/')[0];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
