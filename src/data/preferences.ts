import { createPersistentStore } from './persistent-store.ts';

export const TEXT_SIZES = { normal: 'Normal', large: 'Grand', larger: 'Très grand' } as const;
export type TextSize = keyof typeof TEXT_SIZES;

const store = createPersistentStore('outil-agence:preferences', () => ({
  textSize: 'large' as TextSize,
  hideAmounts: false,
}));

export const usePreferences = store.use;

export const setTextSize = (textSize: TextSize) =>
  store.update((preferences) => ({ ...preferences, textSize }));

export const toggleAmounts = () =>
  store.update((preferences) => ({ ...preferences, hideAmounts: !preferences.hideAmounts }));
