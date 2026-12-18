import type { AppData, AppSettings } from '../types';
import { APP_SCHEMA, INITIAL_PASSWORD_HASH, INITIAL_USERNAME } from './constants';

const DB_NAME = 'cobrapro_db';
const STORE_NAME = 'kv';
const DATA_KEY = 'app_data';
const LS_FALLBACK_KEY = 'cobrapro_data_fallback';

export function defaultSettings(): AppSettings {
  return {
    businessName: '',
    businessLogo: '',
    businessAddress: '',
    businessPhone: '',
    businessWhatsapp: '',
    printerAddress: null,
    printerName: null,
    printerWidth: 58,
    googleClientId: '',
    driveAccountEmail: null,
    driveAccountName: null,
    driveAccountPicture: null,
    backupFrequency: 'NEVER',
    backupTime: '21:00',
    lastBackupAt: null,
    lastBackupStatus: null,
    lastBackupMessage: '',
  };
}

export function createDefaultData(): AppData {
  return {
    schema: APP_SCHEMA,
    clients: [],
    loans: [],
    payments: [],
    routes: [],
    auth: {
      username: INITIAL_USERNAME,
      passwordHash: INITIAL_PASSWORD_HASH,
    },
    settings: defaultSettings(),
  };
}

/** Normaliza un respaldo o dato guardado para tolerar versiones anteriores. */
export function normalizeData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<AppData>;
  if (!Array.isArray(r.clients) || !Array.isArray(r.loans) || !Array.isArray(r.payments)) return null;

  const base = createDefaultData();
  const settings: AppSettings = { ...base.settings, ...(r.settings ?? {}) };
  const auth = r.auth && r.auth.username && r.auth.passwordHash ? r.auth : base.auth;

  return {
    schema: typeof r.schema === 'number' ? r.schema : APP_SCHEMA,
    clients: r.clients,
    loans: r.loans,
    payments: r.payments,
    routes: Array.isArray(r.routes) ? r.routes : [],
    auth: { username: String(auth.username), passwordHash: String(auth.passwordHash) },
    settings: {
      ...settings,
      businessLogo: settings.businessLogo || '',
      businessAddress: settings.businessAddress || '',
      businessPhone: settings.businessPhone || '',
      businessWhatsapp: settings.businessWhatsapp || '',
      printerAddress: settings.printerAddress ?? null,
      printerName: settings.printerName ?? null,
      printerWidth: settings.printerWidth === 80 ? 80 : 58,
      backupFrequency: settings.backupFrequency ?? 'NEVER',
      backupTime: settings.backupTime || '21:00',
      lastBackupStatus: settings.lastBackupStatus ?? null,
    },
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('No se pudo abrir la base local'));
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadData(): Promise<AppData | null> {
  try {
    const raw = await idbGet<unknown>(DATA_KEY);
    if (raw) return normalizeData(raw);
  } catch {
    // Continúa con el respaldo de localStorage.
  }
  try {
    const text = localStorage.getItem(LS_FALLBACK_KEY);
    if (text) return normalizeData(JSON.parse(text));
  } catch {
    // Sin datos previos.
  }
  return null;
}

export async function saveData(data: AppData): Promise<void> {
  try {
    await idbSet(DATA_KEY, data);
  } catch {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data));
    } catch {
      // Sin espacio suficiente; se conserva en memoria.
    }
  }
}
