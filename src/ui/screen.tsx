import { type ReactNode, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { Icon } from './icons.tsx';

interface ScreenProps {
  title: string;
  back?: string;
  onBack?: () => void;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Cadre commun : retour, titre annoncé aux lecteurs d'écran, contenu. */
export function Screen({ title, back, onBack, aside, className = '', children }: ScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: un nouveau titre est un nouvel écran.
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [title]);

  return (
    <main className={`screen ${className}`}>
      <title>{`${title} · Agence`}</title>
      {(back || onBack || aside) && (
        <div className="topbar">
          {onBack && (
            <button type="button" className="icon-button" aria-label="Retour" onClick={onBack}>
              <Icon name="back" />
            </button>
          )}
          {back && !onBack && (
            <Link className="icon-button" to={back} aria-label="Retour">
              <Icon name="back" />
            </Link>
          )}
          {aside}
        </div>
      )}
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </main>
  );
}

export const Actions = ({ children }: { children: ReactNode }) => (
  <div className="actions">{children}</div>
);

interface DoneProps {
  title: string;
  detail: string;
  note?: string;
  children: ReactNode;
}

export const Done = ({ title, detail, note, children }: DoneProps) => (
  <Screen title={title} className="done">
    <span className="done-mark">
      <Icon name="check" />
    </span>
    <p className="soft">{detail}</p>
    {note && <p className="note">{note}</p>}
    <Actions>{children}</Actions>
  </Screen>
);
