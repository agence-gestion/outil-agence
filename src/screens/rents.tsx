import { useState } from 'react';
import { Link } from 'react-router';
import { useAgency } from '../data/agency.ts';
import {
  addMonths,
  formatDate,
  formatMonth,
  formatRecentDate,
  type Month,
  monthOf,
  today,
} from '../domain/dates.ts';
import { formatMoney, plural } from '../domain/format.ts';
import {
  dueDate,
  mustFind,
  type OpenRent,
  openRents,
  receiptsOf,
  receivedIn,
} from '../domain/rents.ts';
import { Choice } from '../ui/fields.tsx';
import { Icon } from '../ui/icons.tsx';
import { Row, Section } from '../ui/lists.tsx';
import { Actions, Screen } from '../ui/screen.tsx';

function OpenRentRow({ rent }: { rent: OpenRent }) {
  const { tenant, month, remaining, daysLate } = rent;
  const when =
    daysLate > 0 ? plural(daysLate, 'jour') : `avant le ${formatDate(dueDate(month, tenant))}`;
  return (
    <Row
      to={`/loyers/attendu/${tenant.id}/${month}`}
      title={tenant.name}
      detail={`${formatMonth(month)}, ${when}`}
      amount={formatMoney(remaining)}
      tone={daysLate > 0 ? 'late' : 'neutral'}
    />
  );
}

export function RentsScreen() {
  const data = useAgency();
  const now = today();
  const thisMonth = monthOf(now);
  const [month, setMonth] = useState<Month>(thisMonth);

  const open = month === thisMonth ? openRents(data, now) : [];
  const late = open.filter((rent) => rent.daysLate > 0);
  const expected = open.filter((rent) => rent.daysLate === 0);
  const receipts = receiptsOf(receivedIn(data, month));

  return (
    <Screen title="Loyers" back="/">
      <Choice
        className="segments"
        label="Mois"
        value={month}
        onChange={setMonth}
        options={[thisMonth, addMonths(thisMonth, -1)].map((value) => ({
          value,
          label: formatMonth(value),
        }))}
      />

      {late.length > 0 && (
        <Section title={`En retard (${late.length})`}>
          <ul className="list">
            {late.map((rent) => (
              <OpenRentRow key={`${rent.tenant.id}-${rent.month}`} rent={rent} />
            ))}
          </ul>
        </Section>
      )}

      {expected.length > 0 && (
        <Section title={`Attendus (${expected.length})`}>
          <ul className="list">
            {expected.map((rent) => (
              <OpenRentRow key={`${rent.tenant.id}-${rent.month}`} rent={rent} />
            ))}
          </ul>
        </Section>
      )}

      <Section title={`Payés (${receipts.length})`}>
        {receipts.length === 0 && <p className="soft">Aucun loyer reçu en {formatMonth(month)}.</p>}
        <ul className="list">
          {receipts.map((receipt) => (
            <Row
              key={receipt.id}
              to={`/loyers/recu/${receipt.id}`}
              title={mustFind(data.tenants, receipt.tenantId).name}
              detail={formatRecentDate(receipt.paidOn, now)}
              amount={formatMoney(receipt.amount)}
              tone="good"
            />
          ))}
        </ul>
      </Section>

      <Actions>
        <Link className="button" to="/loyers/nouveau">
          <Icon name="plus" />
          Noter un loyer
        </Link>
      </Actions>
    </Screen>
  );
}
