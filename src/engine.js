const DEFAULT_OFFER_WINDOW = 4;
const DEFAULT_MIX_WINDOW = 15;

export class Engine {
  constructor(config, { rng = Math.random, state = null } = {}) {
    this.config = config;
    this.rng = rng;
    this.cardsById = indexCards(config);
    this.mainCardIds = mainDeckIds(config);
    if (state) this.restore(state);
    else this.reset();
  }

  reset() {
    this.powers = Object.fromEntries(this.config.powers.map(({ name, min, max, start }) => [name, { value: start, min, max }]));
    this.activeBoosters = [];
    this.deck = shuffle(this.mainCardIds, this.rng);
    this.stories = Object.fromEntries(this.config.stories.map(story => [story.id, { status: 'locked', pending: [] }]));
    this.cardCount = 0;
    this.currentCardId = this.config.entry_card;
  }

  get currentCard() {
    return this.cardsById.get(this.currentCardId);
  }

  preview(direction) {
    const totals = {};
    for (const effect of this.currentCard[direction].effects ?? []) {
      for (const [power, delta] of Object.entries(effect)) {
        if (this.powers[power]) totals[power] = (totals[power] ?? 0) + this.modifiedDelta(power, delta);
      }
    }
    return totals;
  }

  choose(direction) {
    const card = this.currentCard;
    const choice = card[direction];
    this.applyDeltas(this.preview(direction));
    this.tickBoosters();
    this.cardCount++;

    if (choice.booster) this.activateBooster(choice.booster);
    this.markPlayed(card.id);
    if (choice.accept_story) this.startStory(choice.accept_story);
    if (choice.reject_story) this.stories[choice.reject_story].status = 'resolved';
    this.unlockStories();
    if (choice.follow_up) this.deck.unshift(choice.follow_up);

    const ending = this.getEnding();
    if (ending) return { ending, routine: null };
    const routine = this.applyRoutine();
    this.draw();
    return { ending: null, routine };
  }

  applyRoutine() {
    const { every_cards: everyCards, effects = [] } = this.config.routine ?? {};
    if (!everyCards || this.cardCount % everyCards !== 0) return null;
    const changes = {};
    for (const [name, delta] of effects.flatMap(Object.entries)) {
      const power = this.powers[name];
      const target = power.value + this.modifiedDelta(name, delta);
      const next = Math.max(power.min + 1, Math.min(this.capFor(name) - 1, target));
      changes[name] = next - power.value;
      power.value = next;
    }
    return changes;
  }

  draw() {
    if (this.deck.length === 0) this.refillDeck();
    this.currentCardId = this.deck.shift();
  }

  getEnding() {
    for (const { name, min } of this.config.powers) {
      const { value } = this.powers[name];
      if (value <= min) return { power: name, boundary: 'min' };
      if (value >= this.capFor(name)) return { power: name, boundary: 'max' };
    }
    return null;
  }

  snapshot() {
    const { powers, activeBoosters, deck, stories, cardCount, currentCardId } = this;
    return structuredClone({ powers, activeBoosters, deck, stories, cardCount, currentCardId });
  }

  restore(state) {
    const knownIds = [...state.deck, state.currentCardId, ...Object.values(state.stories).flatMap(story => story.pending)];
    const isCompatible = knownIds.every(id => this.cardsById.has(id))
      && sameKeys(state.powers, this.config.powers.map(power => power.name))
      && sameKeys(state.stories, this.config.stories.map(story => story.id));
    if (!isCompatible) throw new Error('Saved state does not match the current game content');
    Object.assign(this, structuredClone(state));
  }

  applyDeltas(deltas) {
    for (const [name, delta] of Object.entries(deltas)) {
      const power = this.powers[name];
      power.value = Math.max(power.min, Math.min(this.capFor(name), power.value + delta));
    }
  }

  get intensity() {
    const { every_cards: everyCards = Infinity, step = 0 } = this.config.escalation ?? {};
    return 1 + step * Math.floor(this.cardCount / everyCards);
  }

  resistance(powerName, delta) {
    const { value, min, max } = this.powers[powerName];
    const offset = (2 * value - min - max) / (max - min);
    return 1 - (this.config.damping ?? 0) * offset * Math.sign(delta);
  }

