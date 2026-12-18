import type { Frequency, Loan, LoanDraft } from '../types';

export interface LoanCalculation {
  interestPerPeriod: number;
  totalInterest: number;
  total: number;
  installmentAmount: number;
  equivalentPerThousand: number;
}

/**
 * Calcula el crédito según la forma de interés elegida.
 *
 * - PER_THOUSAND: el monto por cada $1,000 es el PAGO de cada periodo (incluye capital
 *   e interés). Ej.: $1,000 a 24 días cobrando $50 diarios por cada $1,000 → paga $50 al
 *   día, total $1,200 e interés $200.
 * - PERCENTAGE: el porcentaje es el interés total sobre el capital. Ej.: 20% de $10,000
 *   = $2,000 de interés; total $12,000.
 * - FIXED_PER_PERIOD: el interés fijo se suma al capital y se reparte entre los pagos.
 */
export function calculateLoan(input: {
  principal: number;
  frequency: Frequency;
  interestMode: 'PER_THOUSAND' | 'PERCENTAGE' | 'FIXED_PER_PERIOD';
  ratePerThousand?: number;
  percent?: number;
  fixedInterest?: number;
  installments: number;
}): LoanCalculation {
  const principal = Math.max(0, input.principal || 0);
  const installments = Math.max(1, Math.floor(input.installments || 1));

  if (input.interestMode === 'PER_THOUSAND') {
    const rate = Math.max(0, input.ratePerThousand || 0);
    const paymentPerPeriod = round2((principal / 1000) * rate);
    const total = round2(paymentPerPeriod * installments);
    const totalInterest = round2(Math.max(0, total - principal));
    return {
      interestPerPeriod: round2(totalInterest / installments),
      totalInterest,
      total,
      installmentAmount: paymentPerPeriod,
      equivalentPerThousand: rate,
    };
  }

  if (input.interestMode === 'PERCENTAGE') {
    const percent = Math.max(0, input.percent || 0);
    const totalInterest = round2((principal * percent) / 100);
    const total = round2(principal + totalInterest);
    return {
      interestPerPeriod: round2(totalInterest / installments),
      totalInterest,
      total,
      installmentAmount: round2(total / installments),
      equivalentPerThousand: round2(percent * 10),
    };
  }

  const interestPerPeriod = round2(Math.max(0, input.fixedInterest || 0));
  const totalInterest = round2(interestPerPeriod * installments);
  const total = round2(principal + totalInterest);
  const installmentAmount = round2(total / installments);
  const equivalentPerThousand = principal > 0 ? round2((interestPerPeriod / principal) * 1000) : 0;

  return {
    interestPerPeriod,
    totalInterest,
    total,
    installmentAmount,
    equivalentPerThousand,
  };
}

