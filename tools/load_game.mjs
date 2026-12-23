import { readFile } from 'node:fs/promises';
import { loadGameConfig } from '../src/loader.js';

const root = new URL('../', import.meta.url);

export function loadGameFromDisk(gameName) {
  return loadGameConfig(gameName, path => readFile(new URL(path, root), 'utf8'));
}

export function seededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