  modifiedDelta(powerName, delta) {
    const scaled = delta * this.intensity * this.resistance(powerName, delta);
    const rounded = Math.sign(delta) * Math.max(1, Math.round(Math.abs(scaled)));
    return this.activeBoosters.flatMap(booster => booster.modifiers).reduce((value, { effect_modifier: modifier }) => {
      if (!modifier || !matchesPower(modifier.power, powerName)) return value;
      const applies = modifier.type === (delta < 0 ? 'loss' : 'gain');
      return applies ? Math.round(value * modifier.multiplier) : value;
    }, delta ? rounded : 0);
  }

  capFor(powerName) {
    const caps = this.activeBoosters.flatMap(booster => booster.modifiers)
      .filter(({ power_cap: cap }) => cap && matchesPower(cap.power, powerName))
      .map(({ power_cap: cap }) => cap.value);
    return Math.max(this.powers[powerName].max, ...caps);
  }

  activateBooster(boosterId) {
    const booster = this.config.boosters.find(({ id }) => id === boosterId);
    this.activeBoosters.push({ ...booster, remaining: booster.duration });
  }

  tickBoosters() {
    this.activeBoosters = this.activeBoosters
      .map(booster => ({ ...booster, remaining: booster.remaining - 1 }))
      .filter(booster => booster.remaining > 0);
  }

  unlockStories() {
    for (const story of this.config.stories) {
      if (this.stories[story.id].status !== 'locked' || !this.isUnlocked(story)) continue;
      if (story.trigger_cards?.length) this.offerStory(story);
      else this.startStory(story.id);
    }
  }

  isUnlocked({ trigger = {} }) {
    return this.cardCount >= (trigger.after_cards ?? 0)
      && (trigger.requires_story_completed ?? []).every(id => this.stories[id].status === 'resolved');
  }

  offerStory(story) {
    this.stories[story.id].status = 'offered';
    for (const card of story.trigger_cards) this.insertWithin(story.offer_window ?? DEFAULT_OFFER_WINDOW, card.id);
  }

  startStory(storyId) {
    const story = this.config.stories.find(({ id }) => id === storyId);
    const pending = story.story_cards ? this.mixStoryCards(story) : this.insertSequence(story);
    this.stories[storyId] = { status: pending.length ? 'active' : 'resolved', pending };
  }

  mixStoryCards(story) {
    const drawn = story.story_cards.filter(card => this.rng() < (card.probability ?? 1));
    for (const card of drawn) this.insertWithin(card.mix_in_next ?? DEFAULT_MIX_WINDOW, card.id);
    return drawn.map(card => card.id);
  }

  insertSequence(story) {
    const ids = (story.cards ?? []).map(cardId);
    const reach = Math.min(story.insert_window ?? 0, this.deck.length);
    const positions = ids.map(() => this.randomInt(reach + 1)).sort((a, b) => a - b);
    ids.forEach((id, index) => this.deck.splice(positions[index] + index, 0, id));
    return ids;
  }

  insertWithin(window, id) {
    if (this.deck.length === 0) this.refillDeck();
    this.deck.splice(this.randomInt(Math.min(window, this.deck.length) + 1), 0, id);
  }

  markPlayed(playedId) {
    for (const progress of Object.values(this.stories)) {
      if (progress.status !== 'active') continue;
      progress.pending = progress.pending.filter(id => id !== playedId);
      if (progress.pending.length === 0) progress.status = 'resolved';
    }
  }

  refillDeck() {
    const candidates = this.mainCardIds.filter(id => id !== this.currentCardId);
    this.deck = shuffle(candidates.length ? candidates : this.mainCardIds, this.rng);
  }

  randomInt(limit) {
    return Math.floor(this.rng() * limit);
  }
}

function indexCards(config) {
  const cards = new Map(config.cards.map(card => [card.id, card]));
  for (const story of config.stories) {
    for (const card of [...(story.trigger_cards ?? []), ...(story.story_cards ?? []), ...(story.cards ?? [])]) {
      if (typeof card === 'object') cards.set(card.id, { ...card, story: story.id });
    }
  }
  return cards;
}

function mainDeckIds(config) {
  const excluded = new Set([config.entry_card, ...config.stories.flatMap(story => (story.cards ?? []).map(cardId))]);
  return config.cards.map(card => card.id).filter(id => !excluded.has(id));
}

function cardId(card) {
  return typeof card === 'string' ? card : card.id;
}

function matchesPower(pattern, powerName) {
  return pattern === '*' || pattern === powerName;
}

function sameKeys(object, keys) {
  return Object.keys(object).sort().join() === [...keys].sort().join();
}

function shuffle(items, rng) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
