import { HOME_TYPES, type Home } from '../domain/types.ts';
import { Choice, MoneyField, TextField } from './fields.tsx';

export type HomeDraft = Omit<Home, 'id' | 'ownerId'>;

export const EMPTY_HOME: HomeDraft = {
  type: 'Appartement',
  address: '',
  unit: '',
  rooms: '',
  rent: 0,
  charges: 0,
};

interface HomeFieldsProps {
  value: HomeDraft;
  onChange: (home: HomeDraft) => void;
}

export function HomeFields({ value, onChange }: HomeFieldsProps) {
  const set = (change: Partial<HomeDraft>) => onChange({ ...value, ...change });
  return (
    <div className="fields">
      <Choice
        label="Type"
        value={value.type}
        onChange={(type) => set({ type })}
        options={HOME_TYPES.map((type) => ({ value: type, label: type }))}
      />
      <TextField
        label="Adresse ou quartier"
        required
        value={value.address}
        onChange={(address) => set({ address })}
      />
      <div className="pair">
        <TextField label="Étage et porte" value={value.unit} onChange={(unit) => set({ unit })} />
        <TextField
          label="Pièces"
          type="number"
          inputMode="numeric"
          min={1}
          value={value.rooms}
          onChange={(rooms) => set({ rooms })}
        />
      </div>
      <div className="pair">
        <MoneyField
          label="Loyer par mois"
          required
          value={value.rent}
          onChange={(rent) => set({ rent })}
        />
        <MoneyField
          label="Charges"
          value={value.charges}
          onChange={(charges) => set({ charges })}
        />
      </div>
    </div>
  );
}
