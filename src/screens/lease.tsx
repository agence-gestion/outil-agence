import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAgency } from '../data/agency.ts';
import { mustFind } from '../domain/rents.ts';
import type { Lease } from '../domain/types.ts';
import { download } from '../ui/download.ts';
import { Done } from '../ui/screen.tsx';

async function createFile(lease: Lease) {
  const { createLeasePdf } = await import('../domain/lease-pdf.ts');
  const bytes = await createLeasePdf(lease);
  return new File([bytes], `Contrat ${lease.tenant.name}.pdf`, { type: 'application/pdf' });
}

async function share(lease: Lease) {
  const file = await createFile(lease);
  if (!navigator.canShare?.({ files: [file] })) return download(file);
  try {
    await navigator.share({ files: [file], title: file.name });
  } catch (error) {
    const isClosedByUser = error instanceof DOMException && error.name === 'AbortError';
    if (!isClosedByUser) throw error;
  }
}

export function LeaseScreen() {
  const { leases } = useAgency();
  const lease = mustFind(leases, useParams().leaseId);
  const [hasFailed, setHasFailed] = useState(false);

  async function run(action: (lease: Lease) => Promise<void>) {
    setHasFailed(false);
    try {
      await action(lease);
    } catch {
      setHasFailed(true);
    }
  }

  return (
    <Done title="Contrat prêt" detail={`Contrat ${lease.tenant.name}.pdf`}>
      {hasFailed && (
        <p className="error" role="alert">
          Le PDF n’a pas pu être créé ou envoyé. Réessayez.
        </p>
      )}
      <button type="button" className="button" onClick={() => run(share)}>
        Envoyer sur WhatsApp
      </button>
      <button
        type="button"
        className="button secondary"
        onClick={() => run(async (current) => download(await createFile(current)))}
      >
        Télécharger pour imprimer
      </button>
      <Link className="text-button" to="/">
        Retour à l’accueil
      </Link>
    </Done>
  );
}
