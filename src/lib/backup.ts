import type { AppData, AppSettings, BackupFile } from '../types';
import { APP_SCHEMA } from './constants';
import { downloadBackupFile, uploadBackupFile } from './drive';
import { normalizeData } from './storage';

export function buildBackupFile(data: AppData): BackupFile {
  const { settings, ...rest } = data;
  // Los datos de la cuenta de Google se guardan, pero el token nunca se incluye.
  const safeSettings: AppSettings = { ...settings };
  return {
    app: 'CobraPro',
    schema: APP_SCHEMA,
    exportedAt: Date.now(),
    data: { ...rest, settings: safeSettings },
  };
}

export function serializeBackup(data: AppData): string {
  return JSON.stringify(buildBackupFile(data));
}

export function parseBackupFile(text: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo de respaldo está dañado o no es un JSON válido');
  }
  const backup = parsed as Partial<BackupFile>;
  if (!backup || backup.app !== 'CobraPro' || !backup.data) {
    throw new Error('El archivo no es un respaldo válido de Cobra Pro');
  }
  const data = normalizeData(backup.data);
  if (!data) throw new Error('El respaldo no contiene los datos esperados');
  return data;
}

export async function uploadBackupToDrive(
  accessToken: string,
  data: AppData,
): Promise<{ id: string; modifiedTime: string }> {
  const content = serializeBackup(data);
  const file = await uploadBackupFile(accessToken, content);
  return { id: file.id, modifiedTime: file.modifiedTime };
}

export async function downloadBackupFromDrive(
  accessToken: string,
): Promise<{ data: AppData; modifiedTime: string }> {
  const { file, content } = await downloadBackupFile(accessToken);
  return { data: parseBackupFile(content), modifiedTime: file.modifiedTime };
}

/** Calcula la próxima fecha programada de respaldo, o null si está desactivado. */
export function nextBackupDate(settings: AppSettings): Date | null {
  if (settings.backupFrequency === 'NEVER') return null;
  const [hStr, mStr] = (settings.backupTime || '21:00').split(':');
  const hours = Math.min(23, Math.max(0, Number(hStr) || 0));
  const minutes = Math.min(59, Math.max(0, Number(mStr) || 0));

  const next = new Date();
  if (!settings.lastBackupAt) {
    next.setHours(hours, minutes, 0, 0);
    if (next.getTime() < Date.now()) next.setDate(next.getDate() + 1);
    return next;
  }

  const last = new Date(settings.lastBackupAt);
  next.setTime(last.getTime());
  if (settings.backupFrequency === 'DAILY') next.setDate(next.getDate() + 1);
  else if (settings.backupFrequency === 'WEEKLY') next.setDate(next.getDate() + 7);
  else next.setMonth(next.getMonth() + 1);
  next.setHours(hours, minutes, 0, 0);
  return next;
}

export function isBackupDue(settings: AppSettings, now = Date.now()): boolean {
  if (settings.backupFrequency === 'NEVER') return false;
  const next = nextBackupDate(settings);
  return next !== null && now >= next.getTime();
}
