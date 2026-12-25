import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { saveHome, saveOwner, useAgency } from '../data/agency.ts';
import { plural } from '../domain/format.ts';
import { mustFind } from '../domain/rents.ts';
import { type Owner, PAY_METHODS } from '../domain/types.ts';
import { Choice, PhoneField, SelectField, TextField } from '../ui/fields.tsx';
import { EMPTY_HOME, HomeFields } from '../ui/home-fields.tsx';
import { Icon } from '../ui/icons.tsx';
import { Done } from '../ui/screen.tsx';
import { Wizard } from '../ui/wizard.tsx';

type OwnerDraft = Omit<Owner, 'id'>;

const EMPTY_OWNER: OwnerDraft = {
  name: '',
  phone: '',
  idNumber: '',
  address: '',
  payMethod: 'Wave',
  payAccount: '',
  rate: 0,
  payoutDay: 15,
};

const PAYOUT_DAYS = [5, 10, 15, 20, 25].map((day) => ({
  value: String(day),
  label: `${day} du mois`,
}));

const ACCOUNT_LABELS: Record<Exclude<Owner['payMethod'], 'Espèces'>, string> = {
  Wave: 'Numéro Wave',
  'Orange Money': 'Numéro Orange Money',
  Virement: 'IBAN ou numéro de compte',
};

function useOwnerForm(initial: OwnerDraft) {
  const [draft, setDraft] = useState(initial);
  const [rate, setRate] = useState(initial.rate ? String(initial.rate) : '');
  const set = (change: Partial<OwnerDraft>) => setDraft((current) => ({ ...current, ...change }));

  const steps = [
    {
      title: 'Qui est-ce ?',
      content: (
        <>
          <TextField
            label="Nom et prénom"
            placeholder="M. Ibrahima Ndiaye"
            required
            value={draft.name}
            onChange={(name) => set({ name })}
          />
          <PhoneField value={draft.phone} onChange={(phone) => set({ phone })} />
          <TextField
            label="Numéro de carte d’identité"
            required
            value={draft.idNumber}
            onChange={(idNumber) => set({ idNumber })}
          />
          <TextField
            label="Adresse"
            required
            value={draft.address}
            onChange={(address) => set({ address })}
          />
        </>
      ),
    },
    {
      title: 'Comment le payer ?',
      content: (
        <>
          <Choice
            label="Vous lui envoyez par"
            value={draft.payMethod}
            onChange={(payMethod) => set({ payMethod, payAccount: '' })}
            options={PAY_METHODS.map((method) => ({ value: method, label: method }))}
          />
          {draft.payMethod !== 'Espèces' && (
            <TextField
              label={ACCOUNT_LABELS[draft.payMethod]}
              required
              value={draft.payAccount}
              onChange={(payAccount) => set({ payAccount })}
            />
          )}
          <TextField
            label="Ma commission (%)"
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step={0.5}
            required
            value={rate}
            onChange={setRate}
          />
          <SelectField
            label="Reverser avant le"
            value={String(draft.payoutDay)}
            onChange={(day) => set({ payoutDay: Number(day) })}
            options={PAYOUT_DAYS}
          />
        </>
      ),
    },
  ];
  return { steps, owner: { ...draft, rate: Number(rate) } };
}

export function NewOwnerScreen() {
  const { steps, owner } = useOwnerForm(EMPTY_OWNER);
  const [homes, setHomes] = useState([EMPTY_HOME]);
  const [isSaved, setIsSaved] = useState(false);

  function submit() {
    const ownerId = saveOwner(owner);
    for (const home of homes) saveHome({ ...home, ownerId });
    setIsSaved(true);
  }

  if (isSaved) {
    return (
      <Done
        title="Propriétaire enregistré"
        detail={`${owner.name}, ${plural(homes.length, 'logement libre')}`}
      >
        <Link className="button" to="/locataires/nouveau">
          Ajouter un locataire
        </Link>
        <Link className="button secondary" to="/">
          Retour à l’accueil
        </Link>
      </Done>
    );
  }

  const homesStep = {
    title: homes.length > 1 ? 'Ses logements' : 'Son logement',
    content: (
      <>
        {homes.map((home, index) => (
          <HomeFields
            // biome-ignore lint/suspicious/noArrayIndexKey: liste ajoutée et retirée par la fin.
            key={index}
            value={home}
            onChange={(changed) => setHomes(homes.with(index, changed))}
          />
        ))}
        <button
          type="button"
          className="text-button"
          onClick={() => setHomes([...homes, EMPTY_HOME])}
        >
          <Icon name="plus" />
          Ajouter un autre logement
        </button>
        {homes.length > 1 && (
          <button
            type="button"
            className="text-button danger"
            onClick={() => setHomes(homes.slice(0, -1))}
          >
            Retirer le dernier logement
          </button>
        )}
      </>
    ),
  };

  return <Wizard steps={[...steps, homesStep]} exit="/proprietaires" onDone={submit} />;
}

export function EditOwnerScreen() {
  const { owners } = useAgency();
  const navigate = useNavigate();
  const existing = mustFind(owners, useParams().ownerId);
  const { steps, owner } = useOwnerForm(existing);
  const exit = `/proprietaires/${existing.id}`;

  function submit() {
    saveOwner({ ...owner, id: existing.id });
    navigate(exit, { replace: true });
  }

  return <Wizard steps={steps} exit={exit} onDone={submit} />;
}
