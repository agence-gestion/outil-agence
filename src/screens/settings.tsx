import { useState } from 'react';
import { createBackup, isSample, resetSample, signOut } from '../data/agency.ts';
import { setTextSize, TEXT_SIZES, type TextSize, usePreferences } from '../data/preferences.ts';
import { download } from '../ui/download.ts';
import { Choice } from '../ui/fields.tsx';
import { Row, Section } from '../ui/lists.tsx';
import { Screen } from '../ui/screen.tsx';

const SIZE_OPTIONS = (Object.keys(TEXT_SIZES) as TextSize[]).map((value) => ({
  value,
  label: TEXT_SIZES[value],
}));

function BackupSection() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'failed'>('idle');

  async function save() {
    setStatus('loading');
    try {
      download(await createBackup());
      setStatus('done');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <Section title="Copie de mes données">
      <p>
        Une fois par semaine, gardez une copie de tout. Elle contient des informations privées :
        rangez-la dans un endroit sûr.
      </p>
      <button type="button" className="text-button" onClick={save} disabled={status === 'loading'}>
        Télécharger une copie
      </button>
      {status === 'done' && <p role="status">Copie prête, dans vos téléchargements.</p>}
      {status === 'failed' && (
        <p className="error" role="alert">
          La copie n’a pas pu être faite. Vérifiez votre connexion internet, puis recommencez.
        </p>
      )}
    </Section>
  );
}

export function SettingsScreen() {
  const { textSize } = usePreferences();

  function reset() {
    if (window.confirm('Effacer vos essais et remettre les données d’exemple ?')) resetSample();
  }

  return (
    <Screen title="Réglages" back="/">
      <Choice
        className="segments"
        label="Taille du texte"
        value={textSize}
        onChange={setTextSize}
        options={SIZE_OPTIONS}
      />
      <Section title="Mon agence">
        <ul className="list">
          <Row
            to="/proprietaires"
            icon="people"
            title="Mes propriétaires"
            detail="Ajouter, changer un taux"
          />
          <Row to="/contrats" icon="document" title="Mes contrats" detail="Contrats de bail" />
        </ul>
      </Section>
      <BackupSection />
      {isSample ? (
        <Section title="Version d’essai">
          <p>
            Les noms et montants sont inventés et restent sur cet appareil. N’entrez pas encore de
            vraies informations.
          </p>
          <button type="button" className="text-button danger" onClick={reset}>
            Remettre les données d’exemple
          </button>
        </Section>
      ) : (
        <Section title="Mon compte">
          <p>Vos informations sont gardées en ligne, derrière votre mot de passe.</p>
          <button type="button" className="text-button" onClick={signOut}>
            Se déconnecter
          </button>
        </Section>
      )}
    </Screen>
  );
}
