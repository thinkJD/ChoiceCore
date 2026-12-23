import { Engine } from './engine.js';
import { loadGameConfig } from './loader.js';
import { createSound } from './sound.js';
import { openProfile } from './storage.js';
import { stringsFor } from './strings.js';
import { enableSwipe } from './swipe.js';
import { View } from './view.js';

const DEFAULT_GAME = 'eltern_simulator';
const byId = id => document.getElementById(id);

start().catch(showLoadError);

async function start() {
  const gameName = new URLSearchParams(location.search).get('game') ?? DEFAULT_GAME;
  const config = await loadGameConfig(gameName);
  const strings = stringsFor(config.lang);
  document.documentElement.lang = config.lang ?? 'en';
  document.title = config.name;

  const profile = openProfile(gameName);
  const engine = resumeOrCreate(config, profile);
  const view = new View(config, strings);
  const play = createSound(() => profile.data.muted);
  let isBusy = false;
  let previewed = null;
  let shareText = '';

  view.showMuted(profile.data.muted);
  showCurrentCard();
  byId('app').hidden = false;
  byId('loading').hidden = true;
  view.fitChoices();
  bindControls();
  document.fonts.ready.then(() => view.fitChoices());
  enableOfflinePlay(config);

  function showCurrentCard() {
    previewed = null;
    view.showPowers(engine.powers);
    view.showStatus(engine.cardCount, profile.data.best);
    view.showCard(engine.currentCard, { isEntry: engine.currentCard.id === config.entry_card });
  }

  function preview(direction) {
    if (isBusy || direction === previewed) return;
    previewed = direction;
    if (direction) play('tick');
    view.showPreview(direction, direction ? engine.preview(direction) : {}, direction ? engine.currentCard[direction].label : '');
  }

  async function choose(direction) {
    if (isBusy) return;
    preview(direction);
    isBusy = true;
    const { ending, routine } = engine.choose(direction);
    play('swipe');
    navigator.vibrate?.(12);
    view.showPowers(engine.powers);
    if (!ending) profile.update({ run: engine.snapshot() });
    await view.throwCard(direction);
    if (ending) finish(ending);
    else showCurrentCard();
    isBusy = false;
    if (routine) view.showRoutine(config.routine.text, routine);
    else if (!ending) preview(pointedDirection());
  }

  function finish(ending) {
    const { cardCount } = engine;
    const isNewBest = cardCount > profile.data.best;
    const endings = [...new Set([...profile.data.endings, `${ending.power}:${ending.boundary}`])];
    profile.update({ run: null, endings, best: Math.max(cardCount, profile.data.best) });
    play('ending');
    view.showPreview(null);
    const title = view.showEnding(ending, { cardCount, isNewBest, best: profile.data.best, foundEndings: endings });
    shareText = strings.shareText(config.name, title, cardCount);
  }

  function restart() {
    engine.reset();
    profile.update({ run: null });
    showCurrentCard();
  }

  function bindControls() {
    const isPlaying = () => !isBusy && !byId('table').hidden && !byId('restart-dialog').open;
    for (const direction of ['left', 'right']) {
      const button = byId(`choice-${direction}`);
      button.addEventListener('click', () => choose(direction));
      button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') preview(direction); });
      button.addEventListener('pointerleave', () => preview(null));
      button.addEventListener('focus', () => { if (button.matches(':focus-visible')) preview(direction); });
      button.addEventListener('blur', () => preview(null));
    }
    enableSwipe(byId('card'), { canSwipe: isPlaying, onPreview: preview, onCommit: choose });
    addEventListener('resize', () => view.fitChoices());
    addEventListener('keydown', event => {
      const direction = { ArrowLeft: 'left', ArrowRight: 'right' }[event.key];
      if (!direction || event.repeat || !isPlaying()) return;
      event.preventDefault();
      if (previewed === direction) choose(direction);
      else preview(direction);
    });
    byId('sound').addEventListener('click', () => {
      profile.update({ muted: !profile.data.muted });
      view.showMuted(profile.data.muted);
      play('tick');
    });
    byId('restart').addEventListener('click', () => { if (isPlaying()) byId('restart-dialog').showModal(); });
    byId('restart-dialog').addEventListener('close', event => { if (event.target.returnValue === 'restart') restart(); event.target.returnValue = ''; });
    byId('play-again').addEventListener('click', restart);
    byId('share').addEventListener('click', () => share(shareText, strings));
  }
}

function pointedDirection() {
  const selector = matchMedia('(hover: hover)').matches ? ':is(:hover, :focus-visible)' : ':focus-visible';
  return ['left', 'right'].find(direction => byId(`choice-${direction}`).matches(selector)) ?? null;
}

function resumeOrCreate(config, profile) {
  if (profile.data.run) {
    try {
      return new Engine(config, { state: profile.data.run });
    } catch (error) {
      console.warn('Saved run discarded:', error.message);
      profile.update({ run: null });
    }
  }
  return new Engine(config);
}

async function share(text, strings) {
  const url = location.href;
  try {
    if (navigator.share) {
      await navigator.share({ text, url });
      return;
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    byId('share').textContent = strings.copied;
    setTimeout(() => { byId('share').textContent = strings.share; }, 1800);
  } catch (error) {
    if (error.name !== 'AbortError') console.warn('Sharing failed', error);
  }
}

async function enableOfflinePlay(config) {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('sw.js');
    const { active } = await navigator.serviceWorker.ready;
    const images = [...config.cards, ...config.stories.flatMap(story => [...(story.trigger_cards ?? []), ...(story.story_cards ?? [])])]
      .filter(card => card.image).map(card => new URL(config.imagePath + card.image, location.href).href);
    const loaded = performance.getEntriesByType('resource').map(entry => entry.name);
    const pages = [location.origin + location.pathname, location.href];
    active.postMessage({ type: 'cache', urls: [...new Set([...pages, ...loaded, ...images])].filter(url => url.startsWith(location.origin)) });
  } catch (error) {
    console.warn('Offline play is unavailable', error);
  }
}

function showLoadError(error) {
  console.error(error);
  const strings = stringsFor(document.documentElement.lang);
  const retry = document.createElement('button');
  retry.textContent = strings.retry;
  retry.addEventListener('click', () => location.reload());
  byId('loading').replaceChildren(strings.loadError, retry);
  byId('loading').hidden = false;
}
