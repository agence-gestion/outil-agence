import { Link, useParams } from 'react-router';
import { useAgency } from '../data/agency.ts';
import { formatDate, formatMonth, formatRecentDate, today } from '../domain/dates.ts';
import { formatMoney, formatRate, listWords, plural } from '../domain/format.ts';
import { homeLabel } from '../domain/lease.ts';
import { greetingName } from '../domain/messages.ts';
import {
  currentTenant,
  mustFind,
  type OpenRent,
  openRents,
  placeOf,
  receiptsOf,
  totals,
  unsentPayments,
} from '../domain/rents.ts';
import type { AgencyData } from '../domain/types.ts';
import { Icon } from '../ui/icons.tsx';
import { Facts, Row, Section } from '../ui/lists.tsx';
import { Actions, Screen } from '../ui/screen.tsx';

const PAYOUT_LIMIT = 3;

const openRentsOf = (data: AgencyData, ownerId: string) =>
  openRents(data, today()).filter((rent) => placeOf(data, rent.tenant).owner.id === ownerId);

const missingNames = (rents: OpenRent[]) =>
  listWords.format(new Set(rents.map((rent) => greetingName(rent.tenant.name))));

export function OwnersScreen() {
  const data = useAgency();
  return (
    <Screen
      title="Propriétaires"
      back="/"
      aside={
        <Link className="text-button" to="/proprietaires/nouveau">
          Ajouter
        </Link>
      }
    >
      <Section title={`À reverser : ${formatMoney(totals(unsentPayments(data)).forOwner)}`}>
        <ul className="list">
          {data.owners.map((owner) => {
            const open = openRentsOf(data, owner.id);
            const isLate = open.some((rent) => rent.daysLate > 0);
            return (
              <Row
                key={owner.id}
                to={`/proprietaires/${owner.id}`}
                title={owner.name}
                detail={open.length ? `Il manque ${missingNames(open)}` : 'Tout est payé'}
                amount={formatMoney(totals(unsentPayments(data, owner.id)).forOwner)}
                tone={isLate ? 'late' : open.length ? 'neutral' : 'good'}
              />
            );
          })}
        </ul>
      </Section>
    </Screen>
  );
}

export function OwnerScreen() {
  const data = useAgency();
  const owner = mustFind(data.owners, useParams().ownerId);
  const now = today();
  const unsent = unsentPayments(data, owner.id);
  const { commission, forOwner } = totals(unsent);
  const open = openRentsOf(data, owner.id);
  const homes = data.homes.filter((home) => home.ownerId === owner.id);
  const payouts = data.payouts
    .filter((payout) => payout.ownerId === owner.id)
    .sort((a, b) => b.sentOn.localeCompare(a.sentOn))
    .slice(0, PAYOUT_LIMIT);

  return (
    <Screen
      title={owner.name}
      back="/proprietaires"
      aside={
        <Link className="text-button" to={`/proprietaires/${owner.id}/modifier`}>
          Modifier
        </Link>
      }
    >
      <p className="soft">
        Commission : {formatRate(owner.rate)}. À reverser avant le {owner.payoutDay} du mois.
      </p>
      <p className="highlight">
        À lui reverser
        <strong>{formatMoney(forOwner)}</strong>
      </p>

      {(unsent.length > 0 || open.length > 0) && (
        <Section title="Loyers">
          <ul className="list">
            {receiptsOf(unsent).map((receipt) => (
              <Row
                key={receipt.id}
                to={`/loyers/recu/${receipt.id}`}
                title={mustFind(data.tenants, receipt.tenantId).name}
                detail={`Payé, ${formatRecentDate(receipt.paidOn, now).toLowerCase()}`}
                amount={formatMoney(receipt.amount)}
                tone="good"
              />
            ))}
            {open.map(({ tenant, month, remaining, daysLate }) => (
              <Row
                key={`${tenant.id}-${month}`}
                to={`/loyers/attendu/${tenant.id}/${month}`}
                title={tenant.name}
                detail={`${formatMonth(month)}, ${daysLate ? `${plural(daysLate, 'jour')} de retard` : 'attendu'}`}
                amount={formatMoney(remaining)}
                tone={daysLate ? 'late' : 'neutral'}
              />
            ))}
          </ul>
          <Facts items={[['Ma commission', formatMoney(commission)]]} />
        </Section>
      )}

      <Section title="Ses logements">
        <ul className="list">
          {homes.map((home) => (
            <Row
              key={home.id}
              to={`/logements/${home.id}`}
              icon="home"
              title={homeLabel(home)}
              detail={currentTenant(data, home.id)?.name ?? 'Libre'}
            />
          ))}
        </ul>
        <Link className="text-button" to={`/proprietaires/${owner.id}/logement`}>
          <Icon name="plus" />
          Ajouter un logement
        </Link>
      </Section>

      {payouts.length > 0 && (
        <Section title="Derniers envois">
          <ul className="list">
            {payouts.map((payout) => (
              <Row
                key={payout.id}
                to={`/envois/${payout.id}`}
                icon="up"
                title={formatDate(payout.sentOn)}
                detail="Envoyé"
                amount={formatMoney(
                  totals(data.payments.filter((p) => p.payoutId === payout.id)).forOwner,
                )}
              />
            ))}
          </ul>
        </Section>
      )}

      {forOwner > 0 && (
        <Actions>
          <Link className="button" to={`/proprietaires/${owner.id}/envoyer`}>
            J’ai envoyé l’argent
          </Link>
          {open.length > 0 && (
            <Link className="button secondary" to="/proprietaires">
              Attendre {missingNames(open)}
            </Link>
          )}
        </Actions>
      )}
    </Screen>
  );
}
