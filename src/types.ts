export type Frequency = 'DIARIO' | 'SEMANAL' | 'QUINCENAL' | 'MENSUAL';
export type InterestMode = 'PER_THOUSAND' | 'PERCENTAGE' | 'FIXED_PER_PERIOD';
export type PaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO';
export type LoanStatus = 'ACTIVO' | 'LIQUIDADO' | 'CANCELADO';
export type BackupFrequency = 'NEVER' | 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface Client {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  ineFront?: string;
  ineBack?: string;
  photoClient?: string;
  photoHouse?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Loan {
  id: string;
  clientId: string;
  principal: number;
  frequency: Frequency;
  interestMode: InterestMode;
  ratePerThousand?: number;
  percent?: number;
  fixedInterest?: number;
  interestPerPeriod: number;
  installments: number;
  installmentAmount: number;
  totalInterest: number;
  total: number;
  startDate: number;
  status: LoanStatus;
  notes: string;
  createdAt: number;
}

export interface Payment {
  id: string;
  loanId: string;
  clientId: string;
  amount: number;
  method: PaymentMethod;
  note: string;
  paidAt: number;
}

export interface CollectionRoute {
  id: string;
  name: string;
  collector: string;
  notes: string;
  active: boolean;
  clientIds: string[];
  visitedIds: string[];
  createdAt: number;
}

export interface AuthData {
  username: string;
  passwordHash: string;
}

export interface AppSettings {
  businessName: string;
  businessLogo: string;
  businessAddress: string;
  businessPhone: string;
  businessWhatsapp: string;
  printerAddress: string | null;
  printerName: string | null;
  printerWidth: 58 | 80;
  googleClientId: string;
  driveAccountEmail: string | null;
  driveAccountName: string | null;
  driveAccountPicture: string | null;
  backupFrequency: BackupFrequency;
  backupTime: string;
  lastBackupAt: number | null;
  lastBackupStatus: 'OK' | 'ERROR' | null;
  lastBackupMessage: string;
}

export interface AppData {
  schema: number;
  clients: Client[];
  loans: Loan[];
  payments: Payment[];
  routes: CollectionRoute[];
  auth: AuthData;
  settings: AppSettings;
}

export interface BackupFile {
  app: 'CobraPro';
  schema: number;
  exportedAt: number;
  data: AppData;
}

export interface ClientDraft {
  id?: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  ineFront?: string;
  ineBack?: string;
  photoClient?: string;
  photoHouse?: string;
}

export interface LoanDraft {
  clientId: string;
  principal: number;
  frequency: Frequency;
  interestMode: InterestMode;
  ratePerThousand?: number;
  percent?: number;
  fixedInterest?: number;
  installments: number;
  startDate: number;
  notes: string;
}
