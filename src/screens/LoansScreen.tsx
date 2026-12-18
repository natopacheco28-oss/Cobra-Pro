import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, CreditCard, Plus } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatDate, formatMoney } from '../lib/format';
import { derivedStatus, frequencyLabel, nextDueDate, paidForLoan } from '../lib/loan';
import { Badge, EmptyState, cn } from '../components/ui';
import { LoanFormModal } from './LoanFormModal';
import { LoanDetailModal } from './LoanDetailModal';

const statusTone = {
  ACTIVO: 'info',
  VENCIDO: 'danger',
  LIQUIDADO: 'success',
  CANCELADO: 'neutral',
} as const;

type Filter = 'TODOS' | 'ACTIVO' | 'VENCIDO' | 'LIQUIDADO';

export function LoansScreen({
  pendingLoanClientId,
  onConsumePendingClient,
  pendingLoanId,
  onConsumePendingLoan,
  onGoClients,
}: {
  pendingLoanClientId?: string | null;
  onConsumePendingClient?: () => void;
  pendingLoanId?: string | null;
  onConsumePendingLoan?: () => void;
  onGoClients: () => void;
}) {
  const { data, toast } = useApp();
  const [formOpen, setFormOpen] = useState(false);
  const [formClientId, setFormClientId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('TODOS');

  useEffect(() => {
    if (pendingLoanClientId) {
      setFormClientId(pendingLoanClientId);
      setFormOpen(true);
      onConsumePendingClient?.();
    }
  }, [pendingLoanClientId, onConsumePendingClient]);

  useEffect(() => {
    if (pendingLoanId) {
      if (data.loans.some((l) => l.id === pendingLoanId)) setDetailId(pendingLoanId);
      onConsumePendingLoan?.();
    }
  }, [pendingLoanId, data.loans, onConsumePendingLoan]);

  const loans = useMemo(() => {
    const sorted = [...data.loans].sort((a, b) => b.createdAt - a.createdAt);
    if (filter === 'TODOS') return sorted;
    return sorted.filter((loan) => {
      const paid = paidForLoan(loan.id, data.payments);
      return derivedStatus(loan, paid) === filter;
    });
  }, [data.loans, data.payments, filter]);

  function openNew() {
    if (data.clients.length === 0) {
      toast('Primero registra un cliente', 'info');
      onGoClients();
      return;
    }
    setFormClientId(null);
    setFormOpen(true);
  }

  const filters: { value: Filter; label: string }[] = [
    { value: 'TODOS', label: 'Todos' },
    { value: 'ACTIVO', label: 'Activos' },
    { value: 'VENCIDO', label: 'Vencidos' },
    { value: 'LIQUIDADO', label: 'Liquidados' },
  ];

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-ink">Créditos y cobros</h1>
        <p className="text-sm text-muted">Toca un crédito para ver calendario, abonos y ubicación</p>
      </div>

      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
              filter === f.value ? 'bg-electric text-white' : 'bg-white text-muted border border-outline',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {data.loans.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No hay créditos registrados"
          subtitle="Registra un cliente y después crea su crédito con la frecuencia y forma de interés que elijas."
          action={
            <button
              type="button"
              onClick={openNew}
              className="inline-flex h-11 items-center gap-2 rounded-2xl bg-electric px-4 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> Nuevo crédito
            </button>
          }
        />
      ) : loans.length === 0 ? (
        <EmptyState icon={CreditCard} title="Sin créditos en este filtro" subtitle="Cambia el filtro para ver otros créditos." />
      ) : (
        <div className="space-y-2.5">
          {loans.map((loan) => {
            const client = data.clients.find((c) => c.id === loan.clientId);
            const paid = paidForLoan(loan.id, data.payments);
            const status = derivedStatus(loan, paid);
            const remaining = Math.max(0, loan.total - paid);
            const pct = loan.total > 0 ? Math.min(100, (paid / loan.total) * 100) : 0;
            const nextDue = nextDueDate(loan, paid);
            return (
              <button
                key={loan.id}
                type="button"
                onClick={() => setDetailId(loan.id)}
                className="flex w-full items-center gap-3 rounded-2xl border border-outline/60 bg-white p-3.5 text-left shadow-card"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primarycontainer text-electric">
                  <CreditCard className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-ink">
                      {client?.name ?? 'Cliente eliminado'}
                    </span>
                    <Badge tone={statusTone[status]}>{status}</Badge>
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {formatMoney(loan.total)} · {loan.installments} pagos {frequencyLabel(loan.frequency).toLowerCase()}
                  </span>
                  <span className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-surfacevar">
                    <span className="block h-full rounded-full bg-turquoise" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="mt-1 block text-[11px] text-muted">
                    Restante {formatMoney(remaining)}
                    {nextDue && status !== 'LIQUIDADO' ? ` · Próximo pago ${formatDate(nextDue)}` : ''}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={openNew}
        aria-label="Nuevo crédito"
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] right-4 z-20 flex h-14 w-14 items-center justify-center rounded-2xl bg-electric text-white shadow-fab transition-transform active:scale-95"
      >
        <Plus className="h-7 w-7" />
      </button>

      {formOpen && (
        <LoanFormModal
          clients={data.clients}
          initialClientId={formClientId}
          onClose={() => {
            setFormOpen(false);
            setFormClientId(null);
          }}
          onSaved={(loanId) => setDetailId(loanId)}
          onGoClients={onGoClients}
        />
      )}

      {detailId && <LoanDetailModal loanId={detailId} onClose={() => setDetailId(null)} />}
    </div>
  );
}
