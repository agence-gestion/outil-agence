import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { cancelRent, newId, recordRent, useAgency } from '../data/agency.ts';
import { formatDate, formatMonthYear, today } from '../domain/dates.ts';
import { de, formatMoney, formatRate, listWords, plural } from '../domain/format.ts';
import {
  greetingName,
  phoneLink,
  receiptMonths,
  receiptText,
  reminderText,
  whatsappLink,
} from '../domain/messages.ts';
import {
  dueDate,
  mustFind,
  openRents,
  placeOf,
  receiptsOf,
  splitPayment,
  suggestedAmount,
  totals,
} from '../domain/rents.ts';
import { Choice, MoneyField, TextField } from '../ui/fields.tsx';
import { Icon } from '../ui/icons.tsx';
import { Facts } from '../ui/lists.tsx';
import { Actions, Done, Screen } from '../ui/screen.tsx';

const verifyPath = (tenantId: string, amount: number) =>
  `/loyers/verifier?locataire=${tenantId}&montant=${amount}`;

export function NewRentScreen() {
  const data = useAgency();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const heard: unknown = useLocation().state?.heard;
  const [tenantId, setTenantId] = useState(params.get('locataire') ?? '');
  const [amount, setAmount] = useState(Number(params.get('montant')));

  const open = openRents(data, today());
  const openIds = new Set(open.map((rent) => rent.tenant.id));
  const upToDate = data.tenants.filter(({ id, movedOut }) => !movedOut && !openIds.has(id));
  const tenants = [...new Set(open.map((rent) => rent.tenant)), ...upToDate];
  const tenant = tenants.find(({ id }) => id === tenantId);
  const isImpossible = tenant && amount > 0 && !splitPayment(data, tenant, amount);

  function choose(id: string) {
    setTenantId(id);
    setAmount(suggestedAmount(data, mustFind(data.tenants, id)));
  }

  return (
    <Screen title="Loyer reçu" back="/loyers">
      {typeof heard === 'string' && heard && (
        <p className="note">J’ai entendu « {heard} ». Complétez ce qui manque.</p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!isImpossible) navigate(verifyPath(tenantId, amount));
        }}
      >
        <Choice
          className="cards"
          label="Qui a payé ?"
          value={tenantId}
          onChange={choose}
          options={tenants.map((candidate) => {
            const isLate = open.some((rent) => rent.tenant === candidate && rent.daysLate > 0);
            return {
              value: candidate.id,
              label: (
                <>
                  <span className="row-title">{candidate.name}</span>
                  <span className={`row-detail ${isLate ? 'late' : ''}`}>
                    {formatMoney(suggestedAmount(data, candidate))}
                    {isLate ? ', en retard' : openIds.has(candidate.id) ? ', attendu' : ', à jour'}
                  </span>
                </>
              ),
            };
          })}
        />
        <MoneyField label="Montant reçu" value={amount} onChange={setAmount} required />
        {isImpossible && (
          <p className="error" role="alert">
            Ce montant est trop grand pour les loyers {de(greetingName(tenant.name))}. Vérifiez les
            zéros.
          </p>
        )}
        <Actions>
          <button type="submit" className="button">
            Continuer
          </button>
        </Actions>
      </form>
    </Screen>
  );
}

function speak(text: string) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

