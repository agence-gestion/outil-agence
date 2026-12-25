import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { newId, saveHome, saveTenant, useAgency } from '../data/agency.ts';
import { today } from '../domain/dates.ts';
import { formatMoney, formatRate } from '../domain/format.ts';
import { homeLabel, roomsLabel } from '../domain/lease.ts';
import { currentTenant, mustFind } from '../domain/rents.ts';
import { EMPTY_HOME, type HomeDraft, HomeFields } from '../ui/home-fields.tsx';
import { Icon } from '../ui/icons.tsx';
import { Facts } from '../ui/lists.tsx';
import { Actions, Screen } from '../ui/screen.tsx';

interface PlaceFormProps {
  title: string;
  initial: HomeDraft;
  back: string;
  onSave: (home: HomeDraft) => void;
}

function PlaceForm({ title, initial, back, onSave }: PlaceFormProps) {
  const [home, setHome] = useState(initial);
  return (
    <Screen title={title} back={back}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave(home);
        }}
      >
        <HomeFields value={home} onChange={setHome} />
        <Actions>
          <button type="submit" className="button">
            Enregistrer
          </button>
        </Actions>
      </form>
    </Screen>
  );
}

export function NewPlaceScreen() {
  const { owners, homes } = useAgency();
  const [homeId] = useState(newId);
  const owner = mustFind(owners, useParams().ownerId);
  if (homes.some(({ id }) => id === homeId)) {
    return <Navigate to={`/logements/${homeId}`} replace />;
  }
  return (
    <PlaceForm
      title="Nouveau logement"
      initial={EMPTY_HOME}
      back={`/proprietaires/${owner.id}`}
      onSave={(home) => saveHome({ ...home, id: homeId, ownerId: owner.id })}
    />
  );
}

export function EditPlaceScreen() {
  const { homes } = useAgency();
  const navigate = useNavigate();
  const existing = mustFind(homes, useParams().homeId);
  const back = `/logements/${existing.id}`;
  return (
    <PlaceForm
      title="Modifier le logement"
      initial={existing}
      back={back}
      onSave={async (home) => {
        if (await saveHome({ ...existing, ...home })) navigate(back, { replace: true });
      }}
    />
  );
}

export function PlaceScreen() {
  const data = useAgency();
  const home = mustFind(data.homes, useParams().homeId);
  const owner = mustFind(data.owners, home.ownerId);
  const tenant = currentTenant(data, home.id);

  function release() {
    if (!tenant) return;
    const question = `${tenant.name} a quitté ce logement ? Les loyers s’arrêtent à ce mois-ci.`;
    if (window.confirm(question)) saveTenant({ ...tenant, movedOut: today() });
  }

  return (
    <Screen
      title={homeLabel(home)}
      back={`/proprietaires/${owner.id}`}
      aside={
        <Link className="text-button" to={`/logements/${home.id}/modifier`}>
          Modifier
        </Link>
      }
    >
      <p className="soft">Chez {owner.name}</p>
      <p className={tenant ? 'status' : 'status good'}>
        {tenant ? `Occupé par ${tenant.name}` : 'Logement libre'}
      </p>
      <Facts
        items={[
          ['Type', roomsLabel(home)],
          ['Loyer par mois', formatMoney(home.rent)],
          ['Charges', formatMoney(home.charges)],
          ['Ma commission', formatRate(owner.rate)],
        ]}
      />
      <Actions>
        {tenant ? (
          <>
            <Link className="button" to={`/contrats/nouveau?locataire=${tenant.id}`}>
              Faire son contrat
            </Link>
            <Link className="button secondary" to={`/locataires/${tenant.id}/modifier`}>
              Modifier le locataire
            </Link>
            <button type="button" className="text-button danger" onClick={release}>
              Le locataire est parti
            </button>
          </>
        ) : (
          <Link className="button" to={`/locataires/nouveau?logement=${home.id}`}>
            <Icon name="plus" />
            Ajouter un locataire
          </Link>
        )}
      </Actions>
    </Screen>
  );
}
