import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { App as CapApp } from '@capacitor/app';
import type {
  AppData,
  AppSettings,
  Client,
  ClientDraft,
  CollectionRoute,
  Loan,
  LoanDraft,
  Payment,
  PaymentMethod,
} from '../types';
import { REMEMBER_KEY } from '../lib/constants';
import { sha256Hex } from '../lib/crypto';
import { uid } from '../lib/format';
import { buildLoan } from '../lib/loan';
import { createDefaultData, loadData, saveData } from '../lib/storage';
import { isBackupDue, uploadBackupToDrive, downloadBackupFromDrive } from '../lib/backup';
import {
  clearGoogleSession,
  getValidGoogleSession,
  loadGoogleSession,
  resolveGoogleClientId,
  signInGoogle,
  type GoogleSession,
} from '../lib/google';
import { isNative } from '../lib/native';
import { disconnectPrinter } from '../lib/printer';

export interface RememberedCredentials {
  username: string;
  password: string;
}

function encodeText(text: string): string {
  try {
    return btoa(unescape(encodeURIComponent(text)));
  } catch {
    return '';
  }
}

function decodeText(text: string): string {
  try {
    return decodeURIComponent(escape(atob(text)));
  } catch {
    return '';
  }
}

export function loadRemembered(): RememberedCredentials | null {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { u?: string; p?: string };
    if (!parsed.u || !parsed.p) return null;
    const username = decodeText(parsed.u);
    const password = decodeText(parsed.p);
    if (!username || !password) return null;
    return { username, password };
  } catch {
    return null;
  }
}

function saveRemembered(username: string, password: string): void {
  try {
    localStorage.setItem(
      REMEMBER_KEY,
      JSON.stringify({ u: encodeText(username), p: encodeText(password) }),
    );
  } catch {
    // Sin almacenamiento disponible.
  }
}

function clearRemembered(): void {
  try {
    localStorage.removeItem(REMEMBER_KEY);
  } catch {
    // Nada que borrar.
  }
}

