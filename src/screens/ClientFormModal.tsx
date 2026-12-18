import { useState } from 'react';
import { CreditCard, Home, Save, User, UserSquare2 } from 'lucide-react';
import type { Client } from '../types';
import { useApp } from '../store/AppContext';
import { LocationPicker } from '../components/LocationPicker';
import { reverseGeocode } from '../lib/maps';
import { PhotoPicker } from '../components/PhotoPicker';
import { Button, Field, Input, Modal, SectionTitle, Textarea } from '../components/ui';

export function ClientFormModal({
  client,
  onClose,
  onSaved,
}: {
  client?: Client | null;
  onClose: () => void;
  onSaved?: (client: Client) => void;
}) {
  const { saveClient, toast } = useApp();
  const [name, setName] = useState(client?.name ?? '');
  const [phone, setPhone] = useState(client?.phone ?? '');
  const [address, setAddress] = useState(client?.address ?? '');
  const [notes, setNotes] = useState(client?.notes ?? '');
  const [lat, setLat] = useState<number | undefined>(client?.lat);
  const [lng, setLng] = useState<number | undefined>(client?.lng);
  const [accuracy, setAccuracy] = useState<number | undefined>(client?.accuracy);
  const [ineFront, setIneFront] = useState<string | undefined>(client?.ineFront);
  const [ineBack, setIneBack] = useState<string | undefined>(client?.ineBack);
  const [photoClient, setPhotoClient] = useState<string | undefined>(client?.photoClient);
  const [photoHouse, setPhotoHouse] = useState<string | undefined>(client?.photoHouse);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);

  const nameError = tried && !name.trim() ? 'El nombre es obligatorio' : undefined;
  const phoneError = tried && !phone.trim() ? 'El teléfono es obligatorio' : undefined;

  async function handleSave() {
    setTried(true);
    if (!name.trim() || !phone.trim()) {
      toast('Completa nombre y teléfono del cliente', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveClient({
        id: client?.id,
        name,
        phone,
        address,
        notes,
        lat,
        lng,
        accuracy,
        ineFront,
        ineBack,
        photoClient,
        photoHouse,
      });
      toast(client ? 'Cliente actualizado' : 'Cliente registrado', 'success');
      onSaved?.(saved);
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo guardar el cliente', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title={client ? 'Editar cliente' : 'Nuevo cliente'}
      subtitle="Expediente, documentos, fotos y ubicación"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex gap-2">
          <Button variant="outline" full onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button full onClick={handleSave} loading={saving} icon={<Save className="h-4 w-4" />}>
            Guardar cliente
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <section>
          <SectionTitle title="Datos del cliente" />
          <div className="space-y-3">
            <Field label="Nombre completo" required error={nameError}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. María López Hernández"
                autoCapitalize="words"
              />
            </Field>
            <Field label="Teléfono celular (WhatsApp)" required error={phoneError} hint="10 dígitos. Se usa para abrir WhatsApp o WhatsApp Business.">
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. 7441234567"
                inputMode="tel"
              />
            </Field>
            <Field label="Dirección y referencias">
              <Textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle, número, colonia, referencias (ej. casa azul frente a la tienda)"
                rows={2}
              />
            </Field>
            <Field label="Notas">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ocupación, horario de visita, aval, observaciones…"
                rows={2}
              />
            </Field>
          </div>
        </section>

        <section>
          <SectionTitle title="Ubicación exacta" />
          <p className="mb-2 text-xs text-muted">
            Ve a la casa del cliente y pulsa “Usar mi ubicación actual (GPS)”. También puedes tocar el
            mapa o arrastrar el pin para ajustar la posición exacta.
          </p>
          <LocationPicker
            lat={lat}
            lng={lng}
            accuracy={accuracy}
            onChange={(v) => {
              setLat(v.lat);
              setLng(v.lng);
              setAccuracy(v.accuracy);
              if (
                typeof v.lat === 'number' &&
                typeof v.lng === 'number' &&
                !address.trim()
              ) {
                void reverseGeocode(v.lat, v.lng).then((addr) => {
                  if (addr) setAddress(addr);
                });
              }
            }}
          />
        </section>

        <section>
          <SectionTitle title="INE del cliente (ambos lados)" />
          <div className="grid grid-cols-2 gap-3">
            <PhotoPicker
              label="INE frente"
              hint="Fotografía el lado frontal"
              icon={CreditCard}
              value={ineFront}
              onChange={setIneFront}
            />
            <PhotoPicker
              label="INE reverso"
              hint="Fotografía el lado trasero"
              icon={CreditCard}
              value={ineBack}
              onChange={setIneBack}
            />
          </div>
        </section>

        <section>
          <SectionTitle title="Fotos del cliente y de la casa" />
          <div className="grid grid-cols-2 gap-3">
            <PhotoPicker
              label="Foto del cliente"
              hint="Rostro del solicitante"
              icon={User}
              value={photoClient}
              onChange={setPhotoClient}
            />
            <PhotoPicker
              label="Foto de la casa"
              hint="Fachada o domicilio"
              icon={Home}
              value={photoHouse}
              onChange={setPhotoHouse}
            />
          </div>
          {!ineFront || !ineBack || !photoClient ? (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-[#fdf0dd] px-3 py-2 text-xs text-[#a86a12]">
              <UserSquare2 className="mt-0.5 h-4 w-4 shrink-0" />
              Se recomienda capturar INE de ambos lados y la foto del cliente para tener el expediente
              completo antes de entregar el crédito.
            </p>
          ) : null}
        </section>
      </div>
    </Modal>
  );
}
