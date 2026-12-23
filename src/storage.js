const EMPTY_PROFILE = { best: 0, endings: [], muted: false, run: null };

export function openProfile(gameName, storage = safeLocalStorage()) {
  const key = `choicecore:${gameName}`;
  const profile = { ...EMPTY_PROFILE, ...read(storage, key) };
  return {
    data: profile,
    update(changes) {
      Object.assign(profile, changes);
      try {
        storage?.setItem(key, JSON.stringify(profile));
      } catch (error) {
        console.warn('Progress could not be saved', error);
      }
    },
  };
}

function read(storage, key) {
  try {
    return JSON.parse(storage?.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function safeLocalStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
