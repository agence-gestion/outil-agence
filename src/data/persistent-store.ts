import { useSyncExternalStore } from 'react';

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** Valeur gardée dans le navigateur et partagée entre les écrans. */
export function createPersistentStore<T>(key: string, initial: () => T) {
  let value = read<T>(key) ?? initial();
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = () => value;
  const update = (change: (current: T) => T) => {
    value = change(value);
    localStorage.setItem(key, JSON.stringify(value));
    for (const listener of listeners) listener();
  };
  return { get, update, use: () => useSyncExternalStore(subscribe, get) };
}
