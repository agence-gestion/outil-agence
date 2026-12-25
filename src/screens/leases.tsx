import { Link } from 'react-router';
import { useAgency } from '../data/agency.ts';
import { formatDate } from '../domain/dates.ts';
import { Icon } from '../ui/icons.tsx';
import { Row, Section } from '../ui/lists.tsx';
import { Actions, Screen } from '../ui/screen.tsx';

export function LeasesScreen() {
  const { leases } = useAgency();
  return (
    <Screen title="Contrats" back="/">
      <Section title="Déjà faits">
        {leases.length === 0 && <p className="soft">Aucun contrat pour le moment.</p>}
        <ul className="list">
          {leases.toReversed().map((lease) => (
            <Row
              key={lease.id}
              to={`/contrats/${lease.id}`}
              title={lease.tenant.name}
              detail={`Chez ${lease.owner.name}, fait le ${formatDate(lease.createdOn)}`}
            />
          ))}
        </ul>
      </Section>
      <Actions>
        <Link className="button" to="/contrats/nouveau">
          <Icon name="plus" />
          Nouveau contrat
        </Link>
      </Actions>
    </Screen>
  );
}
