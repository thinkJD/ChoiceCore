const TUNES = {
  swipe: [[330, 0, 0.07], [494, 0.05, 0.09]],
  tick: [[620, 0, 0.03]],
  ending: [[392, 0, 0.16], [330, 0.16, 0.16], [262, 0.32, 0.4]],
};

export function createSound(isMuted) {
  let context = null;
  return function play(name) {
    if (isMuted() || !globalThis.AudioContext) return;
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume();
    for (const [frequency, delay, duration] of TUNES[name]) playNote(context, frequency, delay, duration);
  };
}

function playNote(context, frequency, delay, duration) {
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.12, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}
