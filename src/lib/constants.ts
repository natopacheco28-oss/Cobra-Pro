import type { Frequency, InterestMode, BackupFrequency } from '../types';

/**
 * Hash SHA-256 de la clave maestra / contraseña inicial.
 * La clave se compara siempre por hash y nunca se muestra en la interfaz.
 */
export const INITIAL_PASSWORD_HASH = '12b637dd6a40e81118a123a7dde7d54c584569c273c31ed71ef33fcaa373112a';
export const MASTER_KEY_HASH = INITIAL_PASSWORD_HASH;

/** Usuario inicial (codificado para no mostrarlo como texto plano en la interfaz). */
export const INITIAL_USERNAME = atob('bmF0bw==');

export const APP_VERSION = '1.2.1';
export const APP_SCHEMA = 1;
export const BACKUP_FILE_NAME = 'CobraPro-backup.json';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const GOOGLE_TOKEN_KEY = 'cobrapro_google_session_v1';
export const LOGIN_CLIENT_ID_KEY = 'cobrapro_google_client_id';
export const REMEMBER_KEY = 'cobrapro_remember_v1';

export const DEFAULT_GOOGLE_CLIENT_ID: string =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';

export const FREQUENCIES: { value: Frequency; label: string; per: string }[] = [
  { value: 'DIARIO', label: 'Diario', per: 'día' },
  { value: 'SEMANAL', label: 'Semanal', per: 'semana' },
  { value: 'QUINCENAL', label: 'Quincenal', per: 'quincena' },
  { value: 'MENSUAL', label: 'Mensual', per: 'mes' },
];

export const INTEREST_MODES: { value: InterestMode; label: string; hint: string }[] = [
  {
    value: 'PER_THOUSAND',
    label: 'Pago por $1,000',
    hint: 'Es lo que pagará el cliente por cada $1,000 prestados en cada periodo. Ya incluye capital e interés.',
  },
  {
    value: 'PERCENTAGE',
    label: 'Porcentaje',
    hint: 'Es el interés total sobre el capital. Ejemplo: 20% de $10,000 = $2,000 de interés; total $12,000.',
  },
  {
    value: 'FIXED_PER_PERIOD',
    label: 'Interés fijo',
    hint: 'Elige el monto exacto de interés que pagará en cada periodo, además de su abono a capital.',
  },
];

export const BACKUP_FREQUENCIES: { value: BackupFrequency; label: string }[] = [
  { value: 'NEVER', label: 'Nunca' },
  { value: 'DAILY', label: 'Diario' },
  { value: 'WEEKLY', label: 'Semanal' },
  { value: 'MONTHLY', label: 'Mensual' },
];

export const PAYMENT_METHODS = ['EFECTIVO', 'TRANSFERENCIA', 'OTRO'] as const;
