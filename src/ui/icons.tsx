const PATHS = {
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  eyeOff:
    'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M4 20L20 4',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v3',
  settings:
    'M4 7h9 M17 7h3 M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M4 17h3 M11 17h9 M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  home: 'M4 11l8-7 8 7 M6 10v10h12V10',
  people:
    'M6 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M3 20c0-4 3-6 6-6s6 2 6 6 M16 6a3 3 0 0 1 0 6 M17 14c3 0 4 3 4 6',
  document: 'M7 3h7l4 4v14H7z M14 3v4h4 M10 12h5 M10 16h5',
  money: 'M3 7h18v11H3z M10 12.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  sound: 'M4 9v6h4l5 4V5L8 9z M16.5 9a4 4 0 0 1 0 6',
  check: 'M5 13l5 5 9-11',
  plus: 'M12 5v14 M5 12h14',
  phone: 'M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4c0 1-1 2-2 2C10 20 4 14 4 5c0-1 1-2 2-2z',
  down: 'M12 5v14 M6 13l6 6 6-6',
  up: 'M12 19V5 M6 11l6-6 6 6',
  clock: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M12 7v5l3 2',
  pen: 'M4 20l4-1L19 8l-3-3L5 16z',
} as const;

export type IconName = keyof typeof PATHS;

/** Décorative : le texte ou l'aria-label voisin porte toujours le sens. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
