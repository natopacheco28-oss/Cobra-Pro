import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  Image as ImageIcon,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserCog,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { APP_VERSION, BACKUP_FREQUENCIES, MASTER_KEY_HASH } from '../lib/constants';
import { sha256Hex } from '../lib/crypto';
import { compressDataUrl } from '../lib/image';
import { formatDateTime } from '../lib/format';
import { nextBackupDate } from '../lib/backup';
import {
  exportPortfolioFile,
  mergePortfolio,
  parsePortfolioFile,
  type PortfolioData,
} from '../lib/portfolio';
import { PrinterSettings } from '../components/PrinterSettings';
import { Modal, Badge, Button, Card, Field, Input, SectionTitle, Select, Textarea, cn } from '../components/ui';

type BusyKind = 'connect' | 'backup' | 'restore' | 'portfolio-backup' | 'portfolio-restore' | null;
type MasterAction = 'credentials' | 'wipe';

export function SettingsScreen() {
  const {
    data,
    logout,
    changeCredentials,
    updateSettings,
    replaceData,
    wipeAllData,
    connectGoogle,
    disconnectGoogle,
    backupNow,
    restoreFromDrive,
    toast,
  } = useApp();

  const settings = data.settings;

  const [businessName, setBusinessName] = useState(settings.businessName);
  const [businessLogo, setBusinessLogo] = useState(settings.businessLogo);
  const [businessAddress, setBusinessAddress] = useState(settings.businessAddress);
  const [businessPhone, setBusinessPhone] = useState(settings.businessPhone);
  const [businessWhatsapp, setBusinessWhatsapp] = useState(settings.businessWhatsapp);
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<BusyKind>(null);

  const [masterAction, setMasterAction] = useState<MasterAction | null>(null);
  const [masterKey, setMasterKey] = useState('');
  const [masterError, setMasterError] = useState('');
  const [showMaster, setShowMaster] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [credOpen, setCredOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [credError, setCredError] = useState('');
  const [savingCred, setSavingCred] = useState(false);

  const [confirmRestore, setConfirmRestore] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  type SettingsTab = 'cuenta' | 'respaldo' | 'cartera' | 'negocio' | 'impresora' | 'riesgo' | 'acerca';
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('cuenta');
  const settingsTabs: { value: SettingsTab; label: string }[] = [
    { value: 'cuenta', label: 'Cuenta' },
    { value: 'respaldo', label: 'Respaldo' },
    { value: 'cartera', label: 'Cartera' },
    { value: 'negocio', label: 'Negocio' },
    { value: 'impresora', label: 'Impresora' },
    { value: 'riesgo', label: 'Riesgo' },
    { value: 'acerca', label: 'Acerca de' },
  ];

  const portfolioInput = useRef<HTMLInputElement>(null);
  const [pendingPortfolio, setPendingPortfolio] = useState<{
    name: string;
    payload: PortfolioData;
  } | null>(null);

  const connected = !!settings.driveAccountEmail;
  const nextBackup = nextBackupDate(settings);
  const [pictureBroken, setPictureBroken] = useState(false);
  const drivePicture = !pictureBroken ? settings.driveAccountPicture : null;
  useEffect(() => {
    setPictureBroken(false);
  }, [settings.driveAccountPicture]);

  function savePreferences(silent = false) {
    updateSettings({
      businessName: businessName.trim(),
      businessLogo,
      businessAddress: businessAddress.trim(),
      businessPhone: businessPhone.trim(),
      businessWhatsapp: businessWhatsapp.trim(),
    });
    if (!silent) toast('Preferencias guardadas', 'success');
  }

  async function handleLogoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Selecciona una imagen (PNG o JPG)', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast('La imagen es demasiado grande. Usa una menor a 8 MB.', 'error');
      return;
    }
    setLogoBusy(true);
    try {
      const raw = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
        reader.readAsDataURL(file);
      });
      const compressed = await compressDataUrl(raw, 512, 0.85);
      setBusinessLogo(compressed);
      toast('Logo listo. Pulsa “Guardar preferencias”.', 'info');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo cargar el logo', 'error');
    } finally {
      setLogoBusy(false);
      if (logoInput.current) logoInput.current.value = '';
    }
  }

  async function handleConnect() {
    setBusy('connect');
    try {
      savePreferences(true);
      await Promise.race([
        connectGoogle(),
        new Promise((_, reject) =>
          window.setTimeout(() => reject(new Error('Tiempo de espera agotado. Intenta de nuevo.')), 45000),
        ),
      ]);
      toast('Cuenta de Google conectada y respaldo subido', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo conectar con Google', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleBackupNow() {
    setBusy('backup');
    try {
      await backupNow();
      toast('Respaldo subido a Google Drive', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo respaldar', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleRestore() {
    setConfirmRestore(false);
    setBusy('restore');
    try {
      await restoreFromDrive();
      toast('Respaldo restaurado. Inicia sesión con tus datos.', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo restaurar', 'error');
    } finally {
      setBusy(null);
    }
  }

  function openMaster(action: MasterAction) {
    setMasterKey('');
    setMasterError('');
    setShowMaster(false);
    setMasterAction(action);
  }

  async function verifyMasterKey() {
    if (!masterKey) {
      setMasterError('Escribe la clave maestra');
      return;
    }
    setVerifying(true);
    try {
      const hash = await sha256Hex(masterKey);
      if (hash !== MASTER_KEY_HASH) {
        setMasterError('Clave maestra incorrecta');
        setMasterKey('');
        return;
      }
      if (masterAction === 'wipe') {
        setMasterAction(null);
        await wipeAllData();
        toast('Todos los datos de la aplicación fueron eliminados', 'success');
        return;
      }
      setMasterAction(null);
      setMasterKey('');
      setMasterError('');
      setNewUsername(data.auth.username);
      setNewPassword('');
      setConfirmPassword('');
      setCredError('');
      setShowPassword(false);
      setCredOpen(true);
    } catch (error) {
      setMasterError(error instanceof Error ? error.message : 'No se pudo completar la operación');
    } finally {
      setVerifying(false);
    }
  }

  async function handlePortfolioBackup() {
    if (data.clients.length === 0 && data.loans.length === 0 && data.routes.length === 0) {
      toast('No hay cartera para respaldar', 'info');
      return;
    }
    setBusy('portfolio-backup');
    try {
      const mode = await exportPortfolioFile(data);
      toast(
        mode === 'shared'
          ? 'Cartera lista para compartir con el otro cobrador'
          : 'Respaldo de cartera descargado',
        'success',
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo respaldar la cartera';
      toast(message.toLowerCase().includes('cancel') ? 'Envío cancelado' : message, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handlePortfolioFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy('portfolio-restore');
    try {
      const text = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
        reader.readAsText(file);
      });
      const payload = parsePortfolioFile(text);
      setPendingPortfolio({ name: file.name, payload });
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo leer la cartera', 'error');
    } finally {
      setBusy(null);
      if (portfolioInput.current) portfolioInput.current.value = '';
    }
  }

  async function handleRestorePortfolio() {
    if (!pendingPortfolio) return;
    setBusy('portfolio-restore');
    try {
      const result = mergePortfolio(data, pendingPortfolio.payload);
      const totalAdded =
        result.added.clients + result.added.loans + result.added.payments + result.added.routes;
      if (totalAdded === 0) {
        toast('La cartera del archivo ya está en este dispositivo', 'info');
        setPendingPortfolio(null);
        return;
      }
      await replaceData(result.data);
      toast(
        `Cartera restaurada: ${result.added.clients} clientes, ${result.added.loans} créditos, ${result.added.payments} pagos y ${result.added.routes} rutas agregados`,
        'success',
      );
      setPendingPortfolio(null);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo restaurar la cartera', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveCredentials() {
    setCredError('');
    if (!newUsername.trim()) {
      setCredError('Escribe un nombre de usuario');
      return;
    }
    if (newPassword.length < 4) {
      setCredError('La contraseña debe tener al menos 4 caracteres');
      return;
    }
    if (newPassword !== confirmPassword) {
      setCredError('Las contraseñas no coinciden');
      return;
    }
    setSavingCred(true);
    try {
      await changeCredentials(newUsername, newPassword);
      toast('Usuario y contraseña actualizados', 'success');
      setCredOpen(false);
    } catch (error) {
      setCredError(error instanceof Error ? error.message : 'No se pudo guardar');
    } finally {
      setSavingCred(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Ajustes</h1>
        <p className="text-sm text-muted">Cuenta, respaldo, cartera y configuración</p>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {settingsTabs.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setSettingsTab(t.value)}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
              settingsTab === t.value
                ? 'bg-electric text-white'
                : 'border border-outline bg-white text-muted',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {settingsTab === 'cuenta' && (
      <section>
        <SectionTitle title="Cuenta de cobrador" />
        <Card className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primarycontainer text-electric">
              <UserCog className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink">{data.auth.username}</p>
              <p className="text-xs text-muted">Sesión activa en este dispositivo</p>
            </div>
            <Badge tone="success">Activo</Badge>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              onClick={() => openMaster('credentials')}
              icon={<KeyRound className="h-4 w-4" />}
            >
              Usuario y contraseña
            </Button>
            <Button
              variant="outline"
              className="text-danger"
              onClick={() => setConfirmLogout(true)}
              icon={<LogOut className="h-4 w-4" />}
            >
              Cerrar sesión
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-muted">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Configura el usuario y contraseña de acceso para el cobrador. Esta opción está protegida con
            clave maestra.
          </p>
        </Card>
      </section>
      )}

      {settingsTab === 'respaldo' && (
      <section>
        <SectionTitle title="Respaldo en Google Drive" />
        <Card className="space-y-4">
                      {connected ? (
            <div className="flex items-center gap-3 rounded-2xl bg-secondarycontainer p-3">
              {drivePicture ? (
                <img
                  src={drivePicture}
                  alt="Cuenta de Google"
                  className="h-10 w-10 rounded-full object-cover"
                  onError={() => setPictureBroken(true)}
                />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 text-sm font-bold text-[#0E5B52]">
                  {(settings.driveAccountName || settings.driveAccountEmail || 'G')
                    .trim()
                    .charAt(0)
                    .toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[#0E5B52]">
                  {settings.driveAccountName || 'Cuenta de Google'}
                </p>
                <p className="truncate text-xs text-[#0E5B52]">{settings.driveAccountEmail}</p>
              </div>
              <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-2xl bg-surfacevar p-3 text-sm text-muted">
              <HardDrive className="mt-0.5 h-5 w-5 shrink-0 text-electric" />
              <span>
                Inicia sesión con tu cuenta de Google para respaldar clientes, créditos, pagos, rutas,
                fotos, usuario y contraseña en tu Drive.
              </span>
            </div>
          )}

          {connected ? (
            <div className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  onClick={handleBackupNow}
                  loading={busy === 'backup'}
                  disabled={busy !== null}
                  icon={<CloudUpload className="h-4 w-4" />}
                >
                  Respaldar ahora
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setConfirmRestore(true)}
                  loading={busy === 'restore'}
                  disabled={busy !== null}
                  icon={<CloudDownload className="h-4 w-4" />}
                >
                  Restaurar desde Drive
                </Button>
              </div>
              <Button
                variant="ghost"
                size="sm"
                full
                className="text-danger"
                onClick={() => {
                  disconnectGoogle();
                  toast('Cuenta de Google desconectada', 'info');
                }}
                disabled={busy !== null}
              >
                Desconectar cuenta de Google
              </Button>
            </div>
          ) : (
            <Button
              full
              onClick={handleConnect}
              loading={busy === 'connect'}
              disabled={busy !== null}
              icon={<Cloud className="h-4 w-4" />}
            >
              Conectar cuenta de Google Drive
            </Button>
          )}

          <div className="border-t border-outline/60 pt-4">
            <p className="mb-2 text-sm font-semibold text-ink">Sincronización automática</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Frecuencia">
                <Select
                  value={settings.backupFrequency}
                  onChange={(e) =>
                    updateSettings({
                      backupFrequency: e.target.value as typeof settings.backupFrequency,
                    })
                  }
                >
                  {BACKUP_FREQUENCIES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              </Field>
              {settings.backupFrequency !== 'NEVER' && (
                <Field label="Hora del respaldo">
                  <Input
                    type="time"
                    value={settings.backupTime}
                    onChange={(e) => updateSettings({ backupTime: e.target.value || '21:00' })}
                  />
                </Field>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={handleBackupNow}
                loading={busy === 'backup'}
                disabled={busy !== null || !connected}
                icon={<CloudUpload className="h-4 w-4" />}
              >
                Respaldar ahora
              </Button>
              {settings.lastBackupAt && (
                <span className="text-xs text-muted">
                  Último respaldo: {formatDateTime(settings.lastBackupAt)}
                </span>
              )}
            </div>
            {settings.backupFrequency !== 'NEVER' && (
              <p className="mt-2 text-xs text-muted">
                {connected
                  ? nextBackup
                    ? `Próximo respaldo automático: ${formatDateTime(nextBackup.getTime())}. Se ejecuta al abrir la app o mientras está abierta.`
                    : ''
                  : 'Conecta tu cuenta de Google para activar el respaldo automático.'}
              </p>
            )}
            {settings.backupFrequency !== 'NEVER' && (
              <p className="mt-1 text-xs text-muted">
                Si el permiso de Google vence, la app te lo avisará aquí y podrás reconectar con
                “Respaldar ahora”.
              </p>
            )}
          </div>

          {(settings.lastBackupAt || settings.lastBackupStatus) && (
            <div
              className={cn(
                'rounded-2xl px-3.5 py-3 text-xs',
                settings.lastBackupStatus === 'ERROR'
                  ? 'bg-[#fbe3e5] text-[#b03a42]'
                  : 'bg-[#e2f5ee] text-[#147a55]',
              )}
            >
              <p className="flex items-center gap-1.5 font-semibold">
                {settings.lastBackupStatus === 'ERROR' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {settings.lastBackupAt
                  ? `Último respaldo: ${formatDateTime(settings.lastBackupAt)}`
                  : 'Respaldo con error'}
              </p>
              {settings.lastBackupMessage && <p className="mt-1">{settings.lastBackupMessage}</p>}
            </div>
          )}
        </Card>
      </section>
      )}

      {settingsTab === 'cartera' && (
      <section>
        <SectionTitle title="Cartera (venta o traspaso)" />
        <Card className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-2xl bg-surfacevar p-3 text-sm text-muted">
            <Briefcase className="mt-0.5 h-5 w-5 shrink-0 text-electric" />
            <span>
              Vende o traspasa toda la cartera a otro cobrador que use la misma app. El archivo incluye
              clientes, créditos, pagos, rutas y fotos. No incluye tu usuario, contraseña, configuración
              ni cuenta de Google.
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              onClick={() => void handlePortfolioBackup()}
              loading={busy === 'portfolio-backup'}
              disabled={busy !== null}
              icon={<Download className="h-4 w-4" />}
            >
              Respaldar cartera
            </Button>
            <Button
              variant="outline"
              onClick={() => portfolioInput.current?.click()}
              loading={busy === 'portfolio-restore'}
              disabled={busy !== null}
              icon={<Upload className="h-4 w-4" />}
            >
              Restaurar cartera
            </Button>
          </div>
          <input
            ref={portfolioInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handlePortfolioFile(e)}
          />
          <p className="text-xs text-muted">
            En Android se abre el menú para guardar o enviar el archivo por WhatsApp, Drive, correo o
            cualquier app. El otro cobrador lo restaura desde esta misma sección sin cambiar su
            usuario, contraseña ni configuración.
          </p>
        </Card>
      </section>
      )}

      {settingsTab === 'negocio' && (
      <section>
        <SectionTitle title="Preferencias del negocio" />
        <Card className="space-y-4">
          <div className="flex items-center gap-3">
            {businessLogo ? (
              <img
                src={businessLogo}
                alt="Logo del negocio"
                className="h-16 w-16 shrink-0 rounded-2xl border border-outline/70 bg-white object-contain p-1"
              />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primarycontainer text-electric">
                <ImageIcon className="h-7 w-7" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Logo de la financiera</p>
              <p className="text-xs text-muted">Se muestra en la app, los recibos y mensajes.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  ref={logoInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleLogoFile(e)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  loading={logoBusy}
                  onClick={() => logoInput.current?.click()}
                  icon={<ImageIcon className="h-3.5 w-3.5" />}
                >
                  {businessLogo ? 'Cambiar logo' : 'Elegir logo'}
                </Button>
                {businessLogo && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger"
                    onClick={() => setBusinessLogo('')}
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                  >
                    Quitar
                  </Button>
                )}
              </div>
            </div>
          </div>

          <Field label="Nombre del negocio" hint="Se usa en la app, mensajes de WhatsApp y recibos.">
            <Input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Ej. Financiera López"
            />
          </Field>

          <Field label="Dirección" hint="Aparece en los recibos impresos.">
            <Textarea
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              placeholder="Calle, número, colonia, ciudad"
              rows={2}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Teléfono">
              <Input
                value={businessPhone}
                onChange={(e) => setBusinessPhone(e.target.value)}
                placeholder="Ej. 986 110 7921"
                inputMode="tel"
              />
            </Field>
            <Field label="WhatsApp">
              <Input
                value={businessWhatsapp}
                onChange={(e) => setBusinessWhatsapp(e.target.value)}
                placeholder="Ej. 986 110 7921"
                inputMode="tel"
              />
            </Field>
          </div>

          <Button variant="outline" onClick={() => savePreferences()} icon={<Save className="h-4 w-4" />}>
            Guardar preferencias
          </Button>
        </Card>
      </section>
      )}

      {settingsTab === 'impresora' && (
      <section>
        <SectionTitle title="Impresora térmica Bluetooth" />
        <Card>
          <PrinterSettings />
        </Card>
      </section>
      )}

      {settingsTab === 'riesgo' && (
      <section>
        <SectionTitle title="Zona de riesgo" />
        <Card className="space-y-3 border-danger/30">
          <div className="flex items-start gap-2.5 text-sm text-muted">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <span>
              Borra clientes, créditos, pagos, rutas, fotos, preferencias, impresora, cuenta de Google
              y deja la app como nueva. Esta acción no se puede deshacer y requiere la clave maestra
              del desarrollador.
            </span>
          </div>
          <Button
            variant="danger"
            onClick={() => openMaster('wipe')}
            icon={<Trash2 className="h-4 w-4" />}
          >
            Eliminar todos los datos
          </Button>
        </Card>
      </section>
      )}

      {settingsTab === 'acerca' && (
      <section>
        <SectionTitle title="Acerca de Cobra Pro" />
        <Card className="space-y-2.5 text-sm text-muted">
          <div className="flex items-center gap-3">
            {settings.businessLogo ? (
              <img
                src={settings.businessLogo}
                alt="Logo"
                className="h-11 w-11 rounded-2xl border border-outline/70 bg-white object-contain p-1"
              />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-electric to-turquoise text-lg font-black text-white">
                C
              </span>
            )}
            <div>
              <p className="font-bold text-ink">Cobra Pro</p>
              <p className="text-xs">Versión {APP_VERSION}</p>
            </div>
          </div>
          <p className="flex items-start gap-2 text-xs">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
            Tus datos se guardan en este dispositivo. Usa el respaldo en Google Drive para transferirlos
            o recuperarlos en otro teléfono.
          </p>
          <p className="flex items-start gap-2 text-xs">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            Clientes, créditos, pagos, rutas, fotos y credenciales de acceso se incluyen en el respaldo.
          </p>
          <div className="rounded-xl bg-lightbg px-3 py-2.5 text-center text-xs">
            <p className="font-semibold text-ink">Aplicación desarrollada por Nathanael Pacheco</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-electric" />
              Contáctanos al 986 110 7921
            </p>
          </div>
        </Card>
      </section>
      )}

      {/* Modal clave maestra */}
      <Modal
        open={masterAction !== null}
        title={masterAction === 'wipe' ? 'Eliminar todos los datos' : 'Clave maestra'}
        subtitle={
          masterAction === 'wipe'
            ? 'Confirma con la clave maestra del desarrollador'
            : 'Autoriza el cambio de usuario y contraseña'
        }
        onClose={() => setMasterAction(null)}
        size="sm"
        footer={
          <div className="flex gap-2">
            <Button
              variant="outline"
              full
              onClick={() => setMasterAction(null)}
              disabled={verifying}
            >
              Cancelar
            </Button>
            <Button
              variant={masterAction === 'wipe' ? 'danger' : 'primary'}
              full
              onClick={() => void verifyMasterKey()}
              loading={verifying}
              icon={masterAction === 'wipe' ? <Trash2 className="h-4 w-4" /> : undefined}
            >
              {masterAction === 'wipe' ? 'Eliminar todo' : 'Continuar'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          {masterAction === 'wipe' && (
            <p className="flex items-start gap-2 rounded-xl bg-[#fbe3e5] px-3 py-2.5 text-xs font-medium text-[#b03a42]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Se borrarán todos los clientes, créditos, pagos, rutas, fotos y configuración. La app
              quedará como nueva y se cerrará tu sesión. No se puede deshacer.
            </p>
          )}
          <Field error={masterError}>
            <div className="relative">
              <Input
                type={showMaster ? 'text' : 'password'}
                value={masterKey}
                onChange={(e) => {
                  setMasterKey(e.target.value);
                  setMasterError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void verifyMasterKey();
                }}
                placeholder="Clave maestra"
                autoFocus
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowMaster((v) => !v)}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted"
                aria-label={showMaster ? 'Ocultar clave' : 'Mostrar clave'}
              >
                {showMaster ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          <p className="text-xs text-muted">
            Solo el desarrollador conoce esta clave. No se muestra ni se guarda en el dispositivo.
          </p>
        </div>
      </Modal>

      {/* Modal credenciales del cobrador */}
      <Modal
        open={credOpen}
        title="Usuario y contraseña del cobrador"
        subtitle="Datos para iniciar sesión en la app"
        onClose={() => setCredOpen(false)}
        footer={
          <div className="flex gap-2">
            <Button variant="outline" full onClick={() => setCredOpen(false)} disabled={savingCred}>
              Cancelar
            </Button>
            <Button full onClick={handleSaveCredentials} loading={savingCred} icon={<Save className="h-4 w-4" />}>
              Guardar acceso
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="Usuario" required>
            <Input
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </Field>
          <Field label="Contraseña nueva" required hint="Mínimo 4 caracteres.">
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="pr-11"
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
          </Field>
          <Field label="Confirmar contraseña" required>
            <Input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSaveCredentials();
              }}
            />
          </Field>
          {credError && (
            <p className="rounded-xl bg-[#fbe3e5] px-3 py-2 text-xs font-medium text-[#b03a42]">
              {credError}
            </p>
          )}
          <p className="text-xs text-muted">
            Estos datos también se respaldan en Google Drive y se pueden recuperar desde el inicio de
            sesión.
          </p>
        </div>
      </Modal>

      {/* Confirmar restauración */}
      {confirmRestore && (
        <Modal
          open
          title="¿Restaurar desde Google Drive?"
          onClose={() => setConfirmRestore(false)}
          size="sm"
          footer={
            <div className="flex gap-2">
              <Button variant="outline" full onClick={() => setConfirmRestore(false)}>
                Cancelar
              </Button>
              <Button full onClick={handleRestore} icon={<CloudDownload className="h-4 w-4" />}>
                Restaurar
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted">
            Se reemplazarán todos los datos de este dispositivo (clientes, créditos, pagos, rutas, fotos
            y usuario/contraseña) por el último respaldo de tu Google Drive. Después tendrás que iniciar
            sesión de nuevo.
          </p>
        </Modal>
      )}

      {/* Confirmar restauración de cartera */}
      {pendingPortfolio && (
        <Modal
          open
          title="¿Restaurar cartera?"
          subtitle={`Archivo: ${pendingPortfolio.name}`}
          onClose={() => {
            if (busy !== 'portfolio-restore') setPendingPortfolio(null);
          }}
          size="sm"
          footer={
            <div className="flex gap-2">
              <Button
                variant="outline"
                full
                onClick={() => setPendingPortfolio(null)}
                disabled={busy === 'portfolio-restore'}
              >
                Cancelar
              </Button>
              <Button
                full
                onClick={() => void handleRestorePortfolio()}
                loading={busy === 'portfolio-restore'}
                icon={<Upload className="h-4 w-4" />}
              >
                Restaurar cartera
              </Button>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-lightbg px-3 py-2">
                <p className="text-lg font-bold text-ink">{pendingPortfolio.payload.clients.length}</p>
                <p className="text-xs text-muted">Clientes</p>
              </div>
              <div className="rounded-xl bg-lightbg px-3 py-2">
                <p className="text-lg font-bold text-ink">{pendingPortfolio.payload.loans.length}</p>
                <p className="text-xs text-muted">Créditos</p>
              </div>
              <div className="rounded-xl bg-lightbg px-3 py-2">
                <p className="text-lg font-bold text-ink">
                  {pendingPortfolio.payload.payments.length}
                </p>
                <p className="text-xs text-muted">Pagos</p>
              </div>
              <div className="rounded-xl bg-lightbg px-3 py-2">
                <p className="text-lg font-bold text-ink">{pendingPortfolio.payload.routes.length}</p>
                <p className="text-xs text-muted">Rutas</p>
              </div>
            </div>
            <p className="text-sm text-muted">
              Se agregarán estos datos a la cartera actual sin duplicar registros. Tu usuario,
              contraseña, configuración y cuenta de Google no cambian.
            </p>
          </div>
        </Modal>
      )}

      {/* Confirmar cierre de sesión */}
      {confirmLogout && (
        <Modal
          open
          title="¿Cerrar sesión?"
          onClose={() => setConfirmLogout(false)}
          size="sm"
          footer={
            <div className="flex gap-2">
              <Button variant="outline" full onClick={() => setConfirmLogout(false)}>
                Cancelar
              </Button>
              <Button
                variant="danger"
                full
                onClick={() => {
                  setConfirmLogout(false);
                  logout();
                }}
              >
                Cerrar sesión
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted">
            Tendrás que escribir tu usuario y contraseña para volver a entrar.
          </p>
        </Modal>
      )}
    </div>
  );
}
