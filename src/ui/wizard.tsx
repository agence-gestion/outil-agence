import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { Actions, Screen } from './screen.tsx';

export interface Step {
  title: string;
  content: ReactNode;
}

interface WizardProps {
  steps: Step[];
  initialStep?: number;
  exit: string;
  submitLabel?: string;
  onDone: () => void;
}

/** Saisie en petites étapes ; le navigateur vérifie les champs avant de passer à la suite. */
export function Wizard(props: WizardProps) {
  const { steps, initialStep = 0, exit, submitLabel = 'Enregistrer', onDone } = props;
  const [index, setIndex] = useState(initialStep);
  const step = steps[index];
  if (!step) return null;

  const isLast = index === steps.length - 1;
  return (
    <Screen
      title={step.title}
      className="wizard"
      {...(index > 0 ? { onBack: () => setIndex(index - 1) } : { back: exit })}
      aside={
        <Link className="text-button" to={exit}>
          Quitter
        </Link>
      }
    >
      <p className="wizard-progress">
        <progress value={index + 1} max={steps.length} aria-hidden="true" />
        Étape {index + 1} sur {steps.length}
      </p>
      <form
        key={index}
        onSubmit={(event) => {
          event.preventDefault();
          if (isLast) onDone();
          else setIndex(index + 1);
        }}
      >
        {step.content}
        <Actions>
          <button type="submit" className="button">
            {isLast ? submitLabel : 'Continuer'}
          </button>
        </Actions>
      </form>
    </Screen>
  );
}