type ToastTone = 'info' | 'success' | 'error';

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface AppContextValue {
  data: AppData;
  loaded: boolean;
  sessionChecked: boolean;
  user: string | null;
  login: (username: string, password: string, remember: boolean) => Promise<string | null>;
  logout: () => void;
  saveClient: (draft: ClientDraft) => Promise<Client>;
  deleteClient: (id: string) => Promise<void>;
  addLoan: (draft: LoanDraft) => Promise<Loan>;
  addPayment: (input: {
    loanId: string;
    amount: number;
    method: PaymentMethod;
    note: string;
    paidAt: number;
  }) => Promise<Payment>;
  saveRoute: (draft: {
    id?: string;
    name: string;
    collector: string;
    notes: string;
    active: boolean;
    clientIds: string[];
  }) => Promise<void>;
  deleteRoute: (id: string) => Promise<void>;
  toggleRouteVisited: (routeId: string, clientId: string) => void;
  removeRouteClient: (routeId: string, clientId: string) => void;
  changeCredentials: (username: string, password: string) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => void;
  replaceData: (newData: AppData) => Promise<void>;
  wipeAllData: () => Promise<void>;
  connectGoogle: (clientIdOverride?: string) => Promise<void>;
  disconnectGoogle: () => void;
  backupNow: (clientIdOverride?: string) => Promise<void>;
  restoreFromDrive: (clientIdOverride?: string) => Promise<void>;
  toast: (message: string, tone?: ToastTone) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => createDefaultData());
  const [loaded, setLoaded] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const dataRef = useRef<AppData>(data);
  const backupRunning = useRef(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const toast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Carga inicial de datos locales.
  useEffect(() => {
    let active = true;
    (async () => {
      const loadedData = await loadData();
      if (!active) return;
      const next = loadedData ?? createDefaultData();
      setData(next);
      dataRef.current = next;
      setLoaded(true);
      if (!loadedData) void saveData(next);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Autoguardado local (IndexedDB).
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      void saveData(data);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [data, loaded]);

  // Revisa si hay credenciales recordadas para entrar sin escribir.
  useEffect(() => {
    if (!loaded) return;
    const remembered = loadRemembered();
    if (!remembered) {
      setSessionChecked(true);
      return;
    }
    (async () => {
      const hash = await sha256Hex(remembered.password);
      const valid =
        remembered.username.trim().toLowerCase() === data.auth.username.toLowerCase() &&
        hash === data.auth.passwordHash;
      if (valid) setUser(data.auth.username);
      setSessionChecked(true);
    })();
  }, [loaded, data.auth]);

  const login = useCallback(
    async (username: string, password: string, remember: boolean): Promise<string | null> => {
      const cleanUser = username.trim();
      if (!cleanUser) return 'Escribe tu usuario';
      if (!password) return 'Escribe tu contraseña';
      if (cleanUser.toLowerCase() !== data.auth.username.toLowerCase()) {
        return 'Usuario o contraseña incorrectos';
      }
      const hash = await sha256Hex(password);
      if (hash !== data.auth.passwordHash) return 'Usuario o contraseña incorrectos';
      setUser(data.auth.username);
      if (remember) saveRemembered(data.auth.username, password);
      else clearRemembered();
      return null;
    },
    [data.auth],
  );

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const saveClient = useCallback(async (draft: ClientDraft): Promise<Client> => {
    const name = draft.name.trim();
    const phone = draft.phone.trim();
    if (!name) throw new Error('El nombre del cliente es obligatorio');
    if (!phone) throw new Error('El teléfono del cliente es obligatorio');
    if ((draft.lat === undefined) !== (draft.lng === undefined)) {
      throw new Error('Captura latitud y longitud, o deja ambas vacías');
    }
    if (draft.lat !== undefined && (draft.lat < -90 || draft.lat > 90)) {
      throw new Error('La latitud debe estar entre -90 y 90');
    }
    if (draft.lng !== undefined && (draft.lng < -180 || draft.lng > 180)) {
      throw new Error('La longitud debe estar entre -180 y 180');
    }

    const now = Date.now();
    let saved: Client;
    setData((prev) => {
      if (draft.id) {
        let updated: Client | null = null;
        const clients = prev.clients.map((c) => {
          if (c.id !== draft.id) return c;
          updated = {
            ...c,
            name,
            phone,
            address: draft.address.trim(),
            notes: draft.notes.trim(),
            lat: draft.lat,
            lng: draft.lng,
            accuracy: draft.accuracy,
            ineFront: draft.ineFront,
            ineBack: draft.ineBack,
            photoClient: draft.photoClient,
            photoHouse: draft.photoHouse,
            updatedAt: now,
          };
          return updated;
        });
        if (!updated) throw new Error('El cliente ya no existe');
        saved = updated;
        return { ...prev, clients };
      }
      const created: Client = {
        id: uid('cli'),
        name,
        phone,
        address: draft.address.trim(),
        notes: draft.notes.trim(),
        lat: draft.lat,
        lng: draft.lng,
        accuracy: draft.accuracy,
        ineFront: draft.ineFront,
        ineBack: draft.ineBack,
        photoClient: draft.photoClient,
        photoHouse: draft.photoHouse,
        createdAt: now,
        updatedAt: now,
      };
      saved = created;
      return { ...prev, clients: [...prev.clients, created] };
    });
    return saved!;
  }, []);

  const deleteClient = useCallback(async (id: string) => {
    const current = dataRef.current;
    if (current.loans.some((l) => l.clientId === id)) {
      throw new Error('No se puede eliminar: el cliente tiene créditos registrados');
    }
    setData((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== id),
      routes: prev.routes.map((r) => ({
        ...r,
        clientIds: r.clientIds.filter((cid) => cid !== id),
        visitedIds: r.visitedIds.filter((cid) => cid !== id),
      })),
    }));
  }, []);

  const addLoan = useCallback(async (draft: LoanDraft): Promise<Loan> => {
    if (!draft.clientId) throw new Error('Selecciona un cliente');
    if (!Number.isFinite(draft.principal) || draft.principal <= 0) {
      throw new Error('El capital debe ser mayor a 0');
    }
    if (!Number.isFinite(draft.installments) || draft.installments < 1) {
      throw new Error('El número de pagos debe ser al menos 1');
    }
    if (draft.interestMode === 'PER_THOUSAND') {
      if (!Number.isFinite(draft.ratePerThousand) || (draft.ratePerThousand ?? -1) < 0) {
        throw new Error('Indica cuánto pagará por cada $1,000');
      }
    } else if (draft.interestMode === 'PERCENTAGE') {
      if (!Number.isFinite(draft.percent) || (draft.percent ?? -1) < 0) {
        throw new Error('Indica el porcentaje de interés');
      }
    } else if (!Number.isFinite(draft.fixedInterest) || (draft.fixedInterest ?? -1) < 0) {
      throw new Error('Indica el interés a pagar por periodo');
    }
    const loan = buildLoan(draft);
    setData((prev) => ({ ...prev, loans: [loan, ...prev.loans] }));
    return loan;
  }, []);

  const addPayment = useCallback(
    async (input: {
      loanId: string;
      amount: number;
      method: PaymentMethod;
      note: string;
      paidAt: number;
    }): Promise<Payment> => {
      const current = dataRef.current;
      const loan = current.loans.find((l) => l.id === input.loanId);
      if (!loan) throw new Error('Selecciona un crédito válido');
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('El importe del abono debe ser mayor a 0');
      }
      const payment: Payment = {
        id: uid('pay'),
        loanId: loan.id,
        clientId: loan.clientId,
        amount: Math.round(input.amount * 100) / 100,
        method: input.method,
        note: input.note.trim(),
        paidAt: input.paidAt,
      };
      const newPaid =
        current.payments
          .filter((p) => p.loanId === loan.id)
          .reduce((sum, p) => sum + p.amount, 0) + payment.amount;
      const becomesPaid = newPaid >= loan.total - 0.01;
      setData((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
        loans: prev.loans.map((l) =>
          l.id === loan.id && (becomesPaid || l.status === 'LIQUIDADO')
            ? { ...l, status: becomesPaid ? 'LIQUIDADO' : l.status }
            : l,
        ),
      }));
      return payment;
    },
    [],
  );

  const saveRoute = useCallback(
    async (draft: {
      id?: string;
      name: string;
      collector: string;
      notes: string;
      active: boolean;
      clientIds: string[];
    }) => {
      const name = draft.name.trim();
      if (!name) throw new Error('El nombre de la ruta es obligatorio');
      setData((prev) => {
        if (draft.id) {
          return {
            ...prev,
            routes: prev.routes.map((r) =>
              r.id === draft.id
                ? {
                    ...r,
                    name,
                    collector: draft.collector.trim(),
                    notes: draft.notes.trim(),
                    active: draft.active,
                    clientIds: draft.clientIds,
                    visitedIds: r.visitedIds.filter((id) => draft.clientIds.includes(id)),
                  }
                : r,
            ),
          };
        }
        const route: CollectionRoute = {
          id: uid('rt'),
          name,
          collector: draft.collector.trim(),
          notes: draft.notes.trim(),
          active: draft.active,
          clientIds: draft.clientIds,
          visitedIds: [],
          createdAt: Date.now(),
        };
        return { ...prev, routes: [route, ...prev.routes] };
      });
    },
    [],
  );

  const deleteRoute = useCallback(async (id: string) => {
    setData((prev) => ({ ...prev, routes: prev.routes.filter((r) => r.id !== id) }));
  }, []);

  const toggleRouteVisited = useCallback((routeId: string, clientId: string) => {
    setData((prev) => ({
      ...prev,
      routes: prev.routes.map((r) => {
        if (r.id !== routeId) return r;
        const visited = r.visitedIds.includes(clientId);
        return {
          ...r,
          visitedIds: visited
            ? r.visitedIds.filter((id) => id !== clientId)
            : [...r.visitedIds, clientId],
        };
      }),
    }));
  }, []);

  const removeRouteClient = useCallback((routeId: string, clientId: string) => {
    setData((prev) => ({
      ...prev,
      routes: prev.routes.map((r) =>
        r.id === routeId
          ? {
              ...r,
              clientIds: r.clientIds.filter((id) => id !== clientId),
              visitedIds: r.visitedIds.filter((id) => id !== clientId),
            }
          : r,
      ),
    }));
  }, []);

  const changeCredentials = useCallback(async (username: string, password: string) => {
    const cleanUser = username.trim();
    if (cleanUser.length < 3) throw new Error('El usuario debe tener al menos 3 caracteres');
    if (/\s/.test(cleanUser)) throw new Error('El usuario no puede tener espacios');
    if (password.length < 4) throw new Error('La contraseña debe tener al menos 4 caracteres');
    const passwordHash = await sha256Hex(password);
    setData((prev) => ({
      ...prev,
      auth: { username: cleanUser, passwordHash },
    }));
    setUser(cleanUser);
    if (loadRemembered()) saveRemembered(cleanUser, password);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const replaceData = useCallback(async (newData: AppData) => {
    dataRef.current = newData;
    setData(newData);
    await saveData(newData);
  }, []);

  /** Borra todos los datos y deja la app como nueva (requiere clave maestra en Ajustes). */
  const wipeAllData = useCallback(async () => {
    const fresh = createDefaultData();
    await disconnectPrinter();
    clearGoogleSession();
    clearRemembered();
    try {
      for (let i = localStorage.length - 1; i >= 0; i -= 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith('cobrapro')) localStorage.removeItem(key);
      }
    } catch {
      // Sin almacenamiento local disponible.
    }
    dataRef.current = fresh;
    setData(fresh);
    await saveData(fresh);
    setUser(null);
  }, []);

  const runBackupWithSession = useCallback(
    async (session: GoogleSession, baseData: AppData) => {
      const result = await uploadBackupToDrive(session.accessToken, baseData);
      return result;
    },
    [],
  );

  const markBackupResult = useCallback(
    (ok: boolean, message: string, session?: GoogleSession) => {
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...(ok ? { lastBackupAt: Date.now() } : {}),
          lastBackupStatus: ok ? 'OK' : 'ERROR',
          lastBackupMessage: message,
          ...(session
            ? {
                driveAccountEmail: session.email || prev.settings.driveAccountEmail,
                driveAccountName: session.name || prev.settings.driveAccountName,
                driveAccountPicture: session.picture || prev.settings.driveAccountPicture,
              }
            : {}),
        },
      }));
    },
    [],
  );

  const connectGoogle = useCallback(async (clientIdOverride?: string) => {
    const current = dataRef.current;
    const clientId = clientIdOverride?.trim() || resolveGoogleClientId(current.settings.googleClientId);
    const session = await signInGoogle(clientId);
    const withAccount: AppData = {
      ...current,
      settings: {
        ...current.settings,
        googleClientId: clientId,
        driveAccountEmail: session.email || current.settings.driveAccountEmail,
        driveAccountName: session.name || current.settings.driveAccountName,
        driveAccountPicture: session.picture || current.settings.driveAccountPicture,
      },
    };
    dataRef.current = withAccount;
    setData(withAccount);
    try {
      await runBackupWithSession(session, withAccount);
      markBackupResult(true, 'Cuenta conectada y primer respaldo subido.', session);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo subir el respaldo';
      markBackupResult(false, message, session);
      throw new Error(`Cuenta conectada, pero falló el respaldo: ${message}`);
    }
  }, [runBackupWithSession, markBackupResult]);

  const disconnectGoogle = useCallback(() => {
    clearGoogleSession();
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        driveAccountEmail: null,
        driveAccountName: null,
        driveAccountPicture: null,
      },
    }));
  }, []);

  const backupNow = useCallback(async (clientIdOverride?: string) => {
    const current = dataRef.current;
    const clientId = clientIdOverride?.trim() || resolveGoogleClientId(current.settings.googleClientId);
    const session = await getValidGoogleSession(clientId, true);
    if (!session) throw new Error('Conecta primero tu cuenta de Google Drive');
    try {
      await runBackupWithSession(session, current);
      markBackupResult(true, 'Respaldo manual completado.', session);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo subir el respaldo';
      markBackupResult(false, message, session);
      throw new Error(message);
    }
  }, [runBackupWithSession, markBackupResult]);

  const restoreFromDrive = useCallback(async (clientIdOverride?: string) => {
    const current = dataRef.current;
    const clientId = clientIdOverride?.trim() || resolveGoogleClientId(current.settings.googleClientId);
    const session = await getValidGoogleSession(clientId, true);
    if (!session) throw new Error('Conecta primero tu cuenta de Google Drive');
    const downloaded = await downloadBackupFromDrive(session.accessToken);
    const restored = downloaded.data;
    restored.settings = {
      ...restored.settings,
      googleClientId: restored.settings.googleClientId || current.settings.googleClientId || clientId,
      driveAccountEmail: session.email || restored.settings.driveAccountEmail,
      driveAccountName: session.name || restored.settings.driveAccountName,
      driveAccountPicture: session.picture || restored.settings.driveAccountPicture,
      lastBackupMessage: 'Datos restaurados desde Google Drive.',
    };
    await replaceData(restored);
    if (loadRemembered()) clearRemembered();
    setUser(null);
  }, [replaceData]);

  // Respaldo automático programado (diario / semanal / mensual) a la hora elegida.
  useEffect(() => {
    if (!loaded) return;

    const check = async () => {
      const current = dataRef.current;
      if (backupRunning.current) return;
      if (!isBackupDue(current.settings)) return;
      if (!current.settings.driveAccountEmail) return;
      const clientId = resolveGoogleClientId(current.settings.googleClientId);
      if (!loadGoogleSession()) return;

      const session = await getValidGoogleSession(clientId, false);
      if (!session) {
        if (current.settings.lastBackupStatus !== 'ERROR') {
          setData((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              lastBackupStatus: 'ERROR',
              lastBackupMessage:
                'La sesión de Google expiró. Entra a Ajustes y pulsa "Respaldar ahora" para reconectar.',
            },
          }));
        }
        return;
      }

      backupRunning.current = true;
      try {
        await runBackupWithSession(session, current);
        setData((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            lastBackupAt: Date.now(),
            lastBackupStatus: 'OK',
            lastBackupMessage: 'Respaldo automático completado.',
            driveAccountEmail: session.email || prev.settings.driveAccountEmail,
            driveAccountName: session.name || prev.settings.driveAccountName,
            driveAccountPicture: session.picture || prev.settings.driveAccountPicture,
          },
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Error en el respaldo automático';
        setData((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            lastBackupStatus: 'ERROR',
            lastBackupMessage: message,
          },
        }));
      } finally {
        backupRunning.current = false;
      }
    };

    void check();
    const interval = window.setInterval(() => void check(), 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    let nativeSub: { remove: () => Promise<void> } | undefined;
    if (isNative()) {
      CapApp.addListener('resume', () => void check())
        .then((handle) => {
          nativeSub = handle;
        })
        .catch(() => undefined);
    }
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      if (nativeSub) void nativeSub.remove();
    };
  }, [loaded, runBackupWithSession]);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      loaded,
      sessionChecked,
      user,
      login,
      logout,
      saveClient,
      deleteClient,
      addLoan,
      addPayment,
      saveRoute,
      deleteRoute,
      toggleRouteVisited,
      removeRouteClient,
      changeCredentials,
      updateSettings,
      replaceData,
      wipeAllData,
      connectGoogle,
      disconnectGoogle,
      backupNow,
      restoreFromDrive,
      toast,
    }),
    [
      data,
      loaded,
      sessionChecked,
      user,
      login,
      logout,
      saveClient,
      deleteClient,
      addLoan,
      addPayment,
      saveRoute,
      deleteRoute,
      toggleRouteVisited,
      removeRouteClient,
      changeCredentials,
      updateSettings,
      replaceData,
      wipeAllData,
      connectGoogle,
      disconnectGoogle,
      backupNow,
      restoreFromDrive,
      toast,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-8">
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            className={[
              'animate-toast-in pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm font-medium shadow-lg',
              item.tone === 'success'
                ? 'bg-success text-white'
                : item.tone === 'error'
                  ? 'bg-danger text-white'
                  : 'bg-graphite text-white',
            ].join(' ')}
          >
            {item.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}
