import { useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Unplug,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { isNative, type PrinterDevice } from '../lib/native';
import {
  connectPrinter,
  disconnectPrinter,
  pairPrinter,
  printPrinterText,
  scanPrinters,
} from '../lib/printer';
import { Badge, Button, cn } from './ui';

export function PrinterSettings() {
  const { data, updateSettings, toast } = useApp();
  const settings = data.settings;
  const native = isNative();

  const [devices, setDevices] = useState<PrinterDevice[]>([]);
  const [scanning, setScanning] = useState(false);
  const [busyAddress, setBusyAddress] = useState<string | null>(null);
  const [connectedAddress, setConnectedAddress] = useState<string | null>(
    settings.printerAddress,
  );
  const [testing, setTesting] = useState(false);

  const savedAddress = settings.printerAddress;
  const connected = !!connectedAddress && connectedAddress === savedAddress;

  async function handleScan() {
    if (!native) {
      toast('La búsqueda de impresoras solo está disponible en la app Android', 'info');
      return;
    }
    setScanning(true);
    try {
      const found = await scanPrinters();
      setDevices(found);
      if (found.length === 0) {
        toast('No se encontraron impresoras. Revisa que estén encendidas y cerca.', 'info');
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo buscar impresoras', 'error');
    } finally {
      setScanning(false);
    }
  }

  async function handlePair(device: PrinterDevice) {
    setBusyAddress(device.address);
    try {
      await pairPrinter(device.address);
      toast('Sigue las indicaciones de Android para vincular la impresora', 'info');
      window.setTimeout(() => {
        void scanPrinters()
          .then(setDevices)
          .catch(() => undefined);
      }, 3500);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo vincular', 'error');
    } finally {
      setBusyAddress(null);
    }
  }

  async function handleConnect(device: PrinterDevice) {
    setBusyAddress(device.address);
    try {
      await connectPrinter(device.address);
      setConnectedAddress(device.address);
      updateSettings({ printerAddress: device.address, printerName: device.name });
      toast(`Impresora ${device.name} conectada`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo conectar', 'error');
    } finally {
      setBusyAddress(null);
    }
  }

  async function handleDisconnect() {
    await disconnectPrinter();
    setConnectedAddress(null);
    updateSettings({ printerAddress: null, printerName: null });
    toast('Impresora desconectada', 'info');
  }

  async function handleTestPrint() {
    if (!native) {
      toast('La impresión solo está disponible en la app Android', 'info');
      return;
    }
    if (!settings.printerAddress) {
      toast('Primero conecta una impresora', 'error');
      return;
    }
    setTesting(true);
    try {
      await connectPrinter(settings.printerAddress);
      const width = settings.printerWidth === 80 ? 48 : 32;
      const title = settings.businessName.trim() || 'COBRA PRO';
      const lines = [
        title.toUpperCase().slice(0, width),
        'PRUEBA DE IMPRESION',
        '-'.repeat(width),
        `Ancho de papel: ${settings.printerWidth} mm`,
        'Si lee este texto, la impresora',
        'funciona correctamente.',
        '-'.repeat(width),
        '',
        '',
      ];
      await printPrinterText(lines.join('\n'), settings.printerWidth);
      setConnectedAddress(settings.printerAddress);
      toast('Prueba enviada a la impresora', 'success');
    } catch (error) {
      setConnectedAddress(null);
      toast(error instanceof Error ? error.message : 'No se pudo imprimir', 'error');
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl bg-surfacevar p-3 text-sm text-muted">
        <Printer className="mt-0.5 h-5 w-5 shrink-0 text-electric" />
        <span>
          Compatible con impresoras térmicas Bluetooth de 58 mm y 80 mm (comandos ESC/POS). Al
          registrar un abono se imprime el recibo automáticamente si hay una impresora conectada.
        </span>
      </div>

      {!native && (
        <p className="rounded-xl bg-[#fdf0dd] px-3 py-2 text-xs font-medium text-[#a86a12]">
          En el navegador solo puedes ver esta configuración. La búsqueda e impresión funcionan en la
          app Android.
        </p>
      )}

      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink">Ancho del papel</p>
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surfacevar p-1.5">
          {([58, 80] as const).map((width) => (
            <button
              key={width}
              type="button"
              onClick={() => updateSettings({ printerWidth: width })}
              className={cn(
                'rounded-xl px-3 py-2 text-sm font-semibold transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97]',
                settings.printerWidth === width
                  ? 'bg-electric text-white shadow-sm'
                  : 'text-muted hover:text-ink',
              )}
            >
              {width} mm
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onClick={handleScan}
          loading={scanning}
          disabled={!native || scanning || busyAddress !== null}
          icon={scanning ? undefined : <Search className="h-4 w-4" />}
        >
          {scanning ? 'Buscando impresoras…' : 'Buscar impresoras'}
        </Button>
        {savedAddress && (
          <Button
            variant="ghost"
            size="sm"
            className="text-danger"
            onClick={() => void handleDisconnect()}
            icon={<Unplug className="h-4 w-4" />}
          >
            Desconectar
          </Button>
        )}
      </div>

      {savedAddress && (
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-sm',
            connected
              ? 'bg-[#e2f5ee] text-[#147a55]'
              : 'bg-surfacevar text-muted',
          )}
        >
          {connected ? (
            <CheckCircle2 className="h-5 w-5 shrink-0" />
          ) : (
            <Bluetooth className="h-5 w-5 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {settings.printerName || 'Impresora guardada'}
            </p>
            <p className="truncate text-xs">{savedAddress}</p>
          </div>
          <Badge tone={connected ? 'success' : 'neutral'}>
            {connected ? 'Conectada' : 'Guardada'}
          </Badge>
        </div>
      )}

      {devices.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink">Impresoras encontradas</p>
          {devices.map((device) => {
            const isBusy = busyAddress === device.address;
            const isCurrent = savedAddress === device.address;
            return (
              <div
                key={device.address}
                className="flex items-center gap-3 rounded-2xl border border-outline/70 bg-white p-3"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primarycontainer text-electric">
                  {isBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Printer className="h-5 w-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{device.name}</p>
                  <p className="truncate text-xs text-muted">
                    {device.address} {device.bonded ? '· Vinculada' : '· Sin vincular'}
                  </p>
                </div>
                {device.bonded ? (
                  <Button
                    size="sm"
                    variant={isCurrent ? 'secondary' : 'outline'}
                    loading={isBusy}
                    disabled={busyAddress !== null && !isBusy}
                    onClick={() => void handleConnect(device)}
                  >
                    {isCurrent ? 'Reconectar' : 'Conectar'}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={isBusy}
                    disabled={busyAddress !== null && !isBusy}
                    onClick={() => void handlePair(device)}
                    icon={<Bluetooth className="h-3.5 w-3.5" />}
                  >
                    Vincular
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {savedAddress && (
        <Button
          variant="secondary"
          full
          onClick={() => void handleTestPrint()}
          loading={testing}
          disabled={!native || testing}
          icon={<RefreshCw className="h-4 w-4" />}
        >
          Imprimir prueba
        </Button>
      )}
    </div>
  );
}
