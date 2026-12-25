import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { newId, saveLease, useAgency } from '../data/agency.ts';
import { formatDate, type IsoDate, today } from '../domain/dates.ts';
import { formatMoney, plural } from '../domain/format.ts';
import {
  DEPOSIT_INSTALLMENTS,
  depositSchedule,
  homeLabel,
  LEASE_CONDITIONS,
  leaseEnd,
  leaseLimits,
} from '../domain/lease.ts';
import { placeOf } from '../domain/rents.ts';
import type { AgencyData, Lease, LeaseTerms, Tenant } from '../domain/types.ts';
import { DueField } from '../ui/due-field.tsx';
import { CheckField, Choice, MoneyField, SelectField, TextField } from '../ui/fields.tsx';
import { Icon } from '../ui/icons.tsx';
import { LeasePreview } from '../ui/lease-preview.tsx';
import { Facts } from '../ui/lists.tsx';
import { Actions, Screen } from '../ui/screen.tsx';
import { Wizard } from '../ui/wizard.tsx';

const DURATIONS = [
  { value: '3 ans', label: '3 ans renouvelables' },
  { value: 'indéterminée', label: 'Sans date de fin' },
] as const;

/** Tout est coché par défaut, sauf l'interdiction des animaux. */
const DEFAULT_CONDITIONS = LEASE_CONDITIONS.slice(0, -1).map(({ clause }) => clause);

function defaultTerms(data: AgencyData, tenant: Tenant | undefined): LeaseTerms {
  const home = tenant && placeOf(data, tenant).home;
  const rent = home?.rent ?? 0;
  const limits = leaseLimits(rent);
  return {
    start: tenant?.movedIn ?? today(),
    duration: '3 ans',
    rent,
    charges: home?.charges ?? 0,
    deposit: limits.deposit ?? 0,
    agencyFee: limits.agencyFee ?? 0,
    dueDay: tenant?.dueDay ?? 5,
    dueNextMonth: tenant?.dueNextMonth ?? true,
    conditions: DEFAULT_CONDITIONS,
    otherCondition: '',
  };
}

function buildLease(data: AgencyData, tenant: Tenant, terms: LeaseTerms): Omit<Lease, 'id'> {
  const { home, owner } = placeOf(data, tenant);
  return {
    ...terms,
    createdOn: today(),
    owner: { name: owner.name, idNumber: owner.idNumber, address: owner.address },
    tenant: {
      name: tenant.name,
      idNumber: tenant.idNumber,
      job: tenant.job,
      phone: tenant.phone,
    },
    home: { type: home.type, address: home.address, unit: home.unit, rooms: home.rooms },
  };
}

const durationSummary = (duration: LeaseTerms['duration'], start: IsoDate) =>
  duration === '3 ans' ? `3 ans, dès le ${formatDate(start)}` : `Dès le ${formatDate(start)}`;

