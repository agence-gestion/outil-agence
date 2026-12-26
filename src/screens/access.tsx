import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { accessRequest, answerAccess } from '../data/agency.ts';
import { Actions, Screen } from '../ui/screen.tsx';

/** Seul Claude peut recevoir un accès : toute autre adresse de retour est refusée. */
const CLAUDE_CALLBACK = 'https://claude.ai/api/mcp/auth_callback';

const isClaude = (url: string) => url.split('?')[0] === CLAUDE_CALLBACK;

type Status = 'loading' | 'asking' | 'sending' | 'refused' | 'failed';

/** Supabase ouvre cet écran quand Claude demande à lire les données de l'agence. */
export function AccessScreen() {
  const [params] = useSearchParams();
  const id = params.get('authorization_id') ?? '';
  const [status, setStatus] = useState<Status>('loading');

  useEffect(() => {
    let isCurrent = true;
    async function load() {
      const request = id && (await accessRequest?.(id));
      if (!isCurrent) return;
      if (!request) return setStatus('failed');
      const isAnswered = 'redirect_url' in request;
      if (!isClaude(isAnswered ? request.redirect_url : request.redirect_uri)) {
        return setStatus('refused');
      }
      if (isAnswered) return window.location.replace(request.redirect_url);
      setStatus('asking');
    }
    load().catch(() => isCurrent && setStatus('failed'));
    return () => {
      isCurrent = false;
    };
  }, [id]);

  async function answer(isAllowed: boolean) {
    setStatus('sending');
    try {
      const url = await answerAccess?.(id, isAllowed);
      if (url && isClaude(url)) window.location.replace(url);
      else setStatus('failed');
    } catch {
      setStatus('failed');
    }
  }

  if (status === 'loading') return <Screen title="Un instant…">{null}</Screen>;

  if (status === 'refused' || status === 'failed') {
    return (
      <Screen title={status === 'refused' ? 'Accès refusé' : 'La demande n’a pas marché'}>
        <p>
          {status === 'refused'
            ? 'Cette demande ne vient pas de Claude. Rien n’a été partagé.'
            : 'Elle a peut-être expiré. Recommencez depuis Claude.'}
        </p>
        <Actions>
          <Link className="button" to="/">
            Retour à l’accueil
          </Link>
        </Actions>
      </Screen>
    );
  }

  return (
    <Screen title="Laisser Claude lire vos chiffres ?">
      <p>Claude (claude.ai) pourra voir :</p>
      <ul className="bullets">
        <li>les loyers pas encore payés, avec le nom des locataires ;</li>
        <li>ce qui reste à reverser à chaque propriétaire ;</li>
        <li>ce que l’agence a gagné.</li>
      </ul>
      <p>Il ne pourra rien ajouter, changer ni effacer.</p>
      <Actions>
        <button
          type="button"
          className="button"
          disabled={status === 'sending'}
          onClick={() => answer(true)}
        >
          Autoriser
        </button>
        <button
          type="button"
          className="text-button"
          disabled={status === 'sending'}
          onClick={() => answer(false)}
        >
          Refuser
        </button>
      </Actions>
    </Screen>
  );
}
