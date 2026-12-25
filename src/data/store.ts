import { useSyncExternalStore } from 'react';

/** Valeur partagée entre les écrans. */
export function createStore<T>(initial: T, onChange?: (value: T) => void) {
  let value = initial;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = () => value;
  const update = (change: (current: T) => T) => {
    value = change(value);
    onChange?.(value);
    for (const listener of listeners) listener();
  };
  return { get, update, use: () => useSyncExternalStore(subscribe, get) };
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** Même chose, gardée dans le navigateur. */
export const createPersistentStore = <T>(key: string, initial: () => T) =>
  createStore(read<T>(key) ?? initial(), (value) =>
    localStorage.setItem(key, JSON.stringify(value)),
  );
