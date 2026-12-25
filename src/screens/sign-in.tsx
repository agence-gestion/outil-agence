import { useState } from 'react';
import { retry, signIn, signOut } from '../data/agency.ts';
import { TextField } from '../ui/fields.tsx';
import { Actions, Screen } from '../ui/screen.tsx';

const MESSAGES = {
  ok: '',
  refused: 'Adresse ou mot de passe incorrect.',
  unreachable: 'Connexion impossible. Vérifiez internet, puis recommencez dans un instant.',
};

export function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isVisible, setIsVisible] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setIsSending(true);
    setError('');
    const result = await signIn?.(email.trim(), password);
    if (result) setError(MESSAGES[result]);
    setIsSending(false);
  }

  return (
    <Screen title="Connexion">
      <p>Entrez l’adresse e-mail et le mot de passe de l’agence.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextField
          label="Adresse e-mail"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={setEmail}
        />
        <TextField
          label="Mot de passe"
          type={isVisible ? 'text' : 'password'}
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={password}
          onChange={setPassword}
        />
        <button
          type="button"
          className="text-button"
          aria-pressed={isVisible}
          onClick={() => setIsVisible(!isVisible)}
        >
          Voir le mot de passe
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Actions>
          <button type="submit" className="button" disabled={isSending}>
            {isSending ? 'Connexion…' : 'Se connecter'}
          </button>
        </Actions>
      </form>
    </Screen>
  );
}

export const UnreachableScreen = () => (
  <Screen title="Pas de connexion">
    <p>Vos informations sont en sécurité, mais l’outil a besoin d’internet pour les ouvrir.</p>
    <Actions>
      <button type="button" className="button" onClick={retry}>
        Réessayer
      </button>
      <button type="button" className="text-button" onClick={signOut}>
        Se déconnecter
      </button>
    </Actions>
  </Screen>
);
