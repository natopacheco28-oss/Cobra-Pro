import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  MapPin,
  MessageCircle,
  Plus,
  Route as RouteIcon,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { Client, CollectionRoute } from '../types';
import { useApp } from '../store/AppContext';
import { formatMoney } from '../lib/format';
import { openClientInGoogleMaps } from '../lib/maps';
import { prettyPhone, sendWhatsApp } from '../lib/whatsapp';
import { Badge, Button, EmptyState, Field, Input, Modal, Textarea, cn } from '../components/ui';

export function RoutesScreen() {
  const { data, deleteRoute, toast } = useApp();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CollectionRoute | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const detail = data.routes.find((r) => r.id === detailId) ?? null;

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(route: CollectionRoute) {
    setEditing(route);
    setDetailId(null);
    setFormOpen(true);
  }

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-ink">Rutas de cobranza</h1>
        <p className="text-sm text-muted">Organiza cobradores y el orden de visita a tus clientes</p>
      </div>

      {data.routes.length === 0 ? (
        <EmptyState
          icon={RouteIcon}
          title="No hay rutas creadas"
          subtitle="Agrega una ruta, asigna un cobrador y selecciona los clientes que visitará."
          action={
            <Button onClick={openNew} icon={<Plus className="h-4 w-4" />}>
              Nueva ruta
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {data.routes.map((route) => {
            const visited = route.clientIds.filter((id) => route.visitedIds.includes(id)).length;
            const pct = route.clientIds.length > 0 ? (visited / route.clientIds.length) * 100 : 0;
            return (
              <button
                key={route.id}
                type="button"
                onClick={() => setDetailId(route.id)}
                className="block w-full rounded-2xl border border-outline/60 bg-white p-3.5 text-left shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primarycontainer text-electric">
                      <RouteIcon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-ink">{route.name}</p>
                      <p className="text-xs text-muted">
                        {route.collector || 'Sin cobrador asignado'} · {route.clientIds.length} cliente
                        {route.clientIds.length === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                  <Badge tone={route.active ? 'success' : 'neutral'}>
                    {route.active ? 'Activa' : 'Inactiva'}
                  </Badge>
                </div>
                {route.clientIds.length > 0 && (
                  <>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surfacevar">
                      <div className="h-full rounded-full bg-turquoise" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      {visited} de {route.clientIds.length} visitados
                    </p>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={openNew}
        aria-label="Nueva ruta"
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] right-4 z-20 flex h-14 w-14 items-center justify-center rounded-2xl bg-electric text-white shadow-fab transition-transform active:scale-95"
      >
        <Plus className="h-7 w-7" />
      </button>

      {formOpen && (
        <RouteFormModal
          route={editing}
          clients={data.clients}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}

      {detail && (
        <RouteDetailModal
          route={detail}
          clients={data.clients}
          onClose={() => setDetailId(null)}
          onEdit={() => openEdit(detail)}
          onDelete={async () => {
            await deleteRoute(detail.id);
            setDetailId(null);
            toast('Ruta eliminada', 'info');
          }}
        />
      )}
    </div>
  );
}

function RouteFormModal({
  route,
  clients,
  onClose,
}: {
  route: CollectionRoute | null;
  clients: Client[];
  onClose: () => void;
}) {
  const { saveRoute, toast } = useApp();
  const [name, setName] = useState(route?.name ?? '');
  const [collector, setCollector] = useState(route?.collector ?? '');
  const [notes, setNotes] = useState(route?.notes ?? '');
  const [active, setActive] = useState(route?.active ?? true);
  const [selected, setSelected] = useState<string[]>(route?.clientIds ?? []);
  const [query, setQuery] = useState('');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (!q) return sorted;
    return sorted.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q));
  }, [clients, query]);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSave() {
    setTried(true);
    if (!name.trim()) {
      toast('Escribe el nombre de la ruta', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveRoute({
        id: route?.id,
        name,
        collector,
        notes,
        active,
        clientIds: selected,
      });
      toast(route ? 'Ruta actualizada' : 'Ruta creada', 'success');
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo guardar la ruta', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title={route ? 'Editar ruta' : 'Nueva ruta'}
      subtitle="Cobrador y clientes a visitar"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <Button variant="outline" full onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button full onClick={handleSave} loading={saving}>
            Guardar ruta
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre de la ruta" required error={tried && !name.trim() ? 'El nombre es obligatorio' : undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Ruta Centro - Lunes" />
        </Field>
        <Field label="Cobrador">
          <Input value={collector} onChange={(e) => setCollector(e.target.value)} placeholder="Nombre del cobrador" />
        </Field>
        <Field label="Notas">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Horario, zona, indicaciones…" />
        </Field>
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-4 w-4 accent-electric"
          />
          Ruta activa
        </label>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">Clientes en la ruta</span>
            <span className="text-xs text-muted">{selected.length} seleccionados</span>
          </div>
          {clients.length === 0 ? (
            <p className="rounded-xl bg-[#fdf0dd] px-3 py-2 text-xs text-[#a86a12]">
              No hay clientes registrados. Puedes crear la ruta y asignarlos después.
            </p>
          ) : (
            <>
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar cliente…"
                className="mb-2"
              />
              <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-2xl border border-outline p-2">
                {filtered.map((client) => (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => toggle(client.id)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                      selected.includes(client.id) ? 'bg-primarycontainer text-deepblue' : 'hover:bg-lightbg',
                    )}
                  >
                    {selected.includes(client.id) ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-electric" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-muted" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{client.name}</span>
                      <span className="block truncate text-xs text-muted">{prettyPhone(client.phone)}</span>
                    </span>
                  </button>
                ))}
                {filtered.length === 0 && (
                  <p className="py-3 text-center text-xs text-muted">Sin resultados</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function RouteDetailModal({
  route,
  clients,
  onClose,
  onEdit,
  onDelete,
}: {
  route: CollectionRoute;
  clients: Client[];
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const { data, toggleRouteVisited, removeRouteClient, toast } = useApp();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const routeClients = route.clientIds
    .map((id) => clients.find((c) => c.id === id))
    .filter((c): c is Client => !!c);

  async function quickWhatsApp(client: Client) {
    try {
      const firstName = client.name.trim().split(/\s+/)[0] || 'cliente';
      const business = data.settings.businessName.trim();
      const text = business
        ? `Hola ${firstName}, le saluda su cobrador de ${business}. Estoy en camino a su domicilio para su cobro.`
        : `Hola ${firstName}, le saluda su cobrador. Estoy en camino a su domicilio para su cobro.`;
      const res = await sendWhatsApp(client.phone, text);
      toast(
        res.channel === 'business'
          ? 'Abriendo WhatsApp Business…'
          : res.channel === 'app'
            ? 'Abriendo WhatsApp…'
            : 'Abriendo WhatsApp Web…',
        'success',
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo abrir WhatsApp', 'error');
    }
  }

  function quickMaps(client: Client) {
    openClientInGoogleMaps(client).catch((e) =>
      toast(e instanceof Error ? e.message : 'Sin ubicación', 'error'),
    );
  }

  return (
    <>
      <Modal
        open
        title={route.name}
        subtitle={`${route.collector || 'Sin cobrador'} · ${routeClients.length} clientes`}
        onClose={onClose}
        footer={
          <div className="flex gap-2">
            <Button variant="outline" full onClick={onEdit} icon={<Users className="h-4 w-4" />}>
              Editar ruta
            </Button>
            <Button variant="danger" full onClick={() => setConfirmDelete(true)} icon={<Trash2 className="h-4 w-4" />}>
              Eliminar
            </Button>
          </div>
        }
      >
        {route.notes && (
          <p className="mb-3 rounded-xl bg-surfacevar px-3 py-2 text-sm text-muted">{route.notes}</p>
        )}
        {routeClients.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-outline px-4 py-8 text-center text-sm text-muted">
            Esta ruta no tiene clientes asignados. Toca “Editar ruta” para agregarlos.
          </div>
        ) : (
          <div className="space-y-2.5">
            {routeClients.map((client, index) => {
              const visited = route.visitedIds.includes(client.id);
              const loan = data.loans.find(
                (l) => l.clientId === client.id && l.status === 'ACTIVO',
              );
              return (
                <div
                  key={client.id}
                  className={cn(
                    'rounded-2xl border p-3',
                    visited ? 'border-[#cdece1] bg-[#f1faf6]' : 'border-outline/70 bg-white',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleRouteVisited(route.id, client.id)}
                      className={cn(
                        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                        visited
                          ? 'border-success bg-success text-white'
                          : 'border-outline bg-white text-muted',
                      )}
                      aria-label={visited ? 'Marcar como no visitado' : 'Marcar como visitado'}
                    >
                      {visited ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{client.name}</p>
                      <p className="text-xs text-muted">{prettyPhone(client.phone)}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {client.address || 'Sin dirección'}
                      </p>
                      {loan && (
                        <p className="mt-0.5 text-xs font-medium text-electric">
                          Crédito activo: {formatMoney(loan.total)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRouteClient(route.id, client.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surfacevar"
                      aria-label="Quitar de la ruta"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void quickWhatsApp(client)}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#e2f5ee] text-xs font-semibold text-[#147a55]"
                    >
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => quickMaps(client)}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-primarycontainer text-xs font-semibold text-electric"
                    >
                      <MapPin className="h-4 w-4" /> Google Maps
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      {confirmDelete && (
        <Modal
          open
          title="¿Eliminar ruta?"
          subtitle={route.name}
          onClose={() => setConfirmDelete(false)}
          size="sm"
          footer={
            <div className="flex gap-2">
              <Button variant="outline" full onClick={() => setConfirmDelete(false)}>
                Cancelar
              </Button>
              <Button variant="danger" full onClick={() => void onDelete()}>
                Eliminar
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted">
            Se eliminará la ruta y su lista de clientes. Los clientes y créditos no se borran.
          </p>
        </Modal>
      )}
    </>
  );
}
