import type { IsoDate, Month } from './dates.ts';

export const PAY_METHODS = ['Wave', 'Orange Money', 'Virement', 'Espèces'] as const;
export type PayMethod = (typeof PAY_METHODS)[number];

export const HOME_TYPES = ['Appartement', 'Studio', 'Chambre', 'Villa', 'Local'] as const;
export type HomeType = (typeof HOME_TYPES)[number];

export interface Owner {
  id: string;
  name: string;
  phone: string;
  idNumber: string;
  address: string;
  payMethod: PayMethod;
  payAccount: string;
  /** Commission de l'agence en %, négociée avec chaque propriétaire. */
  rate: number;
  /** Jour du mois avant lequel l'argent lui est envoyé. */
  payoutDay: number;
}

export interface Home {
  id: string;
  ownerId: string;
  type: HomeType;
  address: string;
  unit: string;
  rooms: string;
  rent: number;
  charges: number;
}

/** Date limite de paiement : le jour `dueDay` du mois loué, ou du mois suivant. */
export interface DueTerms {
  dueDay: number;
  dueNextMonth: boolean;
}

export interface Tenant extends DueTerms {
  id: string;
  homeId: string;
  name: string;
  phone: string;
  idNumber: string;
  job: string;
  emergencyContact: string;
  movedIn: IsoDate;
  movedOut: IsoDate | null;
  /** Premier mois suivi dans l'outil : rien n'est réclamé avant. */
  firstMonth: Month;
}

export interface Payment {
  id: string;
  /** Un versement peut couvrir plusieurs mois : ses lignes partagent ce numéro. */
  receiptId: string;
  tenantId: string;
  ownerId: string;
  month: Month;
  amount: number;
  /** Figée à l'encaissement : changer le taux plus tard ne modifie pas le passé. */
  commission: number;
  paidOn: IsoDate;
  payoutId: string | null;
}

export interface Payout {
  id: string;
  ownerId: string;
  sentOn: IsoDate;
}

export interface LeaseTerms extends DueTerms {
  start: IsoDate;
  duration: '3 ans' | 'indéterminée';
  rent: number;
  charges: number;
  deposit: number;
  agencyFee: number;
  conditions: string[];
  otherCondition: string;
}

/** Copie des informations au jour du contrat, pour qu'il ne change plus ensuite. */
export interface Lease extends LeaseTerms {
  id: string;
  createdOn: IsoDate;
  owner: Pick<Owner, 'name' | 'idNumber' | 'address'>;
  tenant: Pick<Tenant, 'name' | 'idNumber' | 'job' | 'phone'>;
  home: Pick<Home, 'type' | 'address' | 'unit' | 'rooms'>;
}

export interface AgencyData {
  owners: Owner[];
  homes: Home[];
  tenants: Tenant[];
  payments: Payment[];
  payouts: Payout[];
  leases: Lease[];
}
