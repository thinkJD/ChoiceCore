import yaml from './vendor/js-yaml.mjs';
import { validateGame } from './validate.js';

export async function loadGameConfig(gameName, readText = fetchText) {
  if (!/^[\w-]+$/.test(gameName)) throw new Error(`Invalid game name "${gameName}"`);
  const basePath = `games/${gameName}/`;
  const readYaml = async path => yaml.load(await readText(basePath + path));
  const readAll = paths => Promise.all((paths ?? []).map(async file => ({ file, data: await readYaml(file) })));

  const game = await readYaml('game.yaml');
  const [cards, boosters, stories] = await Promise.all([
    readAll(game.load.cards), readAll(game.load.boosters), readAll(game.load.stories),
  ]);

  const config = {
    ...game,
    basePath,
    imagePath: basePath + (game.assets?.base_path ?? ''),
    powers: game.powers.map(normalizePower),
    cards: cards.map(({ data }) => data),
    boosters: boosters.map(({ data }) => data),
    stories: stories.map(({ data }) => data),
  };
  const errors = validateGame(config, { cards, stories });
  if (errors.length) throw new Error(`Invalid content in "${gameName}":\n${errors.join('\n')}`);
  return config;
}

async function fetchText(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Failed to load ${path} (${response.status})`);
  return response.text();
}

function normalizePower(power) {
  const { name, min = 0, max = 100, start, ...rest } = typeof power === 'string' ? { name: power } : power;
  return { label: name, icon: '', ...rest, name, min, max, start: start ?? Math.round((min + max) / 2) };
}
