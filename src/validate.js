export function validateGame(config, { cards, stories }) {
  const errors = [];
  const powerNames = new Set(config.powers.map(power => power.name));
  const storyIds = new Set(config.stories.map(story => story.id));
  const boosterIds = new Set(config.boosters.map(booster => booster.id));
  const located = [
    ...cards.map(({ file, data }) => ({ file, card: data })),
    ...stories.flatMap(({ file, data }) => embeddedCards(data).map(card => ({ file, card }))),
  ];
  const cardIds = new Set();

  for (const { file, card } of located) {
    const report = message => errors.push(`${file} (${card?.id ?? 'no id'}): ${message}`);
    if (!card?.id) { report('missing id'); continue; }
    if (cardIds.has(card.id)) report('duplicate card id');
    cardIds.add(card.id);
    if (!card.description) report('missing description');
    for (const side of ['left', 'right']) validateChoice(card[side], side, report);
  }

  for (const { file, card } of located) {
    for (const side of ['left', 'right']) {
      const followUp = card?.[side]?.follow_up;
      if (followUp && !cardIds.has(followUp)) errors.push(`${file} (${card.id}): unknown follow_up "${followUp}"`);
    }
  }

  for (const { file, data: story } of stories) {
    for (const id of story.trigger?.requires_story_completed ?? []) {
      if (!storyIds.has(id)) errors.push(`${file}: requires unknown story "${id}"`);
    }
    for (const card of story.cards ?? []) {
      if (typeof card === 'string' && !cardIds.has(card)) errors.push(`${file}: unknown card "${card}"`);
    }
    for (const card of story.trigger_cards ?? []) {
      for (const side of ['left', 'right']) {
        if (!card[side]?.accept_story && !card[side]?.reject_story) errors.push(`${file} (${card.id}): ${side} must accept or reject a story`);
      }
    }
  }

  for (const [power, delta] of (config.routine?.effects ?? []).flatMap(Object.entries)) {
    if (!powerNames.has(power) || !Number.isFinite(delta)) errors.push(`game.yaml: invalid routine effect "${power}: ${delta}"`);
  }

  if (!cardIds.has(config.entry_card)) errors.push(`game.yaml: unknown entry_card "${config.entry_card}"`);
  return errors;

  function validateChoice(choice, side, report) {
    if (!choice?.label) { report(`${side}.label is missing`); return; }
    if (choice.effects && !Array.isArray(choice.effects)) { report(`${side}.effects must be a list`); return; }
    for (const [power, delta] of (choice.effects ?? []).flatMap(Object.entries)) {
      if (!powerNames.has(power)) report(`${side} affects unknown power "${power}"`);
      if (!Number.isFinite(delta)) report(`${side} effect on "${power}" is not a number`);
    }
    for (const key of ['accept_story', 'reject_story']) {
      if (choice[key] && !storyIds.has(choice[key])) report(`${side}.${key} names unknown story "${choice[key]}"`);
    }
    if (choice.booster && !boosterIds.has(choice.booster)) report(`${side} names unknown booster "${choice.booster}"`);
  }
}

function embeddedCards(story) {
  return [...(story.trigger_cards ?? []), ...(story.story_cards ?? []), ...(story.cards ?? [])].filter(card => typeof card === 'object');
}
