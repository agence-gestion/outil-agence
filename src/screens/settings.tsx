import { isSample, resetSample, signOut } from '../data/agency.ts';
import { setTextSize, TEXT_SIZES, type TextSize, usePreferences } from '../data/preferences.ts';
import { Choice } from '../ui/fields.tsx';
import { Row, Section } from '../ui/lists.tsx';
import { Screen } from '../ui/screen.tsx';

const SIZE_OPTIONS = (Object.keys(TEXT_SIZES) as TextSize[]).map((value) => ({
  value,
  label: TEXT_SIZES[value],
}));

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
