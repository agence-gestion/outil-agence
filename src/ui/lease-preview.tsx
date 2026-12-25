import { leaseSections } from '../domain/lease.ts';
import type { Lease } from '../domain/types.ts';

export const LeasePreview = ({ lease }: { lease: Omit<Lease, 'id'> }) => (
  <article className="paper">
    <h2>Contrat de bail d’habitation</h2>
    {leaseSections(lease).map(({ title, lines }) => (
      <section key={title}>
        <h3>{title}</h3>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </section>
    ))}
  </article>
);
