import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { cancelPayout, newId, recordPayout, useAgency } from '../data/agency.ts';
import { formatDate, today } from '../domain/dates.ts';
import { formatMoney } from '../domain/format.ts';
import { payoutText, whatsappLink } from '../domain/messages.ts';
import { mustFind, totals, unsentPayments } from '../domain/rents.ts';
import { Facts } from '../ui/lists.tsx';
import { Actions, Done, Screen } from '../ui/screen.tsx';

export function ConfirmPayoutScreen() {
  const data = useAgency();
  const [payoutId] = useState(newId);
  const owner = mustFind(data.owners, useParams().ownerId);
  const unsent = unsentPayments(data, owner.id);
  const { received, commission, forOwner } = totals(unsent);
  const ownerPath = `/proprietaires/${owner.id}`;

  if (data.payouts.some(({ id }) => id === payoutId)) {
    return <Navigate to={`/envois/${payoutId}`} replace />;
  }
  if (forOwner === 0) {
    return (
      <Screen title="Rien à reverser" back={ownerPath}>
        <p>Tout l’argent reçu pour {owner.name} est déjà parti.</p>
      </Screen>
    );
  }

  return (
    <Screen title="Confirmez" back={ownerPath}>
      <p className="big-amount">
        <strong>{formatMoney(forOwner)}</strong>
        envoyés à {owner.name}
      </p>
      <Facts
        items={[
          ['Loyers reçus', formatMoney(received)],
          ['Ma commission', formatMoney(commission)],
          [owner.payMethod, owner.payAccount || 'En main propre'],
        ]}
      />
      <p className="note">
        <strong>L’outil note seulement.</strong> L’argent, c’est vous qui l’envoyez.
      </p>
      <Actions>
        <button
          type="button"
          className="button"
          onClick={() => recordPayout({ id: payoutId, ownerId: owner.id, sentOn: today() }, unsent)}
        >
          Oui, c’est fait
        </button>
        <Link className="button secondary" to={ownerPath}>
          Pas encore
        </Link>
      </Actions>
    </Screen>
  );
}

export function PayoutScreen() {
  const data = useAgency();
  const { payoutId } = useParams();
  const payout = data.payouts.find(({ id }) => id === payoutId);
  if (!payout) return <Navigate to="/proprietaires" replace />;

  const { id, ownerId, sentOn } = payout;
  const owner = mustFind(data.owners, ownerId);
  const amounts = totals(data.payments.filter((p) => p.payoutId === id));

  function cancel() {
    if (window.confirm('Annuler cet envoi ? L’argent sera de nouveau à reverser.')) {
      cancelPayout(id);
    }
  }

  return (
    <Done
      title="Envoi enregistré"
      detail={`${formatMoney(amounts.forOwner)} à ${owner.name}, le ${formatDate(sentOn)}`}
    >
      <a
        className="button"
        href={whatsappLink(owner.phone, payoutText(owner, sentOn, amounts))}
        target="_blank"
        rel="noreferrer"
      >
        Envoyer le reçu
      </a>
      <Link className="button secondary" to="/">
        Retour à l’accueil
      </Link>
      <button type="button" className="text-button danger" onClick={cancel}>
        Annuler cet envoi
      </button>
    </Done>
  );
}
