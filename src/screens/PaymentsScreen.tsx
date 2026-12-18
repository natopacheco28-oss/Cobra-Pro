import { useMemo, useState } from 'react';
import { FileSpreadsheet, Plus, Receipt, Wallet } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatDateTime, formatMoney, toDateInput } from '../lib/format';
import { paidForLoan } from '../lib/loan';
import { Badge, Button, EmptyState, cn } from '../components/ui';
import { PaymentFormModal } from './PaymentFormModal';

export function PaymentsScreen({
  onOpenLoan,
  onOpenReport,
}: {
  onOpenLoan: (loanId: string) => void;
  onOpenReport: () => void;
}) {
  const { data, toast } = useApp();
  const [formOpen, setFormOpen] = useState(false);

  const payments = useMemo(
    () => [...data.payments].sort((a, b) => b.paidAt - a.paidAt),
    [data.payments],
  );

  const summary = useMemo(() => {
    const total = data.payments.reduce((sum, p) => sum + p.amount, 0);
    const todayKey = toDateInput();
    const today = data.payments
      .filter((p) => toDateInput(p.paidAt) === todayKey)
      .reduce((sum, p) => sum + p.amount, 0);
    return { total, today };
  }, [data.payments]);

  function openForm() {
    if (data.loans.length === 0) {
      toast('Primero registra un cliente y un crédito', 'info');
      return;
    }
    setFormOpen(true);
  }

  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Cobros</h1>
          <p className="text-sm text-muted">Abonos recibidos y liquidaciones</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenReport}
          icon={<FileSpreadsheet className="h-4 w-4" />}
        >
          Reporte
        </Button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-outline/60 bg-white p-3.5 shadow-card">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Cobrado hoy</p>
          <p className="mt-1 text-lg font-bold text-success">{formatMoney(summary.today)}</p>
        </div>
        <div className="rounded-2xl border border-outline/60 bg-white p-3.5 shadow-card">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Cobrado total</p>
          <p className="mt-1 text-lg font-bold text-electric">{formatMoney(summary.total)}</p>
        </div>
      </div>

      {payments.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Sin movimientos de cobro"
          subtitle="Registra un abono desde un crédito o con el botón +."
          action={
            <button
              type="button"
              onClick={openForm}
              className="inline-flex h-11 items-center gap-2 rounded-2xl bg-electric px-4 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> Registrar abono
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {payments.map((payment) => {
            const client = data.clients.find((c) => c.id === payment.clientId);
            const loan = data.loans.find((l) => l.id === payment.loanId);
            const paid = loan ? paidForLoan(loan.id, data.payments) : 0;
            const liquidated = loan ? paid >= loan.total - 0.01 : false;
            return (
              <button
                key={payment.id}
                type="button"
                onClick={() => loan && onOpenLoan(loan.id)}
                className="flex w-full items-center gap-3 rounded-2xl border border-outline/60 bg-white p-3.5 text-left shadow-card"
              >
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    liquidated ? 'bg-[#e2f5ee] text-success' : 'bg-secondarycontainer text-[#0E5B52]',
                  )}
                >
                  <Receipt className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-ink">
                      {client?.name ?? 'Cliente eliminado'}
                    </span>
                    <span className="shrink-0 text-sm font-bold text-success">
                      +{formatMoney(payment.amount)}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {formatDateTime(payment.paidAt)} ·{' '}
                    {payment.method.charAt(0) + payment.method.slice(1).toLowerCase()}
                  </span>
                  {payment.note && (
                    <span className="mt-0.5 block truncate text-[11px] text-muted">{payment.note}</span>
                  )}
                </span>
                {liquidated && <Badge tone="success">Liquidado</Badge>}
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={openForm}
        aria-label="Registrar abono"
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] right-4 z-20 flex h-14 w-14 items-center justify-center rounded-2xl bg-electric text-white shadow-fab transition-transform active:scale-95"
      >
        <Plus className="h-7 w-7" />
      </button>

      {formOpen && (
        <PaymentFormModal
          loans={data.loans}
          onClose={() => setFormOpen(false)}
        />
      )}
    </div>
  );
}
