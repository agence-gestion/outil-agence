import { Link } from 'react-router';
import { useAgency } from '../data/agency.ts';
import { toggleAmounts, usePreferences } from '../data/preferences.ts';
import { formatMonth, formatRecentDate, monthOf, today } from '../domain/dates.ts';
import { formatMoney, plural } from '../domain/format.ts';
import { greetingName } from '../domain/messages.ts';
import {
  mustFind,
  openRents,
  placeOf,
  receiptsOf,
  receivedIn,
  totals,
  unsentPayments,
} from '../domain/rents.ts';
import { Icon, type IconName } from '../ui/icons.tsx';
import { Row, Section } from '../ui/lists.tsx';

const TODO_LIMIT = 3;
const RECENT_LIMIT = 3;

const SHORTCUTS: { to: string; icon: IconName; label: string }[] = [
  { to: '/loyers', icon: 'home', label: 'Loyers' },
  { to: '/proprietaires', icon: 'people', label: 'Propriétaires' },
  { to: '/contrats', icon: 'document', label: 'Contrats' },
  { to: '/argent', icon: 'money', label: 'Mon argent' },
];

export function HomeScreen() {
  const data = useAgency();
  const { hideAmounts } = usePreferences();
  const now = today();
  const month = monthOf(now);

  const money = (amount: number) => (hideAmounts ? '••••••' : formatMoney(amount));
  const open = openRents(data, now);
  const late = open.filter((rent) => rent.daysLate > 0);
  const waitingOwners = new Set(open.map((rent) => placeOf(data, rent.tenant).owner.id));
  const readyOwners = data.owners
    .filter((owner) => !waitingOwners.has(owner.id))
    .map((owner) => ({ owner, amount: totals(unsentPayments(data, owner.id)).forOwner }))
    .filter(({ amount }) => amount > 0);
  const recent = receiptsOf(data.payments).slice(0, RECENT_LIMIT);

  return (
    <main className="home">
      <title>Accueil · Agence</title>
      <header className="balance">
        <h1>Bonjour</h1>
        <Link className="icon-button" to="/reglages" aria-label="Réglages">
          <Icon name="settings" />
        </Link>
        <p className="balance-main">
          À reverser aux propriétaires
          <strong>{money(totals(unsentPayments(data)).forOwner)}</strong>
        </p>
        <button
          type="button"
          className="icon-button"
          aria-pressed={hideAmounts}
          aria-label="Cacher les montants"
          onClick={toggleAmounts}
        >
          <Icon name={hideAmounts ? 'eyeOff' : 'eye'} />
        </button>
        <p className="balance-mine">
          Mes commissions en {formatMonth(month)}
          <strong>{money(totals(receivedIn(data, month)).commission)}</strong>
        </p>
      </header>

      <nav className="shortcuts" aria-label="Menu">
        {SHORTCUTS.map(({ to, icon, label }) => (
          <Link key={to} to={to}>
            <span>
              <Icon name={icon} />
            </span>
            {label}
          </Link>
        ))}
      </nav>

      {(late.length > 0 || readyOwners.length > 0) && (
        <Section title="À faire">
          <ul className="list">
            {late.slice(0, TODO_LIMIT).map(({ tenant, month: rentMonth, remaining, daysLate }) => (
              <Row
                key={`${tenant.id}-${rentMonth}`}
                to={`/loyers/attendu/${tenant.id}/${rentMonth}`}
                icon="clock"
                tone="late"
                title={`${greetingName(tenant.name)} est en retard`}
                detail={`${money(remaining)}, ${plural(daysLate, 'jour')}`}
              />
            ))}
            {late.length > TODO_LIMIT && (
              <Row
                to="/loyers"
                icon="clock"
                tone="late"
                title="Voir tous les retards"
                detail={`${late.length} loyers`}
              />
            )}
            {readyOwners.map(({ owner, amount }) => (
              <Row
                key={owner.id}
                to={`/proprietaires/${owner.id}`}
                icon="up"
                title={`${owner.name} : tout est payé`}
                detail={`${money(amount)} à reverser`}
              />
            ))}
          </ul>
        </Section>
      )}

      {recent.length > 0 && (
        <Section title="Derniers loyers">
          <ul className="list">
            {recent.map((receipt) => (
              <Row
                key={receipt.id}
                to={`/loyers/recu/${receipt.id}`}
                icon="down"
                tone="good"
                title={mustFind(data.tenants, receipt.tenantId).name}
                detail={formatRecentDate(receipt.paidOn, now)}
                amount={money(receipt.amount)}
              />
            ))}
          </ul>
        </Section>
      )}

      {data.owners.length === 0 && (
        <Section title="Pour commencer">
          <p>Ajoutez un premier propriétaire et son logement.</p>
          <Link className="button" to="/proprietaires/nouveau">
            Ajouter un propriétaire
          </Link>
        </Section>
      )}

      <Link className="speak-button" to="/parler">
        <Icon name="mic" />
        Parler
      </Link>
    </main>
  );
}