export function VerifyRentScreen() {
  const data = useAgency();
  const [params] = useSearchParams();
  const [receiptId] = useState(newId);
  const [paidOn, setPaidOn] = useState(today);

  if (data.payments.some((p) => p.receiptId === receiptId)) {
    return <Navigate to={`/loyers/recu/${receiptId}`} replace />;
  }

  const amount = Number(params.get('montant'));
  const tenant = data.tenants.find(({ id }) => id === params.get('locataire'));
  const shares = tenant && splitPayment(data, tenant, amount);
  const editPath = `/loyers/nouveau?${params}`;
  if (!tenant || !shares) return <Navigate to={editPath} replace />;

  const { owner } = placeOf(data, tenant);
  const { commission } = totals(shares);
  const months = listWords.format(shares.map((share) => formatMonthYear(share.month)));
  const summary = `Loyer ${de(tenant.name)}, ${months}`;

  return (
    <Screen title="Vérifiez" back={editPath}>
      <p className="big-amount">
        <strong>{formatMoney(amount)}</strong>
        {summary}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          recordRent({ receiptId, tenantId: tenant.id, amount, paidOn });
        }}
      >
        <Facts
          items={[
            [`Pour ${owner.name}`, formatMoney(amount - commission)],
            [`Ma commission (${formatRate(owner.rate)})`, formatMoney(commission)],
          ]}
        />
        <TextField
          label="Payé le"
          type="date"
          required
          max={today()}
          value={paidOn}
          onChange={setPaidOn}
        />
        {'speechSynthesis' in window && (
          <button
            type="button"
            className="pill-button"
            onClick={() =>
              speak(
                `${summary} : ${amount} francs. Pour ${owner.name} : ${amount - commission} francs. Votre commission : ${commission} francs.`,
              )
            }
          >
            <Icon name="sound" />
            Écouter
          </button>
        )}
        <Actions>
          <button type="submit" className="button">
            Oui, enregistrer
          </button>
          <Link className="button secondary" to={editPath}>
            Corriger
          </Link>
        </Actions>
      </form>
    </Screen>
  );
}

export function ReceiptScreen() {
  const data = useAgency();
  const { receiptId } = useParams();
  const [receipt] = receiptsOf(data.payments.filter((p) => p.receiptId === receiptId));
  if (!receipt) return <Navigate to="/loyers" replace />;

  const { id, tenantId } = receipt;
  const tenant = mustFind(data.tenants, tenantId);
  const { owner } = placeOf(data, tenant);
  const isSent = receipt.lines.some((line) => line.payoutId);

  function cancel() {
    if (window.confirm('Annuler ce loyer ? Il ne sera plus compté.')) cancelRent(id);
  }

  return (
    <Done
      title="Loyer enregistré"
      detail={`${tenant.name}, ${formatMoney(receipt.amount)}, ${receiptMonths(receipt)}`}
      note={
        isSent
          ? `Déjà reversé à ${owner.name}`
          : `À garder pour ${owner.name} : ${formatMoney(totals(receipt.lines).forOwner)}`
      }
    >
      <a
        className="button"
        href={whatsappLink(tenant.phone, receiptText(receipt, tenant))}
        target="_blank"
        rel="noreferrer"
      >
        Envoyer la quittance
      </a>
      <Link className="button secondary" to="/">
        Retour à l’accueil
      </Link>
      {!isSent && (
        <button type="button" className="text-button danger" onClick={cancel}>
          Annuler ce loyer
        </button>
      )}
    </Done>
  );
}

export function ReminderScreen() {
  const data = useAgency();
  const { tenantId, month } = useParams();
  const rent = openRents(data, today()).find(
    (candidate) => candidate.tenant.id === tenantId && candidate.month === month,
  );
  const [message, setMessage] = useState(() => (rent ? reminderText(rent) : ''));
  if (!rent) return <Navigate to="/loyers" replace />;

  const { tenant, remaining, daysLate } = rent;
  return (
    <Screen title={tenant.name} back="/loyers">
      <p className={daysLate > 0 ? 'late' : 'soft'}>
        {formatMoney(remaining)},{' '}
        {daysLate > 0
          ? `${plural(daysLate, 'jour')} de retard`
          : `attendu avant le ${formatDate(dueDate(rent.month, tenant))}`}
      </p>
      <label className="field message">
        <span>Message prêt, vous pouvez le changer</span>
        <textarea rows={6} value={message} onChange={(event) => setMessage(event.target.value)} />
      </label>
      <Actions>
        <a
          className="button"
          href={whatsappLink(tenant.phone, message)}
          target="_blank"
          rel="noreferrer"
        >
          Envoyer sur WhatsApp
        </a>
        <a className="button secondary" href={phoneLink(tenant.phone)}>
          <Icon name="phone" />
          Appeler
        </a>
        <Link className="text-button" to={verifyPath(tenant.id, remaining)}>
          Loyer reçu
        </Link>
      </Actions>
    </Screen>
  );
}
