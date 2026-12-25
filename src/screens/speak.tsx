import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAgency } from '../data/agency.ts';
import { parseRentSentence } from '../domain/voice.ts';
import { Icon } from '../ui/icons.tsx';
import { Actions, Screen } from '../ui/screen.tsx';
import { createRecognition, type Recognition } from '../ui/speech.ts';

const ERRORS: Record<string, string> = {
  unsupported: 'Ce téléphone ne permet pas la voix ici. Écrivez le loyer à la place.',
  'not-allowed': 'Le micro est bloqué. Autorisez-le dans les réglages du téléphone.',
  network: 'La voix a besoin d’internet. Réessayez ou écrivez.',
};
const NOT_HEARD = 'Je n’ai rien entendu. Réessayez, ou écrivez.';

export function SpeakScreen() {
  const { tenants } = useAgency();
  const navigate = useNavigate();
  const recognition = useRef<Recognition | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState('');

  function finish(text: string) {
    const { amount, tenant } = parseRentSentence(
      text,
      tenants.filter(({ movedOut }) => !movedOut),
    );
    const params = new URLSearchParams();
    if (tenant) params.set('locataire', tenant.id);
    if (amount) params.set('montant', String(amount));
    const isComplete = tenant && amount;
    navigate(`/loyers/${isComplete ? 'verifier' : 'nouveau'}?${params}`, {
      replace: true,
      state: { heard: text },
    });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: une écoute par essai, pas par rendu.
  useEffect(() => {
    setHeard('');
    setError('');
    recognition.current = createRecognition({
      onText: setHeard,
      onError: (code) => setError(ERRORS[code] ?? NOT_HEARD),
      onEnd: (text) => (text ? finish(text) : setError((current) => current || NOT_HEARD)),
    });
    return () => recognition.current?.cancel();
  }, [attempt]);

  return (
    <Screen title={error ? 'La voix n’a pas marché' : 'Je vous écoute'} back="/" className="speak">
      <p className="soft" aria-live="polite">
        {error || heard || '« J’ai reçu 150 000 de Modou »'}
      </p>
      {!error && (
        <svg className="waves" viewBox="0 0 390 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 62C38 62 56 22 98 30S154 100 200 88 256 14 300 30 354 70 390 58" />
          <path d="M0 70C46 86 56 22 98 38S154 108 200 96 256 22 300 38 354 78 390 66" />
        </svg>
      )}
      <Actions>
        {error ? (
          <button type="button" className="button" onClick={() => setAttempt(attempt + 1)}>
            Réessayer
          </button>
        ) : (
          <button type="button" className="stop-button" onClick={() => recognition.current?.stop()}>
            <span aria-hidden="true" />
            J’ai fini
          </button>
        )}
        <Link className="text-button" to="/loyers/nouveau">
          <Icon name="pen" />
          Écrire à la place
        </Link>
      </Actions>
    </Screen>
  );
}
