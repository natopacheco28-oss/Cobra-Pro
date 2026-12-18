import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  MapPin,
  MessageCircle,
  Plus,
  Receipt,
  User,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatDate, formatDateTime, formatMoney } from '../lib/format';
import {
  buildSchedule,
  derivedStatus,
  frequencyPer,
  paidForLoan,
  paidInstallments,
} from '../lib/loan';
import { hasLocation, openClientInGoogleMaps } from '../lib/maps';
import { prettyPhone } from '../lib/whatsapp';
import { WhatsAppDialog } from '../components/WhatsAppDialog';
import { Badge, Button, Card, Modal, SectionTitle, cn } from '../components/ui';
import { loanPaymentColor } from '../lib/loan';
import { PaymentFormModal } from './PaymentFormModal';

const statusTone = {
  ACTIVO: 'info',
  VENCIDO: 'danger',
  LIQUIDADO: 'success',
  CANCELADO: 'neutral',
} as const;

const scheduleTone = {
  PAGADO: 'success',
  PARCIAL: 'warning',
  PENDIENTE: 'neutral',
  VENCIDO: 'danger',
} as const;

export function LoanDetailModal({ loanId, onClose }: { loanId: string; onClose: () => void }) {
  const { data, toast } = useApp();
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);

  const loan = data.loans.find((l) => l.id === loanId);
  const client = loan ? data.clients.find((c) => c.id === loan.clientId) : undefined;
  const payments = useMemo(
    () =>
      data.payments
        .filter((p) => p.loanId === loanId)
        .sort((a, b) => b.paidAt - a.paidAt),
    [data.payments, loanId],
  );

  if (!loan) {
    return (
      <Modal open title="Crédito" onClose={onClose}>
        <p className="text-sm text-muted">El crédito ya no existe.</p>
      </Modal>
    );
  }

  const paid = paidForLoan(loan.id, data.payments);
  const status = derivedStatus(loan, paid);
  const schedule = buildSchedule(loan, paid);
  const done = paidInstallments(loan, paid);
  const pct = loan.total > 0 ? Math.min(100, (paid / loan.total) * 100) : 0;
  const nextPending = schedule.find((s) => s.status !== 'PAGADO');
  const per = frequencyPer(loan.frequency);

  return (
    <>
      <Modal
        open
        title="Confirmación de crédito"
        subtitle={client?.name ?? 'Cliente'}
        onClose={onClose}
        size="lg"
      >
        <div className="space-y-5">
          <Card className="space-y-3">
            <div className="flex items-center gap-3">
              {client?.photoClient ? (
                <img
                  src={client.photoClient}
                  alt={client.name}
                  className={cn(
                    'h-12 w-12 rounded-full object-cover ring-4',
                    loanPaymentColor(loan, paid) === 'red'
                      ? 'ring-red-500'
                      : loanPaymentColor(loan, paid) === 'orange'
                        ? 'ring-orange-500'
                        : 'ring-emerald-500',
                  )}
                />
              ) : (
                <span
                  className={cn(
                    'flex h-12 w-12 items-center justify-center rounded-full bg-primarycontainer text-electric ring-4',
                    loanPaymentColor(loan, paid) === 'red'
                      ? 'ring-red-500'
                      : loanPaymentColor(loan, paid) === 'orange'
                        ? 'ring-orange-500'
                        : 'ring-emerald-500',
                  )}
                >
                  <User className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{client?.name ?? 'Cliente eliminado'}</p>
                <p className="text-xs text-muted">{prettyPhone(client?.phone ?? '')}</p>
              </div>
              <Badge tone={statusTone[status]}>{status}</Badge>
            </div>
            {client && (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setWaOpen(true)}
                  icon={<MessageCircle className="h-4 w-4" />}
                >
                  WhatsApp
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    openClientInGoogleMaps(client).catch((e) =>
                      toast(e instanceof Error ? e.message : 'Sin ubicación', 'error'),
                    );
                  }}
                  icon={<MapPin className="h-4 w-4" />}
                >
                  Google Maps
                </Button>
              </div>
            )}
            {client && hasLocation(client) && (
              <p className="text-xs text-muted">
                Ubicación: {client.lat!.toFixed(6)}, {client.lng!.toFixed(6)}
              </p>
            )}
          </Card>

          <section>
            <SectionTitle title="Resumen del crédito" />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <Stat label="Monto aprobado / solicitado" value={formatMoney(loan.principal)} highlight />
              <Stat label={`Pago por ${per}`} value={formatMoney(loan.installmentAmount)} highlight />
              <Stat label="Frecuencia de pago" value={`${loan.frequency.charAt(0)}${loan.frequency.slice(1).toLowerCase()}`} />
              <Stat label="Número de pagos" value={`${loan.installments}`} />
              <Stat label="Inicio" value={formatDate(loan.startDate)} />
              <Stat
                label="Próximo pago"
                value={nextPending ? formatDate(nextPending.dueDate) : 'Liquidado'}
              />
            </div>
            {loan.notes ? (
              <p className="mt-2 text-xs text-muted">Notas: {loan.notes}</p>
            ) : null}
          </section>

          <Card className="border-none bg-secondarycontainer">
            <div className="flex items-center justify-between text-sm font-semibold text-[#0E5B52]">
              <span>Cobrado {formatMoney(paid)}</span>
              <span>{pct.toFixed(0)}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/70">
              <div
                className="h-full rounded-full bg-turquoise transition-[width] duration-300 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[#0E5B52]">
              {done} de {loan.installments} pagos liquidados
            </p>
          </Card>

          <Button
            full
            onClick={() => setPaymentOpen(true)}
            icon={<Plus className="h-4 w-4" />}
            disabled={status === 'LIQUIDADO'}
          >
            {status === 'LIQUIDADO' ? 'Crédito liquidado' : 'Registrar abono'}
          </Button>

          <section>
            <SectionTitle title="Calendario de pagos" />
            <div className="space-y-1.5">
              {schedule.map((item) => (
                <div
                  key={item.number}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-xl border px-3 py-2',
                    item.status === 'PAGADO'
                      ? 'border-[#cdece1] bg-[#f1faf6]'
                      : item.status === 'VENCIDO'
                        ? 'border-[#f3c9cc] bg-[#fdf3f4]'
                        : 'border-outline/70 bg-white',
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    {item.status === 'PAGADO' ? (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    ) : (
                      <CalendarDays className="h-4 w-4 text-muted" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        Pago {item.number} de {loan.installments}
                      </p>
                      <p className="text-[11px] text-muted">{formatDate(item.dueDate)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-ink">{formatMoney(item.amount)}</span>
                    <Badge tone={scheduleTone[item.status]}>{item.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <SectionTitle title={`Historial de pagos (${payments.length})`} />
            {payments.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-outline px-4 py-6 text-center text-sm text-muted">
                <Receipt className="mb-2 h-6 w-6 text-muted" />
                Aún no hay abonos registrados para este crédito.
              </div>
            ) : (
              <div className="space-y-1.5">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-outline/70 bg-white px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-bold text-ink">{formatMoney(p.amount)}</p>
                      <p className="text-[11px] text-muted">
                        {formatDateTime(p.paidAt)} · {p.method.charAt(0) + p.method.slice(1).toLowerCase()}
                        {p.note ? ` · ${p.note}` : ''}
                      </p>
                    </div>
                    <CreditCard className="h-4 w-4 text-muted" />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </Modal>

      {paymentOpen && (
        <PaymentFormModal
          loans={[loan]}
          initialLoanId={loan.id}
          suggestedAmount={nextPending?.amount ?? loan.installmentAmount}
          onClose={() => setPaymentOpen(false)}
        />
      )}

      {client && <WhatsAppDialog open={waOpen} client={client} onClose={() => setWaOpen(false)} />}
    </>
  );
}

function Stat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-xl border border-outline/60 bg-white px-3 py-2.5 shadow-card">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className={cn('mt-0.5 text-sm font-bold', highlight ? 'text-electric' : 'text-ink')}>{value}</p>
    </div>
  );
}
