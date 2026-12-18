import { useMemo } from 'react';
import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  FileSpreadsheet,
  Plus,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatDate, formatDateTime, formatMoney, toDateInput } from '../lib/format';
import { derivedStatus, nextDueDate, paidForLoan } from '../lib/loan';
import { Badge, Button, Card, EmptyState, SectionTitle } from '../components/ui';

export function DashboardScreen({
  onGoClients,
  onGoLoans,
  onOpenLoan,
  onOpenReport,
}: {
  onGoClients: () => void;
  onGoLoans: () => void;
  onOpenLoan: (loanId: string) => void;
  onOpenReport: (preset: 'day' | 'week') => void;
}) {
  const { data } = useApp();

  const metrics = useMemo(() => {
    let activeLoans = 0;
    let overdue = 0;
    let placed = 0;
    let receivable = 0;
    for (const loan of data.loans) {
      const paid = paidForLoan(loan.id, data.payments);
      const status = derivedStatus(loan, paid);
      if (status === 'ACTIVO' || status === 'VENCIDO') {
        activeLoans += 1;
        if (status === 'VENCIDO') overdue += 1;
        receivable += Math.max(0, loan.total - paid);
      }
      placed += loan.principal;
    }
    const collected = data.payments.reduce((sum, p) => sum + p.amount, 0);
    const todayKey = toDateInput();
    const collectedToday = data.payments
      .filter((p) => toDateInput(p.paidAt) === todayKey)
      .reduce((sum, p) => sum + p.amount, 0);
    return { activeLoans, overdue, placed, receivable, collected, collectedToday };
  }, [data.loans, data.payments]);

  const upcoming = useMemo(() => {
    return data.loans
      .map((loan) => {
        const paid = paidForLoan(loan.id, data.payments);
        const status = derivedStatus(loan, paid);
        if (status !== 'ACTIVO' && status !== 'VENCIDO') return null;
        const due = nextDueDate(loan, paid);
        if (!due) return null;
        const client = data.clients.find((c) => c.id === loan.clientId);
        const schedule = loan.installments;
        return { loan, client, due, status, remaining: Math.max(0, loan.total - paid), schedule };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.due - b.due)
      .slice(0, 5);
  }, [data.loans, data.payments, data.clients]);

  const recentPayments = useMemo(
    () => [...data.payments].sort((a, b) => b.paidAt - a.paidAt).slice(0, 5),
    [data.payments],
  );

  const userName = data.auth.username;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">
          Hola{userName ? `, ${userName}` : ''}
        </h1>
        <p className="text-sm text-muted">
          {data.settings.businessName.trim() || 'Resumen general de tu cobranza'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <MetricCard
          icon={<Users className="h-5 w-5" />}
          label="Clientes"
          value={`${data.clients.length}`}
          tone="blue"
          onClick={onGoClients}
        />
        <MetricCard
          icon={<CreditCard className="h-5 w-5" />}
          label="Créditos activos"
          value={`${metrics.activeLoans}`}
          tone="turquoise"
          onClick={onGoLoans}
        />
        <MetricCard
          icon={<CircleDollarSign className="h-5 w-5" />}
          label="Por cobrar"
          value={formatMoney(metrics.receivable)}
          tone="gold"
          onClick={onGoLoans}
        />
        <MetricCard
          icon={<Wallet className="h-5 w-5" />}
          label="Cobrado total"
          value={formatMoney(metrics.collected)}
          tone="green"
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <QuickAction icon={<Plus className="h-5 w-5" />} label="Nuevo cliente" onClick={onGoClients} />
        <QuickAction icon={<CreditCard className="h-5 w-5" />} label="Nuevo crédito" onClick={onGoLoans} />
        <QuickAction
          icon={<TrendingUp className="h-5 w-5" />}
          label="Ver cobros"
          onClick={onGoLoans}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-outline/60 bg-white p-3.5 shadow-card">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Cobrado hoy</p>
          <p className="mt-1 text-base font-bold text-success">{formatMoney(metrics.collectedToday)}</p>
        </div>
        <div className="rounded-2xl border border-outline/60 bg-white p-3.5 shadow-card">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Capital colocado</p>
          <p className="mt-1 text-base font-bold text-ink">{formatMoney(metrics.placed)}</p>
        </div>
      </div>

      <section>
        <SectionTitle title="Reporte para tu empleador" />
        <Card className="space-y-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f8ecd3] text-[#7a5a18]">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink">Excel de cobranza</p>
              <p className="text-xs text-muted">
                Envía lo que cobraste y lo que queda pendiente por préstamo y por cliente.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenReport('day')}
              icon={<CalendarDays className="h-4 w-4" />}
            >
              Reporte del día
            </Button>
            <Button
              variant="outline"
              onClick={() => onOpenReport('week')}
              icon={<CalendarRange className="h-4 w-4" />}
            >
              Reporte semanal
            </Button>
          </div>
        </Card>
      </section>

      {metrics.overdue > 0 && (
        <div className="flex items-center gap-2 rounded-2xl bg-[#fbe3e5] px-4 py-3 text-sm font-semibold text-[#b03a42]">
          <CalendarClock className="h-5 w-5 shrink-0" />
          Tienes {metrics.overdue} crédito{metrics.overdue === 1 ? '' : 's'} con pagos vencidos.
        </div>
      )}

      <section>
        <SectionTitle
          title="Próximos pagos"
          right={
            upcoming.length > 0 ? (
              <button type="button" onClick={onGoLoans} className="text-xs font-semibold text-electric">
                Ver todos
              </button>
            ) : undefined
          }
        />
        {upcoming.length === 0 ? (
          <Card className="text-center text-sm text-muted">
            No hay pagos pendientes. Crea un crédito para comenzar a cobrar.
          </Card>
        ) : (
          <div className="space-y-2">
            {upcoming.map(({ loan, client, due, status, remaining }) => {
              const isOverdue = status === 'VENCIDO' || due < Date.now();
              return (
                <button
                  key={loan.id}
                  type="button"
                  onClick={() => onOpenLoan(loan.id)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-outline/60 bg-white p-3 text-left shadow-card"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isOverdue ? 'bg-[#fbe3e5] text-danger' : 'bg-primarycontainer text-electric'
                    }`}
                  >
                    <CalendarClock className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-ink">
                        {client?.name ?? 'Cliente'}
                      </span>
                      <span className="text-xs font-bold text-ink">{formatMoney(remaining)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">Próximo: {formatDate(due)}</span>
                      {isOverdue && <Badge tone="danger">Vencido</Badge>}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <SectionTitle title="Actividad reciente" />
        {recentPayments.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Aún no hay cobros registrados"
            subtitle="Los abonos que registres aparecerán aquí."
          />
        ) : (
          <div className="space-y-2">
            {recentPayments.map((payment) => {
              const client = data.clients.find((c) => c.id === payment.clientId);
              return (
                <button
                  key={payment.id}
                  type="button"
                  onClick={() => onOpenLoan(payment.loanId)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-outline/60 bg-white p-3 text-left shadow-card"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {client?.name ?? 'Cliente'}
                    </span>
                    <span className="block text-xs text-muted">{formatDateTime(payment.paidAt)}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-success">
                    +{formatMoney(payment.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

const metricTones = {
  blue: 'bg-primarycontainer text-electric',
  turquoise: 'bg-secondarycontainer text-[#0E5B52]',
  gold: 'bg-[#f8ecd3] text-[#7a5a18]',
  green: 'bg-[#e2f5ee] text-success',
} as const;

function MetricCard({
  icon,
  label,
  value,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: keyof typeof metricTones;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="rounded-2xl border border-outline/60 bg-white p-3.5 text-left shadow-card transition-[transform,box-shadow] duration-150 ease-out active:scale-[0.97] disabled:cursor-default disabled:active:scale-100"
    >
      <span className={`mb-2 flex h-9 w-9 items-center justify-center rounded-xl ${metricTones[tone]}`}>
        {icon}
      </span>
      <p className="truncate text-lg font-bold text-ink">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </button>
  );
}

function QuickAction({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 rounded-2xl border border-outline/60 bg-white px-2 py-3 text-xs font-semibold text-ink shadow-card transition-[transform,border-color] duration-150 ease-out hover:border-electric active:scale-[0.97]"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primarycontainer text-electric">
        {icon}
      </span>
      {label}
    </button>
  );
}
