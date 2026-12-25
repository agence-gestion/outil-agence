import { type ComponentProps, type ReactNode, useId } from 'react';
import { formatNumber } from '../domain/format.ts';
import { Icon } from './icons.tsx';

interface TextFieldProps extends Omit<ComponentProps<'input'>, 'onChange' | 'value'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function TextField({ label, onChange, ...input }: TextFieldProps) {
  return (
    <label className="field">
      <span>{label}</span>
      <input autoComplete="off" {...input} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export const PhoneField = (props: Omit<TextFieldProps, 'label'>) => (
  <TextField
    label="Téléphone (WhatsApp)"
    type="tel"
    pattern="[+\d][\d\s.]{7,}"
    title="Un numéro de téléphone, avec l’indicatif s’il est étranger"
    required
    {...props}
  />
);

interface MoneyFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  max?: number | undefined;
  required?: boolean;
}

export function MoneyField({ label, value, onChange, max, required }: MoneyFieldProps) {
  const errorId = useId();
  const error = max !== undefined && value > max ? `${formatNumber(max)} F au plus` : '';
  return (
    <label className="field">
      <span>{label}</span>
      <span className="money-input">
        <input
          ref={(input) => input?.setCustomValidity(error)}
          inputMode="numeric"
          autoComplete="off"
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          value={value ? formatNumber(value) : ''}
          onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, '').slice(0, 9)))}
        />
        <span aria-hidden="true">F</span>
      </span>
      {error && (
        <span className="error" id={errorId}>
          {error}
        </span>
      )}
    </label>
  );
}

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}

export function SelectField({ label, value, onChange, options }: SelectFieldProps) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} required onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: ReactNode }[];
  className?: string;
}

/** Choix unique : pastilles par défaut, `cards` ou `segments` selon la classe. */
export function Choice<T extends string>(props: ChoiceProps<T>) {
  const { label, value, onChange, options, className = 'chips' } = props;
  const name = useId();
  return (
    <fieldset className={className}>
      <legend>{label}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            required
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

interface CheckFieldProps {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function CheckField({ title, hint, checked, onChange }: CheckFieldProps) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="check-box">
        <Icon name="check" />
      </span>
      <span>
        <span className="row-title">{title}</span>
        <span className="row-detail">{hint}</span>
      </span>
    </label>
  );
}
