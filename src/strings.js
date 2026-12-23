const STRINGS = {
  de: {
    card: 'Karte', best: 'Rekord', newBest: 'Neuer Rekord!', cardsPlayed: count => `${count} ${count === 1 ? 'Karte' : 'Karten'} geschafft`,
    endings: (found, total) => `${found} von ${total} Enden entdeckt`, tooLow: 'aufgebraucht', tooHigh: 'am Anschlag',
    playAgain: 'Nochmal spielen', share: 'Teilen', copied: 'Kopiert!',
    shareText: (game, title, count) => `${game}: „${title}“ nach ${count} Karten. Wer hält länger durch?`,
    hint: 'Karte wischen oder Antwort antippen', restart: 'Neu starten', restartQuestion: 'Diese Runde aufgeben und von vorne beginnen?',
    cancel: 'Weiterspielen', soundOn: 'Ton einschalten', soundOff: 'Ton ausschalten', loadError: 'Das Spiel konnte nicht geladen werden.', retry: 'Erneut versuchen',
  },
  en: {
    card: 'Card', best: 'Best', newBest: 'New best!', cardsPlayed: count => `${count} ${count === 1 ? 'card' : 'cards'} survived`,
    endings: (found, total) => `${found} of ${total} endings found`, tooLow: 'used up', tooHigh: 'maxed out',
    playAgain: 'Play again', share: 'Share', copied: 'Copied!',
    shareText: (game, title, count) => `${game}: “${title}” after ${count} cards. Can you last longer?`,
    hint: 'Swipe the card or tap an answer', restart: 'Restart', restartQuestion: 'Give up this run and start over?',
    cancel: 'Keep playing', soundOn: 'Turn sound on', soundOff: 'Turn sound off', loadError: 'The game could not be loaded.', retry: 'Try again',
  },
};

export function stringsFor(lang) {
  return STRINGS[lang] ?? STRINGS.en;
}
