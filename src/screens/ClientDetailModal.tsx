import { useMemo, useState } from 'react';
import {
  Calendar,
  CreditCard,
  FileText,
  MapPin,
  MessageCircle,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import type { Client } from '../types';
import { useApp } from '../store/AppContext';
import { formatDate, formatMoney } from '../lib/format';
import { buildSchedule, clientPaymentColor, derivedStatus, paidForLoan } from '../lib/loan';
import { hasLocation, openClientInGoogleMaps, openDirectionsToClient } from '../lib/maps';
import { prettyPhone } from '../lib/whatsapp';
import { openExternalUrl } from '../lib/native';
import { WhatsAppDialog } from '../components/WhatsAppDialog';
import {
  Badge,
  Button,
  Card,
  FullScreenImage,
  Modal,
  SectionTitle,
  cn,
} from '../components/ui';

const loanTone = {
  ACTIVO: 'info',
  VENCIDO: 'danger',
  LIQUIDADO: 'success',
  CANCELADO: 'neutral',
} as const;

export function ClientDetailModal({
  clientId,
  onClose,
  onEdit,
  onRequestLoan,
  onOpenLoan,
}: {
  clientId: string;
  onClose: () => void;
  onEdit: (client: Client) => void;
  onRequestLoan: (clientId: string) => void;
  onOpenLoan: (loanId: string) => void;
}) {
  const { data, toast, deleteClient } = useApp();
  const [waOpen, setWaOpen] = useState(false);
  const [viewer, setViewer] = useState<{ src: string; title: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const client = data.clients.find((c) => c.id === clientId);
  const loans = useMemo(
    () => data.loans.filter((l) => l.clientId === clientId),
    [data.loans, clientId],
  );

  const creditScore = useMemo(() => {
    if (loans.length === 0) {
      return { score: 0, label: 'Sin historial', tone: 'neutral' as const, canIncrease: false, recommendation: 'Sin créditos registrados.', totalLoans: 0, liquidated: 0, vencidos: 0, paidCount: 0, totalInstallments: 0, overdueCount: 0 };
    }
    let score = 500;
    let totalInstallments = 0;
    let paidCount = 0;
    let overdueCount = 0;
    let liquidated = 0;
    let vencidos = 0;
    for (const loan of loans) {
      const paid = paidForLoan(loan.id, data.payments);
      const schedule = buildSchedule(loan, paid);
      totalInstallments += loan.installments;
      paidCount += schedule.filter((s) => s.status === 'PAGADO').length;
      overdueCount += schedule.filter((s) => s.status === 'VENCIDO').length;
      const status = derivedStatus(loan, paid);
      if (status === 'LIQUIDADO') { score += 60; liquidated += 1; }
      if (status === 'VENCIDO') { score -= 80; vencidos += 1; }
    }
    const ratio = totalInstallments > 0 ? paidCount / totalInstallments : 0;
    score += Math.round((ratio - 0.5) * 200);
    score -= overdueCount * 25;
    // Penalización por créditos sin ningún pago.
    for (const loan of loans) {
      const paid = paidForLoan(loan.id, data.payments);
      if (paid <= 0.01) score -= 40;
    }
    const finalScore = Math.max(300, Math.min(850, Math.round(score)));
    let label = 'Regular';
    let tone: 'red' | 'orange' | 'green' | 'neutral' = 'orange';
    if (finalScore >= 700) { label = 'Excelente'; tone = 'green'; }
    else if (finalScore >= 580) { label = 'Bueno'; tone = 'green'; }
    else if (finalScore >= 480) { label = 'Regular'; tone = 'orange'; }
    else { label = 'Bajo'; tone = 'red'; }
    const hasOverdue = vencidos > 0 || overdueCount > 0;
    const canIncrease = finalScore >= 700 && !hasOverdue && loans.length > 0;
    const recommendation = hasOverdue
      ? 'Tiene atrasos: disminuir o no otorgar nuevo monto.'
      : canIncrease
        ? 'Historial sólido: puede aumentar el monto.'
        : 'Mantener el monto actual.';
    return {
      score: finalScore,
      label,
      tone,
      canIncrease,
      recommendation,
      totalLoans: loans.length,
      liquidated,
      vencidos,
      paidCount,
      totalInstallments,
      overdueCount,
    };
  }, [loans, data.payments]);

  if (!client) return null;

  const docs = [
    { title: 'INE frente', src: client.ineFront },
    { title: 'INE reverso', src: client.ineBack },
    { title: 'Foto del cliente', src: client.photoClient },
    { title: 'Foto de la casa', src: client.photoHouse },
  ];

  async function handleMaps() {
    try {
      await openClientInGoogleMaps(client!);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Sin ubicación', 'error');
    }
  }

  async function handleDirections() {
    try {
      await openDirectionsToClient(client!);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Sin ubicación', 'error');
    }
  }

  async function handleDelete() {
    try {
      await deleteClient(clientId);
      toast('Cliente eliminado', 'info');
      setConfirmDelete(false);
      onClose();
    } catch (error) {
      setConfirmDelete(false);
      toast(error instanceof Error ? error.message : 'No se pudo eliminar', 'error');
    }
  }

  const initials = client.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <>
      <Modal
        open
        title="Expediente del cliente"
        subtitle="Datos, ubicación, documentos y créditos"
        onClose={onClose}
        size="lg"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl bg-lightbg p-3">
            {client.photoClient ? (
              <button
                type="button"
                className={cn(
                  'h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-white shadow ring-4',
                  clientPaymentColor(client.id, data.loans, data.payments) === 'red'
                    ? 'ring-red-500'
                    : clientPaymentColor(client.id, data.loans, data.payments) === 'orange'
                      ? 'ring-orange-500'
                      : 'ring-emerald-500',
                )}
                onClick={() => setViewer({ src: client.photoClient!, title: 'Foto del cliente' })}
              >
                <img src={client.photoClient} alt={client.name} className="h-full w-full object-cover" />
              </button>
            ) : (
              <div
                className={cn(
                  'flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primarycontainer text-lg font-bold text-electric ring-4',
                  clientPaymentColor(client.id, data.loans, data.payments) === 'red'
                    ? 'ring-red-500'
                    : clientPaymentColor(client.id, data.loans, data.payments) === 'orange'
                      ? 'ring-orange-500'
                      : 'ring-emerald-500',
                )}
              >
                {initials || <User className="h-6 w-6" />}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-bold leading-tight text-ink">{client.name}</h3>
              <p className="mt-0.5 text-sm text-muted">{prettyPhone(client.phone)}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {hasLocation(client) && (
                  <Badge tone="success">
                    <MapPin className="h-3 w-3" /> GPS registrado
                  </Badge>
                )}
                {client.ineFront && client.ineBack ? (
                  <Badge tone="info">INE completa</Badge>
                ) : (
                  <Badge tone="warning">INE incompleta</Badge>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={() => setWaOpen(true)}
              icon={<MessageCircle className="h-4 w-4" />}
            >
              WhatsApp
            </Button>
            <Button variant="outline" onClick={handleMaps} icon={<MapPin className="h-4 w-4" />}>
              Google Maps
            </Button>
            <Button variant="outline" onClick={handleDirections} icon={<Navigation className="h-4 w-4" />}>
              Cómo llegar
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                void openExternalUrl(`tel:${client.phone.replace(/[^\d+]/g, '')}`).catch(() =>
                  toast('No se pudo abrir el marcador', 'error'),
                );
              }}
              icon={<Phone className="h-4 w-4" />}
            >
              Llamar
            </Button>
            <Button variant="outline" onClick={() => onEdit(client)} icon={<Pencil className="h-4 w-4" />}>
              Editar datos
            </Button>
            <Button
              variant="primary"
              onClick={() => onRequestLoan(client.id)}
              icon={<Plus className="h-4 w-4" />}
            >
              Nuevo crédito
            </Button>
          </div>

          <section>
            <SectionTitle title="Datos generales" />
            <Card className="space-y-2.5 p-3.5">
              <InfoRow icon={<Phone className="h-4 w-4" />} label="Teléfono" value={prettyPhone(client.phone)} />
              <InfoRow
                icon={<MapPin className="h-4 w-4" />}
                label="Dirección"
                value={client.address || 'Sin dirección capturada'}
              />
              {hasLocation(client) && (
                <InfoRow
                  icon={<Navigation className="h-4 w-4" />}
                  label="Coordenadas"
                  value={`${client.lat!.toFixed(7)}, ${client.lng!.toFixed(7)}${
                    client.accuracy ? ` (±${Math.round(client.accuracy)} m)` : ''
                  }`}
                />
              )}
              <InfoRow
                icon={<FileText className="h-4 w-4" />}
                label="Notas"
                value={client.notes || 'Sin notas'}
              />
              <InfoRow
                icon={<Calendar className="h-4 w-4" />}
                label="Registrado"
                value={formatDate(client.createdAt)}
              />
            </Card>
          </section>

          <section>
            <SectionTitle title="Documentos y fotos" />
            <div className="grid grid-cols-2 gap-3">
              {docs.map((doc) =>
                doc.src ? (
                  <button
                    key={doc.title}
                    type="button"
                    onClick={() => setViewer({ src: doc.src!, title: doc.title })}
                    className="overflow-hidden rounded-2xl border border-outline bg-surfacevar text-left"
                  >
                    <img src={doc.src} alt={doc.title} className="h-24 w-full object-cover" />
                    <span className="block px-2.5 py-1.5 text-xs font-semibold text-ink">{doc.title}</span>
                  </button>
                ) : (
                  <div
                    key={doc.title}
                    className="flex h-[120px] flex-col items-center justify-center rounded-2xl border border-dashed border-outline bg-lightbg text-xs text-muted"
                  >
                    <span className="font-semibold">{doc.title}</span>
                    <span>Sin foto</span>
                  </div>
                ),
              )}
            </div>
          </section>

          <section>
            <SectionTitle title="Historial crediticio (score)" />
            <Card className="space-y-3 p-3.5">
              <div className="flex items-center gap-4">
                <div className="relative h-[110px] w-[150px] shrink-0">
                  <svg viewBox="0 0 200 120" className="h-full w-full">
                    <path
                      d="M 20 100 A 80 80 0 0 1 180 100"
                      stroke="#e5e7eb"
                      strokeWidth="14"
                      fill="none"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 20 100 A 80 80 0 0 1 180 100"
                      stroke={
                        creditScore.tone === 'green'
                          ? '#16a34a'
                          : creditScore.tone === 'orange'
                            ? '#ea580c'
                            : creditScore.tone === 'red'
                              ? '#dc2626'
                              : '#9ca3af'
                      }
                      strokeWidth="14"
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray={`${((creditScore.score - 300) / 550) * 251.33} 251.33`}
                    />
                    <text x="100" y="92" textAnchor="middle" className="text-2xl font-bold" fill="currentColor">
                      {creditScore.score === 0 ? '—' : creditScore.score}
                    </text>
                    <text x="100" y="110" textAnchor="middle" className="text-[11px]" fill="#6b7280">
                      {creditScore.label}
                    </text>
                  </svg>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-sm font-bold text-ink">{creditScore.recommendation}</p>
                  <div className="grid grid-cols-2 gap-1.5 text-xs text-muted">
                    <div>Créditos: <strong className="text-ink">{creditScore.totalLoans}</strong></div>
                    <div>Liquidados: <strong className="text-ink">{creditScore.liquidated}</strong></div>
                    <div>Pagos a tiempo: <strong className="text-ink">{creditScore.paidCount}/{creditScore.totalInstallments}</strong></div>
                    <div>Vencidos: <strong className="text-ink">{creditScore.overdueCount}</strong></div>
                  </div>
                  <p className="text-[11px] text-muted">
                    Puntualidad {creditScore.totalInstallments > 0 ? Math.round((creditScore.paidCount / creditScore.totalInstallments) * 100) : 0}%
                  </p>
                </div>
              </div>
            </Card>
          </section>

          <section>
            <SectionTitle title={`Créditos (${loans.length})`} />
            {loans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-outline px-4 py-5 text-center text-sm text-muted">
                Este cliente aún no tiene créditos. Pulsa “Nuevo crédito” para registrarlo.
              </div>
            ) : (
              <div className="space-y-2">
                {loans.map((loan) => {
                  const paid = paidForLoan(loan.id, data.payments);
                  const status = derivedStatus(loan, paid);
                  const remaining = Math.max(0, loan.total - paid);
                  return (
                    <button
                      key={loan.id}
                      type="button"
                      onClick={() => onOpenLoan(loan.id)}
                      className="flex w-full items-center gap-3 rounded-2xl border border-outline/70 bg-white p-3 text-left shadow-card"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primarycontainer text-electric">
                        <CreditCard className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ink">{formatMoney(loan.total)}</span>
                          <Badge tone={loanTone[status]}>{status}</Badge>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">
                          Restante {formatMoney(remaining)} · {loan.installments} pagos
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <div className="border-t border-outline/60 pt-4">
            <Button
              variant="ghost"
              full
              className="text-danger hover:bg-[#fbe3e5]"
              onClick={() => setConfirmDelete(true)}
              icon={<Trash2 className="h-4 w-4" />}
            >
              Eliminar cliente
            </Button>
          </div>
        </div>
      </Modal>

      <WhatsAppDialog open={waOpen} client={client} onClose={() => setWaOpen(false)} />

      <FullScreenImage
        src={viewer?.src ?? null}
        title={viewer?.title}
        onClose={() => setViewer(null)}
      />

      {confirmDelete && (
        <Modal
          open
          title="¿Eliminar cliente?"
          subtitle={client.name}
          onClose={() => setConfirmDelete(false)}
          size="sm"
          footer={
            <div className="flex gap-2">
              <Button variant="outline" full onClick={() => setConfirmDelete(false)}>
                Cancelar
              </Button>
              <Button variant="danger" full onClick={handleDelete}>
                Eliminar
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted">
            Se borrarán los datos, fotos y ubicación de este cliente. Esta acción no se puede deshacer.
            Si el cliente tiene créditos registrados, no se podrá eliminar.
          </p>
        </Modal>
      )}
    </>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-muted">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
        <p className="whitespace-pre-line break-words text-sm text-ink">{value}</p>
      </div>
    </div>
  );
}
