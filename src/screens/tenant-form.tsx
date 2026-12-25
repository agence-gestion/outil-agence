import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { newId, saveTenant, useAgency } from '../data/agency.ts';
import { addMonths, formatMonthYear, today } from '../domain/dates.ts';
import { formatMoney } from '../domain/format.ts';
import { homeLabel } from '../domain/lease.ts';
import { currentTenant, defaultFirstMonth, mustFind } from '../domain/rents.ts';
import type { Tenant } from '../domain/types.ts';
import { DueField } from '../ui/due-field.tsx';
import { Choice, PhoneField, SelectField, TextField } from '../ui/fields.tsx';
import { Done } from '../ui/screen.tsx';
import { Wizard } from '../ui/wizard.tsx';

type TenantDraft = Omit<Tenant, 'id' | 'firstMonth'> & { firstMonth: string | null };

const emptyTenant = (homeId: string): TenantDraft => ({
  homeId,
  name: '',
  phone: '',
  idNumber: '',
  job: '',
  emergencyContact: '',
  movedIn: today(),
  movedOut: null,
  firstMonth: null,
  dueDay: 5,
  dueNextMonth: true,
});

/** Mois proposés pour commencer le suivi, autour du mois conseillé. */
const monthsAround = (month: string) =>
  [-2, -1, 0, 1].map((offset) => {
    const value = addMonths(month, offset);
    return { value, label: formatMonthYear(value) };
  });

function useTenantForm(initial: TenantDraft, currentHomeId?: string) {
  const data = useAgency();
  const [draft, setDraft] = useState(initial);
  const set = (change: Partial<TenantDraft>) => setDraft((current) => ({ ...current, ...change }));

  const freeHomes = data.homes.filter(({ id }) => id === currentHomeId || !currentTenant(data, id));
  const advisedMonth = initial.firstMonth ?? defaultFirstMonth(draft.movedIn, draft, today());
  const firstMonth = draft.firstMonth ?? advisedMonth;

  const steps = [
    {
      title: 'Qui est le locataire ?',
      content: (
        <>
          <TextField
            label="Nom et prénom"
            placeholder="Penda Sow"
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
            label="Métier ou employeur (facultatif)"
            value={draft.job}
            onChange={(job) => set({ job })}
          />
          <TextField
            label="Personne à appeler si besoin (facultatif)"
            value={draft.emergencyContact}
            onChange={(emergencyContact) => set({ emergencyContact })}
          />
        </>
      ),
    },
    {
      title: 'Quel logement ?',
      content: (
        <>
          {freeHomes.length === 0 && (
            <p className="note">
              Aucun logement libre.{' '}
              <Link to="/proprietaires">Ajoutez-en un chez un propriétaire</Link>.
            </p>
          )}
          <Choice
            className="cards"
            label="Logements libres"
            value={draft.homeId}
            onChange={(homeId) => set({ homeId })}
            options={freeHomes.map((home) => ({
              value: home.id,
              label: (
                <>
                  <span className="row-title">{homeLabel(home)}</span>
                  <span className="row-detail">
                    Chez {mustFind(data.owners, home.ownerId).name}, {formatMoney(home.rent)}
                  </span>
                </>
              ),
            }))}
          />
          <TextField
            label="Entré le"
            type="date"
            required
            value={draft.movedIn}
            onChange={(movedIn) => set({ movedIn, firstMonth: initial.firstMonth })}
          />
          <DueField value={draft} onChange={set} />
          <SelectField
            label="Premier loyer à suivre ici"
            value={firstMonth}
            onChange={(month) => set({ firstMonth: month })}
            options={monthsAround(advisedMonth)}
          />
        </>
      ),
    },
  ];
  return { steps, tenant: { ...draft, firstMonth }, canSave: draft.homeId !== '' };
}

export function NewTenantScreen() {
  const { homes, tenants } = useAgency();
  const [params] = useSearchParams();
  const { steps, tenant, canSave } = useTenantForm(emptyTenant(params.get('logement') ?? ''));
  const [tenantId] = useState(newId);

  if (tenants.some(({ id }) => id === tenantId)) {
    return (
      <Done
        title="Locataire enregistré"
        detail={`${tenant.name}, ${homeLabel(mustFind(homes, tenant.homeId))}`}
      >
        <Link className="button" to={`/contrats/nouveau?locataire=${tenantId}`}>
          Faire son contrat
        </Link>
        <Link className="button secondary" to="/">
          Plus tard
        </Link>
      </Done>
    );
  }
  return (
    <Wizard
      steps={steps}
      exit="/proprietaires"
      onDone={() => canSave && saveTenant({ ...tenant, id: tenantId })}
    />
  );
}

export function EditTenantScreen() {
  const { tenants } = useAgency();
  const navigate = useNavigate();
  const existing = mustFind(tenants, useParams().tenantId);
  const { steps, tenant } = useTenantForm(existing, existing.homeId);

  return (
    <Wizard
      steps={steps}
      exit={`/logements/${existing.homeId}`}
      onDone={async () => {
        const isSaved = await saveTenant({ ...tenant, id: existing.id });
        if (isSaved) navigate(`/logements/${tenant.homeId}`, { replace: true });
      }}
    />
  );
}
