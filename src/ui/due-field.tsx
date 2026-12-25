import { dueLabel } from '../domain/lease.ts';
import type { DueTerms } from '../domain/types.ts';
import { SelectField } from './fields.tsx';

const TERMS: DueTerms[] = [true, false].flatMap((dueNextMonth) =>
  [5, 10, 15, 20, 25].map((dueDay) => ({ dueDay, dueNextMonth })),
);

interface DueFieldProps {
  value: DueTerms;
  onChange: (terms: DueTerms) => void;
}

export function DueField({ value, onChange }: DueFieldProps) {
  const current = dueLabel(value);
  const terms = TERMS.some((term) => dueLabel(term) === current) ? TERMS : [value, ...TERMS];
  return (
    <SelectField
      label="Loyer payé avant le"
      value={current}
      onChange={(label) => {
        const chosen = terms.find((term) => dueLabel(term) === label);
        if (chosen) onChange({ dueDay: chosen.dueDay, dueNextMonth: chosen.dueNextMonth });
      }}
      options={terms.map((term) => ({ value: dueLabel(term), label: dueLabel(term) }))}
    />
  );
}
