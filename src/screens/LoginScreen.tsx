import { useState, type FormEvent } from 'react';
import { CloudDownload, Eye, EyeOff, Lock, LogIn, User } from 'lucide-react';
import { useApp, loadRemembered } from '../store/AppContext';
import { APP_VERSION } from '../lib/constants';
import { downloadBackupFromDrive } from '../lib/backup';
import { getValidGoogleSession, resolveGoogleClientId } from '../lib/google';
import { Button, Input } from '../components/ui';

export function LoginScreen() {
  const { data, login, toast, updateSettings, replaceData } = useApp();
  const remembered = loadRemembered();

  const [username, setUsername] = useState(remembered?.username ?? '');
  const [password, setPassword] = useState(remembered?.password ?? '');
  const [remember, setRemember] = useState(!!remembered);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [restoring, setRestoring] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoggingIn(true);
    try {
      const err = await login(username, password, remember);
      if (err) setError(err);
    } catch {
      setError('No se pudo iniciar sesión');
    } finally {
      setLoggingIn(false);
    }
  }

  async function doRestore(clientId: string) {
    setRestoring(true);
    try {
      const session = await getValidGoogleSession(clientId, true);
      if (!session) throw new Error('No se pudo iniciar sesión con Google');
      const { data: restored } = await downloadBackupFromDrive(session.accessToken);
      restored.settings = {
        ...restored.settings,
        googleClientId: restored.settings.googleClientId || clientId,
        driveAccountEmail: session.email || restored.settings.driveAccountEmail,
        driveAccountName: session.name || restored.settings.driveAccountName,
        driveAccountPicture: session.picture || restored.settings.driveAccountPicture,
      };
      await replaceData(restored);
      updateSettings({ googleClientId: restored.settings.googleClientId || clientId });
      setUsername(restored.auth.username);
      setPassword('');
      setRemember(false);
      setError('');
      toast('Usuario y contraseña restaurados. Escribe tu contraseña para entrar.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo restaurar el respaldo', 'error');
    } finally {
      setRestoring(false);
    }
  }

  function handleRestoreClick() {
    const cid = resolveGoogleClientId(data.settings.googleClientId);
    if (!cid) {
      toast('Google Drive no está configurado en esta versión de la app', 'error');
      return;
    }
    void doRestore(cid);
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-lightbg px-5 py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-electric/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-turquoise/20 blur-3xl" />

      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          {data.settings.businessLogo ? (
            <img
              src={data.settings.businessLogo}
              alt="Logo"
              className="h-16 w-16 rounded-3xl border border-outline/70 bg-white object-contain p-1.5 shadow-card"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-electric to-turquoise text-3xl font-black text-white shadow-fab">
              C
            </div>
          )}
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">
            {data.settings.businessName.trim() || 'Cobra Pro'}
          </h1>
          <p className="mt-1 text-sm text-muted">Clientes, créditos y cobranza en campo</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-outline/60 bg-white p-6 shadow-xl"
        >
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink">Usuario</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
                placeholder="Escribe tu usuario"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="username"
                className="pl-10"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink">Contraseña</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="Escribe tu contraseña"
                autoComplete="current-password"
                className="pl-10 pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-outline accent-electric"
            />
            Recordar usuario y contraseña
          </label>

          {error && (
            <p className="rounded-xl bg-[#fbe3e5] px-3 py-2 text-sm font-medium text-[#b03a42]">
              {error}
            </p>
          )}

          <Button
            type="submit"
            full
            size="lg"
            loading={loggingIn}
            icon={<LogIn className="h-5 w-5" />}
          >
            Iniciar sesión
          </Button>

          <div className="flex items-center gap-3 py-1">
            <span className="h-px flex-1 bg-outline/70" />
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted">o</span>
            <span className="h-px flex-1 bg-outline/70" />
          </div>

          <Button
            type="button"
            variant="outline"
            full
            onClick={handleRestoreClick}
            loading={restoring}
            icon={<CloudDownload className="h-4 w-4" />}
          >
            Restaurar usuario y contraseña desde Google Drive
          </Button>
          <p className="text-center text-xs text-muted">
            Descarga tu último respaldo y recupera el acceso a la app.
          </p>
        </form>

        <p className="mt-4 text-center text-[11px] text-muted">Cobra Pro v{APP_VERSION}</p>
      </div>

    </div>
  );
}
