const DANGER_MARGIN = 0.15;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const byId = id => document.getElementById(id);

export class View {
  constructor(config, strings) {
    this.config = config;
    this.strings = strings;
    this.card = byId('card');
    this.buttons = { left: byId('choice-left'), right: byId('choice-right') };
    this.meters = new Map(config.powers.map(power => [power.name, createMeter(power, config.imagePath)]));
    byId('meters').replaceChildren(...[...this.meters.values()].map(meter => meter.root));
    byId('restart').setAttribute('aria-label', strings.restart);
    byId('restart-question').textContent = strings.restartQuestion;
    byId('restart-cancel').textContent = strings.cancel;
    byId('restart-confirm').textContent = strings.restart;
    byId('play-again').textContent = strings.playAgain;
    byId('share').textContent = strings.share;
  }

  showCard(card, { isEntry }) {
    const story = this.config.stories.find(({ id }) => id === card.story);
    byId('table').hidden = false;
    byId('ending').hidden = true;
    byId('restart').hidden = false;
    setText('hint', isEntry ? this.strings.hint : '');
    setText('card-story', story?.title);
    setText('card-title', card.title ?? (isEntry ? this.config.name : ''));
    byId('card-text').textContent = card.description;
    byId('card-image').src = this.config.imagePath + (card.image ?? 'placeholder.svg');
    for (const side of ['left', 'right']) this.buttons[side].querySelector('.label').textContent = card[side].label;
    this.fitChoices();
    this.card.style.removeProperty('--drag');
    this.card.style.removeProperty('--tilt');
    byId('card-body').scrollTop = 0;
    this.showPreview(null);
    animate(this.card, [{ transform: 'translateY(14px) scale(.94)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], 220);
  }

  fitChoices() {
    for (const button of Object.values(this.buttons)) {
      const label = button.querySelector('.label');
      label.style.fontSize = '';
      if (label.scrollWidth <= label.clientWidth) continue;
      const size = parseFloat(getComputedStyle(label).fontSize);
      label.style.fontSize = `${Math.floor(size * (label.clientWidth / label.scrollWidth) * 10) / 10 - 0.2}px`;
    }
  }

  showStatus(cardCount, best) {
    byId('counter').textContent = `${this.strings.card} ${cardCount + 1}`;
    setText('best', best ? `${this.strings.best} ${best}` : '');
  }

  showPowers(powers) {
    for (const [name, { value, min, max }] of Object.entries(powers)) {
      const { root, number } = this.meters.get(name);
      const level = Math.max(0, Math.min(1, (value - min) / (max - min)));
      root.style.setProperty('--level', level);
      root.classList.toggle('danger', level <= DANGER_MARGIN || level >= 1 - DANGER_MARGIN);
      number.textContent = value;
    }
  }

  showPreview(direction, deltas = {}, label = '') {
    this.card.dataset.preview = direction ?? '';
    byId('card-answer').textContent = label;
    for (const [side, button] of Object.entries(this.buttons)) button.classList.toggle('active', side === direction);
    this.showChanges(deltas);
  }

  showRoutine(text, changes) {
    setText('hint', text);
    this.showChanges(changes);
  }

  showChanges(deltas) {
    for (const [name, { root, delta }] of this.meters) {
      const change = deltas[name] ?? 0;
      root.dataset.change = change > 0 ? 'gain' : change < 0 ? 'loss' : '';
      delta.textContent = change ? `${change > 0 ? '+' : '−'}${Math.abs(change)}` : '';
    }
  }

  async throwCard(direction) {
    const sign = direction === 'left' ? -1 : 1;
    const from = getComputedStyle(this.card).transform;
    await animate(this.card, [
      { transform: from, opacity: 1 },
      { transform: `translateX(${sign * 110}%) rotate(${sign * 18}deg)`, opacity: 0 },
    ], 260);
  }

  showEnding({ power: powerName, boundary }, { cardCount, best, isNewBest, foundEndings }) {
    const power = this.config.powers.find(({ name }) => name === powerName);
    const ending = power.endings?.[boundary];
    const boundaryText = boundary === 'min' ? this.strings.tooLow : this.strings.tooHigh;
    const title = ending?.title ?? `${power.label} ${boundaryText}`;
    byId('table').hidden = true;
    byId('hint').hidden = true;
    byId('ending').hidden = false;
    byId('restart').hidden = true;
    byId('ending-icon').src = this.config.imagePath + power.icon;
    byId('ending-icon').className = boundary;
    byId('ending-reason').textContent = `${power.label} ${boundaryText}`;
    byId('ending-title').textContent = title;
    byId('ending-text').textContent = pickRandom(ending?.texts ?? ['']);
    byId('ending-score').textContent = this.strings.cardsPlayed(cardCount);
    byId('ending-best').textContent = isNewBest ? this.strings.newBest : `${this.strings.best}: ${best}`;
    this.showEndingCollection(foundEndings);
    animate(byId('ending'), [{ transform: 'scale(.9) rotate(-2deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320);
    byId('ending-title').focus({ preventScroll: true });
    return title;
  }

  showEndingCollection(foundEndings) {
    const all = this.config.powers.flatMap(power => ['min', 'max'].map(boundary => ({ power, boundary, key: `${power.name}:${boundary}` })));
    byId('collection-label').textContent = this.strings.endings(foundEndings.length, all.length);
    byId('collection').replaceChildren(...all.map(({ power, boundary, key }) => {
      const isFound = foundEndings.includes(key);
      const item = element('li', isFound ? `found ${boundary}` : boundary);
      const title = isFound ? power.endings?.[boundary]?.title ?? power.label : '???';
      item.title = title;
      item.append(isFound ? icon(this.config.imagePath + power.icon, title) : '?');
      return item;
    }));
  }

  showMuted(isMuted) {
    byId('sound').setAttribute('aria-label', isMuted ? this.strings.soundOn : this.strings.soundOff);
    byId('sound').classList.toggle('muted', isMuted);
  }
}

function createMeter({ label, icon: iconFile }, imagePath) {
  const root = element('div', 'meter');
  const gauge = element('div', 'gauge');
  const delta = element('span', 'delta');
  const number = element('span', 'number');
  const name = element('span', 'name');
  name.textContent = label;
  if (iconFile) {
    const empty = icon(imagePath + iconFile);
    const full = icon(imagePath + iconFile);
    empty.className = 'empty';
    full.className = 'full';
    gauge.append(empty, full);
  }
  gauge.append(delta);
  root.append(gauge, name, number);
  return { root, number, delta };
}

function icon(src, alt = '') {
  const image = element('img');
  image.src = src;
  image.alt = alt;
  image.draggable = false;
  return image;
}

function element(tag, className = '') {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function setText(id, text) {
  byId(id).textContent = text ?? '';
  byId(id).hidden = !text;
}

function animate(node, keyframes, duration) {
  if (reducedMotion.matches) return Promise.resolve();
  return node.animate(keyframes, { duration, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.catch(() => {});
}

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}
