import { SocialLogin } from '@capgo/capacitor-social-login';
import type { GoogleLoginResponseOnline } from '@capgo/capacitor-social-login';
import { DEFAULT_GOOGLE_CLIENT_ID, DRIVE_SCOPE, GOOGLE_TOKEN_KEY } from './constants';

export interface GoogleSession {
  accessToken: string;
  expiresAt: number;
  email: string;
  name: string;
  picture: string;
}

let initializedClientId: string | null = null;

export function resolveGoogleClientId(savedClientId?: string): string {
  if (savedClientId && savedClientId.trim()) return savedClientId.trim();
  try {
    const local = localStorage.getItem('cobrapro_google_client_id');
    if (local && local.trim()) return local.trim();
  } catch {
    // Sin almacenamiento local.
  }
  return DEFAULT_GOOGLE_CLIENT_ID;
}

export function loadGoogleSession(): GoogleSession | null {
  try {
    const raw = localStorage.getItem(GOOGLE_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GoogleSession;
    if (!parsed || !parsed.accessToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

function storeGoogleSession(session: GoogleSession): void {
  try {
    localStorage.setItem(GOOGLE_TOKEN_KEY, JSON.stringify(session));
  } catch {
    // Si no se puede guardar, la sesión vive en memoria del flujo actual.
  }
}

export function clearGoogleSession(): void {
  try {
    localStorage.removeItem(GOOGLE_TOKEN_KEY);
  } catch {
    // Nada que borrar.
  }
  if (initializedClientId) {
    SocialLogin.logout({ provider: 'google' }).catch(() => undefined);
    initializedClientId = null;
  }
}

async function ensureInitialized(clientId: string): Promise<void> {
  if (initializedClientId === clientId) return;
  await SocialLogin.initialize({
    google: {
      webClientId: clientId,
      mode: 'online',
    },
  });
  initializedClientId = clientId;
}

function friendlyGoogleError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const lower = raw.toLowerCase();
  if (lower.includes('cancel') || lower.includes('12501') || lower.includes('popup_closed')) {
    return 'Se canceló el inicio de sesión con Google';
  }
  if (lower.includes('client id') || lower.includes('clientid') || lower.includes('10:')) {
    return 'El inicio de sesión con Google no está configurado correctamente en esta versión.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Sin conexión a internet. Revisa tu red e intenta de nuevo.';
  }
  return raw ? `No se pudo conectar con Google: ${raw}` : 'No se pudo conectar con Google';
}

/** Inicia sesión con Google solicitando permiso a Google Drive (drive.file). */
export async function signInGoogle(clientId: string): Promise<GoogleSession> {
  if (!clientId) {
    throw new Error('Google Drive no está configurado en esta versión de la app');
  }
  try {
    await ensureInitialized(clientId);
    const response = await SocialLogin.login({
      provider: 'google',
      options: {
        scopes: [DRIVE_SCOPE, 'email', 'profile'],
        forceRefreshToken: false,
      },
    });
    const result = response.result as GoogleLoginResponseOnline;
    const token = result.accessToken?.token;
    if (!token) throw new Error('Google no devolvió un token de acceso');

    let expiresAt = Date.now() + 50 * 60 * 1000;
    const expires = result.accessToken?.expires;
    if (expires) {
      const parsed = new Date(expires).getTime();
      if (Number.isFinite(parsed) && parsed > Date.now()) expiresAt = parsed;
    }

    const session: GoogleSession = {
      accessToken: token,
      expiresAt,
      email: result.profile?.email ?? '',
      name: result.profile?.name ?? '',
      picture: result.profile?.imageUrl ?? '',
    };
    storeGoogleSession(session);
    return session;
  } catch (error) {
    throw new Error(friendlyGoogleError(error));
  }
}

/**
 * Devuelve una sesión de Google válida.
 * Si no hay sesión vigente y allowPrompt es true, pide iniciar sesión de nuevo.
 */
export async function getValidGoogleSession(
  clientId: string,
  allowPrompt: boolean,
): Promise<GoogleSession | null> {
  const existing = loadGoogleSession();
  if (existing && existing.expiresAt > Date.now() + 20_000) return existing;
  if (!allowPrompt) return null;
  return signInGoogle(clientId);
}
