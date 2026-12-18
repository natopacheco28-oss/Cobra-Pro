import { useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Camera as CameraIcon, ImagePlus, Trash2, type LucideIcon } from 'lucide-react';
import { compressDataUrl } from '../lib/image';
import { isNative } from '../lib/native';
import { useApp } from '../store/AppContext';
import { Button, FullScreenImage, Modal, Spinner, cn } from './ui';

export interface PhotoPickerProps {
  label: string;
  value?: string;
  onChange: (value: string | undefined) => void;
  icon?: LucideIcon;
  hint?: string;
}

/** Tarjeta para tomar o elegir una foto (cámara o galería) y verla en grande. */
export function PhotoPicker({ label, value, onChange, icon: Icon = ImagePlus, hint }: PhotoPickerProps) {
  const { toast } = useApp();
  const [chooserOpen, setChooserOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function pick(source: 'camera' | 'gallery') {
    setBusy(true);
    try {
      const photo = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
        correctOrientation: true,
        width: 1600,
        height: 1600,
        webUseInput: !isNative(),
        promptLabelHeader: label,
        promptLabelPhoto: 'Elegir de galería',
        promptLabelPicture: 'Tomar foto',
      });
      if (!photo.dataUrl) throw new Error('La foto no tiene datos');
      const optimized = await compressDataUrl(photo.dataUrl, 1600, 0.76);
      onChange(optimized);
      setChooserOpen(false);
      toast(`${label} guardada`, 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : '';
      if (!message.includes('cancel')) {
        toast('No se pudo obtener la foto. Revisa el permiso de cámara o galería.', 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (value ? setChooserOpen(true) : setChooserOpen(true))}
        className={cn(
          'group relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border text-center transition-colors',
          value
            ? 'border-outline bg-surfacevar'
            : 'border-dashed border-outline bg-lightbg hover:border-electric hover:bg-primarycontainer/40',
        )}
      >
        {value ? (
          <>
            <img src={value} alt={label} className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-left text-[11px] font-semibold text-white">
              {label}
            </span>
          </>
        ) : (
          <>
            <span className="mb-1.5 flex h-10 w-10 items-center justify-center rounded-xl bg-primarycontainer text-electric">
              <Icon className="h-5 w-5" />
            </span>
            <span className="px-2 text-xs font-semibold text-ink">{label}</span>
            {hint && <span className="mt-0.5 px-2 text-[10px] leading-tight text-muted">{hint}</span>}
          </>
        )}
      </button>

      <Modal
        open={chooserOpen}
        title={label}
        subtitle={hint}
        onClose={() => setChooserOpen(false)}
        size="sm"
        footer={
          <Button variant="outline" full onClick={() => setChooserOpen(false)}>
            Cerrar
          </Button>
        }
      >
        {value ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setChooserOpen(false);
                setPreviewOpen(true);
              }}
              className="block w-full overflow-hidden rounded-2xl border border-outline"
            >
              <img src={value} alt={label} className="max-h-72 w-full object-contain bg-lightbg" />
            </button>
            <p className="text-center text-xs text-muted">Toca la foto para verla en pantalla completa</p>
            <div className="grid grid-cols-2 gap-2">
                              <Button variant="secondary" onClick={() => pick('camera')} loading={busy} icon={<CameraIcon className="h-4 w-4" />}>
                Cámara
              </Button>
              <Button variant="secondary" onClick={() => pick('gallery')} loading={busy} icon={<ImagePlus className="h-4 w-4" />}>
                Galería
              </Button>
            </div>
            <Button
              variant="danger"
              full
              onClick={() => {
                onChange(undefined);
                setChooserOpen(false);
                toast(`${label} eliminada`, 'info');
              }}
              icon={<Trash2 className="h-4 w-4" />}
            >
              Eliminar foto
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {busy ? (
              <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted">
                <Spinner className="h-6 w-6 text-electric" />
                Procesando foto…
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => pick('camera')}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-outline bg-lightbg p-4 text-sm font-semibold text-ink hover:border-electric"
                >
                  <CameraIcon className="h-6 w-6 text-electric" />
                  Tomar foto
                </button>
                <button
                  type="button"
                  onClick={() => pick('gallery')}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-outline bg-lightbg p-4 text-sm font-semibold text-ink hover:border-electric"
                >
                  <ImagePlus className="h-6 w-6 text-electric" />
                  Elegir de galería
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <FullScreenImage src={previewOpen ? value ?? null : null} title={label} onClose={() => setPreviewOpen(false)} />
    </>
  );
}
