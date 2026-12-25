import { useAgency } from '../data/agency.ts';
import { formatMonth, monthOf, today } from '../domain/dates.ts';
import { de, formatMoney, formatNumber, plural } from '../domain/format.ts';
import { commissionHistory, mustFind, receiptsOf, receivedIn, totals } from '../domain/rents.ts';
import { Row, Section } from '../ui/lists.tsx';
import { Screen } from '../ui/screen.tsx';

const MONTHS_SHOWN = 4;
const BAR_HEIGHT_REM = 10;

export function EarningsScreen() {
  const data = useAgency();
  const month = monthOf(today());
  const received = receivedIn(data, month);
  const receipts = receiptsOf(received);
  const history = commissionHistory(data, month, MONTHS_SHOWN);
  const highest = Math.max(1, ...history.map(({ commission }) => commission));

  return (
    <Screen title="Mon argent" back="/">
      <p className="earnings">
        Commissions {de(formatMonth(month))}
        <strong>{formatMoney(totals(received).commission)}</strong>
        <span className="soft">Sur {plural(receipts.length, 'loyer reçu')}</span>
      </p>
      <ul className="bars" aria-label="Commissions des derniers mois">
        {history.map((entry) => (
          <li key={entry.month}>
            <span className="bar-value">{formatNumber(entry.commission)}</span>
            <span
              className="bar"
              style={{ height: `${(entry.commission / highest) * BAR_HEIGHT_REM}rem` }}
              aria-hidden="true"
            />
            <span className="bar-month">{formatMonth(entry.month)}</span>
          </li>
        ))}
      </ul>
      {receipts.length > 0 && (
        <Section title={`Reçues en ${formatMonth(month)}`}>
          <ul className="list">
            {receipts.map((receipt) => {
              const tenant = mustFind(data.tenants, receipt.tenantId);
              const { ownerId } = mustFind(data.homes, tenant.homeId);
              return (
                <Row
                  key={receipt.id}
                  to={`/loyers/recu/${receipt.id}`}
                  title={tenant.name}
                  detail={mustFind(data.owners, ownerId).name}
                  amount={formatMoney(totals(receipt.lines).commission)}
                />
              );
            })}
          </ul>
        </Section>
      )}
    </Screen>
  );
}