export function buildLoan(draft: LoanDraft): Loan {
  const calc = calculateLoan(draft);
  return {
    id: `loan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    clientId: draft.clientId,
    principal: round2(draft.principal),
    frequency: draft.frequency,
    interestMode: draft.interestMode,
    ratePerThousand: draft.interestMode === 'PER_THOUSAND' ? draft.ratePerThousand : undefined,
    percent: draft.interestMode === 'PERCENTAGE' ? draft.percent : undefined,
    fixedInterest: draft.interestMode === 'FIXED_PER_PERIOD' ? draft.fixedInterest : undefined,
    interestPerPeriod: calc.interestPerPeriod,
    installments: Math.max(1, Math.floor(draft.installments)),
    installmentAmount: calc.installmentAmount,
    totalInterest: calc.totalInterest,
    total: calc.total,
    startDate: draft.startDate,
    status: 'ACTIVO',
    notes: draft.notes.trim(),
    createdAt: Date.now(),
  };
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function addPeriods(date: Date, frequency: Frequency, count: number): Date {
  const d = new Date(date.getTime());
  switch (frequency) {
    case 'DIARIO':
      d.setDate(d.getDate() + count);
      break;
    case 'SEMANAL':
      d.setDate(d.getDate() + 7 * count);
      break;
    case 'QUINCENAL':
      d.setDate(d.getDate() + 15 * count);
      break;
    case 'MENSUAL':
      d.setMonth(d.getMonth() + count);
      break;
  }
  return d;
}

export function frequencyPer(frequency: Frequency): string {
  switch (frequency) {
    case 'DIARIO':
      return 'día';
    case 'SEMANAL':
      return 'semana';
    case 'QUINCENAL':
      return 'quincena';
    case 'MENSUAL':
      return 'mes';
  }
}

export function frequencyLabel(frequency: Frequency): string {
  switch (frequency) {
    case 'DIARIO':
      return 'Diario';
    case 'SEMANAL':
      return 'Semanal';
    case 'QUINCENAL':
      return 'Quincenal';
    case 'MENSUAL':
      return 'Mensual';
  }
}

export interface ScheduleItem {
  number: number;
  dueDate: number;
  amount: number;
  paidAmount: number;
  status: 'PAGADO' | 'PARCIAL' | 'PENDIENTE' | 'VENCIDO';
}

/** Genera el calendario de pagos y marca cada cuota según lo abonado. */
export function buildSchedule(loan: Loan, paidTotal: number): ScheduleItem[] {
  const items: ScheduleItem[] = [];
  const base = new Date(loan.startDate);
  let remainingPaid = round2(paidTotal);
  let accumulated = 0;
  const now = Date.now();

  for (let i = 1; i <= loan.installments; i += 1) {
    const dueDate = addPeriods(base, loan.frequency, i).getTime();
    // La última cuota absorbe el redondeo para que la suma sea exactamente el total.
    const isLast = i === loan.installments;
    const rawAmount = isLast
      ? round2(loan.total - loan.installmentAmount * (loan.installments - 1))
      : loan.installmentAmount;
    const amount = Math.max(0, rawAmount);
    const paidAmount = Math.min(amount, Math.max(0, remainingPaid));
    remainingPaid = round2(remainingPaid - paidAmount);
    accumulated += paidAmount;

    let status: ScheduleItem['status'];
    if (paidAmount >= amount - 0.01) status = 'PAGADO';
    else if (paidAmount > 0.009) status = 'PARCIAL';
    else if (dueDate < now) status = 'VENCIDO';
    else status = 'PENDIENTE';

    items.push({ number: i, dueDate, amount, paidAmount: round2(paidAmount), status });
    if (accumulated >= loan.total - 0.01) {
      // Las cuotas siguientes quedan pendientes con su fecha estimada.
    }
  }
  return items;
}

export function paidForLoan(loanId: string, payments: { loanId: string; amount: number }[]): number {
  return round2(
    payments.filter((p) => p.loanId === loanId).reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
  );
}

export type DerivedLoanStatus = 'ACTIVO' | 'VENCIDO' | 'LIQUIDADO' | 'CANCELADO';

export function derivedStatus(loan: Loan, paidTotal: number): DerivedLoanStatus {
  if (loan.status === 'CANCELADO') return 'CANCELADO';
  if (loan.status === 'LIQUIDADO' || paidTotal >= loan.total - 0.01) return 'LIQUIDADO';
  const schedule = buildSchedule(loan, paidTotal);
  return schedule.some((s) => s.status === 'VENCIDO') ? 'VENCIDO' : 'ACTIVO';
}

export function nextDueDate(loan: Loan, paidTotal: number): number | null {
  const schedule = buildSchedule(loan, paidTotal);
  const next = schedule.find((s) => s.status !== 'PAGADO');
  return next ? next.dueDate : null;
}

export function paidInstallments(loan: Loan, paidTotal: number): number {
  return buildSchedule(loan, paidTotal).filter((s) => s.status === 'PAGADO').length;
}

export type PaymentColor = 'red' | 'orange' | 'green';

/**
 * Color del círculo de estado de pago alrededor del perfil del cliente.
 * - rojo: atraso o sin pagos registrados
 * - naranja: pago pendiente y aún no vencido
 * - verde: al día
 */
export function loanPaymentColor(loan: Loan, paidTotal: number): PaymentColor {
  const status = derivedStatus(loan, paidTotal);
  if (status === 'VENCIDO') return 'red';
  if (status === 'LIQUIDADO') return 'green';
  if (paidTotal <= 0.01) return 'red';
  const schedule = buildSchedule(loan, paidTotal);
  if (schedule.some((s) => s.status === 'VENCIDO' || s.status === 'PARCIAL')) return 'orange';
  const nextPending = schedule.find((s) => s.status !== 'PAGADO');
  if (nextPending) return 'orange';
  return 'green';
}

export function clientPaymentColor(
  clientId: string,
  loans: Loan[],
  payments: { loanId: string; amount: number }[],
): PaymentColor {
  const clientLoans = loans.filter((l) => l.clientId === clientId);
  if (clientLoans.length === 0) return 'green';
  let worst: PaymentColor = 'green';
  for (const loan of clientLoans) {
    const paid = paidForLoan(loan.id, payments);
    const color = loanPaymentColor(loan, paid);
    if (color === 'red') return 'red';
    if (color === 'orange') worst = 'orange';
  }
  return worst;
}
