import { useMemo, useState } from 'react';
import { MapPin, MessageCircle, Plus, Search, User, Users } from 'lucide-react';
import type { Client } from '../types';
import { useApp } from '../store/AppContext';
import { clientPaymentColor } from '../lib/loan';
import { emptySearch } from '../lib/search';
import { openClientInGoogleMaps } from '../lib/maps';
import { prettyPhone, sendWhatsApp } from '../lib/whatsapp';
import { Button, EmptyState, Input, cn } from '../components/ui';
import { ClientFormModal } from './ClientFormModal';
import { ClientDetailModal } from './ClientDetailModal';

export function ClientsScreen({
  onRequestLoan,
  onOpenLoan,
}: {
  onRequestLoan: (clientId: string) => void;
  onOpenLoan: (loanId: string) => void;
}) {
  const { data, toast } = useApp();
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...data.clients].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (!q) return list;
    return list.filter((c) =>
      [c.name, c.phone, c.address, c.notes].some((field) => field.toLowerCase().includes(q)),
    );
  }, [data.clients, query]);

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(client: Client) {
    setEditing(client);
    setDetailId(null);
    setFormOpen(true);
  }

  async function quickWhatsApp(client: Client) {
    if (!client.phone.trim()) {
      toast('Agrega un teléfono al cliente', 'error');
      return;
    }
    try {
      const business = data.settings.businessName.trim();
      const firstName = client.name.trim().split(/\s+/)[0] || 'cliente';
      const text = business
        ? `Hola ${firstName}, le saluda su cobrador de ${business}. Me comunico con usted para dar seguimiento a su crédito.`
        : `Hola ${firstName}, le saluda su cobrador. Me comunico con usted para dar seguimiento a su crédito.`;
      const res = await sendWhatsApp(client.phone, text);
      if (res.channel === 'app') toast('Abriendo WhatsApp…', 'success');
      else if (res.channel === 'business') toast('Abriendo WhatsApp Business…', 'success');
      else toast('Abriendo WhatsApp Web…', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo abrir WhatsApp', 'error');
    }
  }

  async function quickMaps(client: Client) {
    try {
      await openClientInGoogleMaps(client);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Sin ubicación', 'error');
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Clientes</h1>
          <p className="text-sm text-muted">
            {data.clients.length === 0
              ? 'Directorio y expedientes'
              : `${data.clients.length} cliente${data.clients.length === 1 ? '' : 's'} registrado${data.clients.length === 1 ? '' : 's'}`}
          </p>
        </div>
      </div>

      {data.clients.length > 0 && (
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, teléfono o dirección"
            className="pl-10"
          />
        </div>
      )}

      {data.clients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Todavía no tienes clientes"
          subtitle="Registra al primer cliente con su INE, fotos, ubicación GPS y datos de contacto."
          action={
            <Button onClick={openNew} icon={<Plus className="h-4 w-4" />}>
              Registrar cliente
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="Sin resultados" subtitle={emptySearch} />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((client) => (
            <div
              key={client.id}
              className="flex items-center gap-3 rounded-2xl border border-outline/60 bg-white p-3 shadow-card"
            >
              <button
                type="button"
                onClick={() => setDetailId(client.id)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <div
                  className={cn(
                    'h-12 w-12 shrink-0 overflow-hidden rounded-full bg-primarycontainer ring-4',
                    clientPaymentColor(client.id, data.loans, data.payments) === 'red'
                      ? 'ring-red-500'
                      : clientPaymentColor(client.id, data.loans, data.payments) === 'orange'
                        ? 'ring-orange-500'
                        : 'ring-emerald-500',
                  )}
                >
                  {client.photoClient ? (
                    <img
                      src={client.photoClient}
                      alt={client.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-electric">
                      <User className="h-5 w-5" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{client.name}</p>
                  <p className="truncate text-xs text-muted">{prettyPhone(client.phone) || 'Sin teléfono'}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {client.address || 'Sin dirección'}
                  </p>
                </div>
              </button>
              <div className="flex shrink-0 flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => void quickWhatsApp(client)}
                  aria-label="Abrir WhatsApp"
                  title="Abrir WhatsApp"
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-xl bg-[#e2f5ee] text-[#147a55] transition-colors hover:bg-[#c9ecdf]',
                  )}
                >
                  <MessageCircle className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void quickMaps(client)}
                  aria-label="Abrir en Google Maps"
                  title="Abrir en Google Maps"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-primarycontainer text-electric transition-colors hover:bg-[#c9daf9]"
                >
                  <MapPin className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={openNew}
        aria-label="Agregar cliente"
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] right-4 z-20 flex h-14 w-14 items-center justify-center rounded-2xl bg-electric text-white shadow-fab transition-transform active:scale-95"
      >
        <Plus className="h-7 w-7" />
      </button>

      {formOpen && (
        <ClientFormModal
          client={editing}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}

      {detailId && (
        <ClientDetailModal
          clientId={detailId}
          onClose={() => setDetailId(null)}
          onEdit={openEdit}
          onRequestLoan={(cid) => {
            setDetailId(null);
            onRequestLoan(cid);
          }}
          onOpenLoan={(loanId) => {
            setDetailId(null);
            onOpenLoan(loanId);
          }}
        />
      )}
    </div>
  );
}