export function NewLeaseScreen() {
  const data = useAgency();
  const [leaseId] = useState(newId);
  const [params] = useSearchParams();
  const tenants = data.tenants.filter(({ movedOut }) => !movedOut);
  const [tenantId, setTenantId] = useState(params.get('locataire') ?? '');
  const tenant = tenants.find(({ id }) => id === tenantId);
  const [terms, setTerms] = useState(() => defaultTerms(data, tenant));
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState<'form' | 'review' | 'preview'>('form');
  const set = (change: Partial<LeaseTerms>) => setTerms((current) => ({ ...current, ...change }));

  function chooseTenant(id: string) {
    setTenantId(id);
    setTerms(
      defaultTerms(
        data,
        tenants.find((candidate) => candidate.id === id),
      ),
    );
  }

  function edit(index: number) {
    setStep(index);
    setStage('form');
  }

  if (data.leases.some(({ id }) => id === leaseId)) {
    return <Navigate to={`/contrats/${leaseId}`} replace />;
  }

  const place = tenant && placeOf(data, tenant);
  const schedule = depositSchedule(terms.rent, terms.deposit);
  const limits = leaseLimits(terms.rent);

  if (tenant && place && stage === 'review') {
    const conditionCount = terms.conditions.length + (terms.otherCondition ? 1 : 0);
    const summary: [label: string, value: string, step: number][] = [
      ['Locataire', tenant.name, 0],
      ['Logement', homeLabel(place.home), 0],
      ['Durée', durationSummary(terms.duration, terms.start), 1],
      ['Loyer et charges', `${formatMoney(terms.rent)} + ${formatMoney(terms.charges)}`, 2],
      ['Caution', formatMoney(terms.deposit), 2],
      ['Conditions', plural(conditionCount, 'choisie'), 3],
    ];
    return (
      <Screen title="Relisez" onBack={() => edit(3)}>
        <ul className="review">
          {summary.map(([label, value, index]) => (
            <li key={label}>
              <span className="row-detail">{label}</span>
              <span className="row-title">{value}</span>
              <button
                type="button"
                className="text-button"
                aria-label={`Modifier : ${label}`}
                onClick={() => edit(index)}
              >
                Modifier
              </button>
            </li>
          ))}
        </ul>
        <Actions>
          <button type="button" className="button" onClick={() => setStage('preview')}>
            Voir le contrat
          </button>
        </Actions>
      </Screen>
    );
  }

  if (tenant && stage === 'preview') {
    const lease = buildLease(data, tenant, terms);
    return (
      <Screen title="Le contrat" onBack={() => setStage('review')}>
        <p className="note">
          Modèle provisoire. Faites-le relire avant de le signer : les clauses de votre modèle
          habituel restent à reprendre.
        </p>
        <LeasePreview lease={lease} />
        <Actions>
          <button
            type="button"
            className="button"
            onClick={() => saveLease({ ...lease, id: leaseId })}
          >
            Créer le PDF
          </button>
        </Actions>
      </Screen>
    );
  }

  const steps = [
    {
      title: 'Pour qui, et où ?',
      content: (
        <>
          <SelectField
            label="Locataire"
            value={tenantId}
            onChange={chooseTenant}
            options={[
              { value: '', label: 'Choisir…' },
              ...tenants.map(({ id, name }) => ({ value: id, label: name })),
            ]}
          />
          {place && (
            <Facts
              items={[
                ['Logement', homeLabel(place.home)],
                ['Propriétaire', place.owner.name],
              ]}
            />
          )}
          <Link className="text-button" to="/locataires/nouveau">
            <Icon name="plus" />
            Nouveau locataire
          </Link>
        </>
      ),
    },
    {
      title: 'Quelle durée ?',
      content: (
        <>
          <TextField
            label="Début du bail"
            type="date"
            required
            value={terms.start}
            onChange={(start) => set({ start })}
          />
          <Choice
            label="Durée"
            value={terms.duration}
            onChange={(duration) => set({ duration })}
            options={DURATIONS}
          />
          {terms.duration === '3 ans' && terms.start && (
            <Facts
              items={[
                ['Fin de la 1re période', formatDate(leaseEnd(terms.start))],
                ['Préavis du propriétaire', '6 mois'],
              ]}
            />
          )}
        </>
      ),
    },
    {
      title: 'L’argent',
      content: (
        <>
          <div className="pair">
            <MoneyField
              label="Loyer par mois"
              required
              value={terms.rent}
              onChange={(rent) => set({ rent })}
            />
            <MoneyField
              label="Charges"
              value={terms.charges}
              onChange={(charges) => set({ charges })}
            />
          </div>
          <MoneyField
            label={limits.deposit ? 'Caution (2 mois au plus)' : 'Caution'}
            max={limits.deposit}
            value={terms.deposit}
            onChange={(deposit) => set({ deposit })}
          />
          {terms.deposit > 0 && (
            <Facts
              items={[
                ['À l’entrée', formatMoney(schedule.atEntry)],
                ...(schedule.monthly
                  ? [
                      [
                        `Puis pendant ${DEPOSIT_INSTALLMENTS} mois`,
                        formatMoney(schedule.monthly),
                      ] satisfies [string, string],
                    ]
                  : []),
              ]}
            />
          )}
          <MoneyField
            label={limits.agencyFee ? 'Frais d’agence (demi-mois au plus)' : 'Frais d’agence'}
            max={limits.agencyFee}
            value={terms.agencyFee}
            onChange={(agencyFee) => set({ agencyFee })}
          />
          <DueField value={terms} onChange={set} />
        </>
      ),
    },
    {
      title: 'Les conditions',
      content: (
        <>
          {LEASE_CONDITIONS.map(({ title, hint, clause }) => (
            <CheckField
              key={title}
              title={title}
              hint={hint}
              checked={terms.conditions.includes(clause)}
              onChange={(checked) =>
                set({
                  conditions: LEASE_CONDITIONS.map((condition) => condition.clause).filter(
                    (candidate) =>
                      candidate === clause ? checked : terms.conditions.includes(candidate),
                  ),
                })
              }
            />
          ))}
          <TextField
            label="Autre condition (facultatif)"
            value={terms.otherCondition}
            onChange={(otherCondition) => set({ otherCondition })}
          />
        </>
      ),
    },
  ];

  return (
    <Wizard
      steps={steps}
      initialStep={step}
      exit="/contrats"
      submitLabel="Relire"
      onDone={() => setStage('review')}
    />
  );
}
