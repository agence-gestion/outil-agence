import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from './icons.tsx';

export type Tone = 'neutral' | 'late' | 'good';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

interface RowProps {
  title: string;
  detail: string;
  amount?: string;
  to?: string;
  icon?: IconName;
  tone?: Tone;
}

/** Ligne d'une liste ; elle devient un lien quand `to` est donné. */
export function Row({ title, detail, amount, to, icon, tone = 'neutral' }: RowProps) {
  const content = (
    <>
      <span className={`badge ${tone}`} aria-hidden="true">
        {icon ? <Icon name={icon} /> : title.replace(/^(M\.|Mme|Mlle)\s/, '').charAt(0)}
      </span>
      <span className="row-text">
        <span className="row-title">{title}</span>
        <span className={`row-detail ${tone}`}>{detail}</span>
      </span>
      {amount && <span className="row-amount">{amount}</span>}
      {to && <Icon name="chevron" />}
    </>
  );
  return (
    <li>
      {to ? (
        <Link className="row" to={to}>
          {content}
        </Link>
      ) : (
        <div className="row">{content}</div>
      )}
    </li>
  );
}

export function Facts({ items }: { items: [label: string, value: string][] }) {
  return (
    <dl className="facts">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
