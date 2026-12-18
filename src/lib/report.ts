import * as XLSX from 'xlsx';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { AppData, Client, Loan, Payment } from '../types';
import { formatDate, formatDateTime, formatTime, parseDateInput, toDateInput } from './format';
import {
  buildSchedule,
  derivedStatus,
  frequencyLabel,
  frequencyPer,
  paidForLoan,
  type DerivedLoanStatus,
  type ScheduleItem,
} from './loan';
import { isNative } from './native';

export type ReportPeriod = 'day' | 'week' | 'month' | 'custom';

export interface ReportRange {
  start: number;
  end: number;
  /** Ej. "Semanal · 15 dic 2026 al 21 dic 2026" */
  label: string;
  /** Ej. "15/12/2026 al 21/12/2026" */
  shortLabel: string;
}

export function resolveReportRange(
  period: ReportPeriod,
  now: Date = new Date(),
  customStart?: string,
  customEnd?: string,
): ReportRange {
  if (period === 'day') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return {
      start: start.getTime(),
      end: end.getTime(),
      label: `Diario · ${formatDate(now.getTime())}`,
      shortLabel: formatDate(now.getTime()),
    };
  }

  if (period === 'week') {
    // Semana de lunes a domingo.
    const start = new Date(now);
    const offset = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - offset);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return {
      start: start.getTime(),
      end: end.getTime(),
      label: `Semanal · ${formatDate(start.getTime())} al ${formatDate(end.getTime())}`,
      shortLabel: `${formatDate(start.getTime())} al ${formatDate(end.getTime())}`,
    };
  }

  if (period === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const monthName = start.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    const label = monthName.charAt(0).toUpperCase() + monthName.slice(1);
    return {
      start: start.getTime(),
      end: end.getTime(),
      label: `Mensual · ${label}`,
      shortLabel: label,
    };
  }

  // Personalizado
  const startBase = new Date(parseDateInput(customStart || toDateInput(now)));
  startBase.setHours(0, 0, 0, 0);
  const endBase = new Date(parseDateInput(customEnd || toDateInput(now)));
  endBase.setHours(23, 59, 59, 999);

  if (endBase.getTime() < startBase.getTime()) {
    // Rango invertido: se usa solo el día inicial como vista previa.
    const sameEnd = new Date(startBase);
    sameEnd.setHours(23, 59, 59, 999);
    return {
      start: startBase.getTime(),
      end: sameEnd.getTime(),
      label: `Personalizado · ${formatDate(startBase.getTime())}`,
      shortLabel: formatDate(startBase.getTime()),
    };
  }
  return {
    start: startBase.getTime(),
    end: endBase.getTime(),
    label: `Personalizado · ${formatDate(startBase.getTime())} al ${formatDate(endBase.getTime())}`,
    shortLabel: `${formatDate(startBase.getTime())} al ${formatDate(endBase.getTime())}`,
  };
}

export interface ReportLoanRow {
  loan: Loan;
  clientName: string;
  clientPhone: string;
  clientAddress: string;
  client?: Client;
  paidAllTime: number;
  periodPaid: number;
  remaining: number;
  status: DerivedLoanStatus;
  paidCount: number;
  schedule: ScheduleItem[];
  nextDue: number | null;
}

export interface ReportPendingItem {
  clientName: string;
  clientPhone: string;
  loan: Loan;
  item: ScheduleItem;
  pending: number;
  remainingLoan: number;
}

export interface ReportSummary {
  range: ReportRange;
  payments: Payment[];
  totalCollectedPeriod: number;
  countPayments: number;
  totalOutstanding: number;
  totalActive: number;
  totalOverdue: number;
  totalSettled: number;
  totalPlaced: number;
  clientsCount: number;
  loanRows: ReportLoanRow[];
  pendingItems: ReportPendingItem[];
  totalPendingInstallments: number;
}

export function computeReportSummary(data: AppData, range: ReportRange): ReportSummary {
  const payments = data.payments
    .filter((p) => p.paidAt >= range.start && p.paidAt <= range.end)
    .sort((a, b) => a.paidAt - b.paidAt);

  const clientById = new Map(data.clients.map((c) => [c.id, c]));

  const loanRows: ReportLoanRow[] = data.loans
    .map((loan) => {
      const client = clientById.get(loan.clientId);
      const paidAllTime = paidForLoan(loan.id, data.payments);
      const periodPaid = round2(
        payments.filter((p) => p.loanId === loan.id).reduce((sum, p) => sum + p.amount, 0),
      );
      const remaining = Math.max(0, round2(loan.total - paidAllTime));
      const status = derivedStatus(loan, paidAllTime);
      const schedule = buildSchedule(loan, paidAllTime);
      const paidCount = schedule.filter((s) => s.status === 'PAGADO').length;
      const next = schedule.find((s) => s.status !== 'PAGADO');
      return {
        loan,
        clientName: client?.name ?? 'Cliente eliminado',
        clientPhone: client?.phone ?? '',
        clientAddress: client?.address ?? '',
        client,
        paidAllTime,
        periodPaid,
        remaining,
        status,
        paidCount,
        schedule,
        nextDue: next ? next.dueDate : null,
      };
    })
    .sort((a, b) => a.clientName.localeCompare(b.clientName, 'es'));

  let totalOutstanding = 0;
  let totalPlaced = 0;
  let totalActive = 0;
  let totalOverdue = 0;
  let totalSettled = 0;
  const pendingItems: ReportPendingItem[] = [];

  for (const row of loanRows) {
    totalPlaced += row.loan.principal;
    if (row.status === 'ACTIVO') totalActive += 1;
    if (row.status === 'VENCIDO') totalOverdue += 1;
    if (row.status === 'LIQUIDADO') totalSettled += 1;
    if (row.status !== 'CANCELADO') totalOutstanding += row.remaining;

    if (row.loan.status === 'CANCELADO') continue;
    for (const item of row.schedule) {
      if (item.status === 'PAGADO') continue;
      if (item.dueDate > range.end) continue;
      const pending = Math.max(0, round2(item.amount - item.paidAmount));
      if (pending <= 0.009) continue;
      pendingItems.push({
        clientName: row.clientName,
        clientPhone: row.clientPhone,
        loan: row.loan,
        item,
        pending,
        remainingLoan: row.remaining,
      });
    }
  }

  pendingItems.sort((a, b) => a.item.dueDate - b.item.dueDate);
  const totalPendingInstallments = round2(pendingItems.reduce((sum, p) => sum + p.pending, 0));

  return {
    range,
    payments,
    totalCollectedPeriod: round2(payments.reduce((sum, p) => sum + p.amount, 0)),
    countPayments: payments.length,
    totalOutstanding: round2(totalOutstanding),
    totalActive,
    totalOverdue,
    totalSettled,
    totalPlaced: round2(totalPlaced),
    clientsCount: data.clients.length,
    loanRows,
    pendingItems,
    totalPendingInstallments,
  };
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function methodLabel(method: Payment['method']): string {
  if (method === 'EFECTIVO') return 'Efectivo';
  if (method === 'TRANSFERENCIA') return 'Transferencia';
  return 'Otro';
}

function interestModeText(loan: Loan): string {
  const per = frequencyPer(loan.frequency);
  if (loan.interestMode === 'PER_THOUSAND') {
    return `Pago por cada $1,000 (${loan.ratePerThousand ?? 0} por ${per})`;
  }
  if (loan.interestMode === 'PERCENTAGE') {
    return `Porcentaje (${loan.percent ?? 0}% total)`;
  }
  return `Interés fijo (${loan.fixedInterest ?? loan.interestPerPeriod} por ${per})`;
}

function applyMoneyFormat(ws: XLSX.WorkSheet, addresses: string[]): void {
  for (const addr of addresses) {
    const cell = ws[addr];
    if (cell && typeof cell.v === 'number') cell.z = '"$"#,##0.00';
  }
}

function setWidths(ws: XLSX.WorkSheet, widths: number[]): void {
  ws['!cols'] = widths.map((wch) => ({ wch }));
}

export interface GeneratedReport {
  base64: string;
  filename: string;
  summary: ReportSummary;
}

/** Genera el archivo Excel (.xlsx) con 4 hojas: Resumen, Cobros, Préstamos y Pendientes. */
export function generateReportExcel(
  data: AppData,
  period: ReportPeriod,
  customStart?: string,
  customEnd?: string,
  now: Date = new Date(),
): GeneratedReport {
  const range = resolveReportRange(period, now, customStart, customEnd);
  const summary = computeReportSummary(data, range);
  const wb = XLSX.utils.book_new();

  // ---------- Hoja 1: Resumen ----------
  {
    const rows: (string | number)[][] = [];
    const moneyCells: string[] = [];
    const add = (row: (string | number)[], moneyCols: number[] = []) => {
      const r = rows.length;
      rows.push(row);
      for (const c of moneyCols) {
        moneyCells.push(XLSX.utils.encode_cell({ r, c }));
      }
      return r;
    };

    add(['REPORTE DE COBRANZA — COBRA PRO']);
    add(['Negocio / cobrador', data.settings.businessName.trim() || '—']);
    add(['Cobrador (usuario)', data.auth.username]);
    add(['Periodo', range.label]);
    add(['Desde', formatDateTime(range.start)]);
    add(['Hasta', formatDateTime(range.end)]);
    add(['Generado', formatDateTime(now.getTime())]);
    add([]);
    add(['RESUMEN DEL PERIODO']);
    add(['Total cobrado en el periodo', summary.totalCollectedPeriod], [1]);
    add(['Número de cobros', summary.countPayments]);
    add(['Capital colocado (histórico)', summary.totalPlaced], [1]);
    add(['Saldo pendiente total (cartera)', summary.totalOutstanding], [1]);
    add(['Cuotas pendientes hasta el periodo', summary.totalPendingInstallments], [1]);
    add(['Créditos activos', summary.totalActive]);
    add(['Créditos vencidos', summary.totalOverdue]);
    add(['Créditos liquidados', summary.totalSettled]);
    add(['Clientes registrados', summary.clientsCount]);
    add([]);
    add(['COBROS POR PRÉSTAMO']);
    add([
      'Cliente',
      'Teléfono',
      'Capital',
      'Total del crédito',
      'Cobrado en el periodo',
      'Abonado histórico',
      'Saldo pendiente',
      'Estado',
    ]);
    if (summary.loanRows.length === 0) {
      add(['Sin préstamos registrados']);
    } else {
      for (const row of summary.loanRows) {
        add(
          [
            row.clientName,
            row.clientPhone,
            row.loan.principal,
            row.loan.total,
            row.periodPaid,
            row.paidAllTime,
            row.remaining,
            row.status,
          ],
          [2, 3, 4, 5, 6],
        );
      }
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    applyMoneyFormat(ws, moneyCells);
    setWidths(ws, [38, 22, 14, 16, 20, 18, 18, 14]);
    XLSX.utils.book_append_sheet(wb, ws, 'Resumen');
  }

  // ---------- Hoja 2: Cobros del periodo ----------
  {
    const rows: (string | number)[][] = [];
    const moneyCells: string[] = [];
    const add = (row: (string | number)[], moneyCols: number[] = []) => {
      const r = rows.length;
      rows.push(row);
      for (const c of moneyCols) moneyCells.push(XLSX.utils.encode_cell({ r, c }));
    };

    add([
      'Fecha',
      'Hora',
      'Cliente',
      'Teléfono',
      'Capital del préstamo',
      'Total del préstamo',
      'Abono',
      'Método',
      'Nota',
    ]);
    if (summary.payments.length === 0) {
      add(['Sin cobros registrados en el periodo']);
    } else {
      for (const payment of summary.payments) {
        const client = data.clients.find((c) => c.id === payment.clientId);
        const loan = data.loans.find((l) => l.id === payment.loanId);
        add(
          [
            formatDate(payment.paidAt),
            formatTime(payment.paidAt),
            client?.name ?? 'Cliente eliminado',
            client?.phone ?? '',
            loan?.principal ?? 0,
            loan?.total ?? 0,
            payment.amount,
            methodLabel(payment.method),
            payment.note || '',
          ],
          [4, 5, 6],
        );
      }
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    applyMoneyFormat(ws, moneyCells);
    setWidths(ws, [14, 10, 28, 14, 18, 18, 14, 14, 34]);
    XLSX.utils.book_append_sheet(wb, ws, 'Cobros');
  }

  // ---------- Hoja 3: Préstamos ----------
  {
    const rows: (string | number)[][] = [];
    const moneyCells: string[] = [];
    const add = (row: (string | number)[], moneyCols: number[] = []) => {
      const r = rows.length;
      rows.push(row);
      for (const c of moneyCols) moneyCells.push(XLSX.utils.encode_cell({ r, c }));
    };

    add([
      'Cliente',
      'Teléfono',
      'Dirección',
      'Capital',
      'Frecuencia',
      'Modalidad de interés',
      'Tasa / interés por periodo',
      'Total a pagar',
      'Cobrado en el periodo',
      'Abonado histórico',
      'Saldo pendiente',
      'Cuotas pagadas',
      'Total de cuotas',
      'Próximo pago',
      'Estado',
    ]);
    if (summary.loanRows.length === 0) {
      add(['Sin préstamos registrados']);
    } else {
      for (const row of summary.loanRows) {
        add(
          [
            row.clientName,
            row.clientPhone,
            row.clientAddress,
            row.loan.principal,
            frequencyLabel(row.loan.frequency),
            interestModeText(row.loan),
            row.loan.interestPerPeriod,
            row.loan.total,
            row.periodPaid,
            row.paidAllTime,
            row.remaining,
            row.paidCount,
            row.loan.installments,
            row.nextDue ? formatDate(row.nextDue) : 'Liquidado',
            row.status,
          ],
          [3, 6, 7, 8, 9, 10],
        );
      }
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    applyMoneyFormat(ws, moneyCells);
    setWidths(ws, [28, 14, 30, 14, 12, 30, 18, 16, 18, 18, 18, 14, 14, 16, 14]);
    XLSX.utils.book_append_sheet(wb, ws, 'Préstamos');
  }

  // ---------- Hoja 4: Pendientes hasta el periodo ----------
  {
    const rows: (string | number)[][] = [];
    const moneyCells: string[] = [];
    const add = (row: (string | number)[], moneyCols: number[] = []) => {
      const r = rows.length;
      rows.push(row);
      for (const c of moneyCols) moneyCells.push(XLSX.utils.encode_cell({ r, c }));
    };

    add([
      'Cliente',
      'Teléfono',
      'Fecha de la cuota',
      'Cuota',
      'Monto de la cuota',
      'Pagado',
      'Pendiente',
      'Estado',
      'Total del préstamo',
      'Saldo pendiente del préstamo',
    ]);
    if (summary.pendingItems.length === 0) {
      add(['Sin cuotas pendientes hasta el periodo']);
    } else {
      for (const p of summary.pendingItems) {
        add(
          [
            p.clientName,
            p.clientPhone,
            formatDate(p.item.dueDate),
            `${p.item.number} de ${p.loan.installments}`,
            p.item.amount,
            p.item.paidAmount,
            p.pending,
            p.item.status,
            p.loan.total,
            p.remainingLoan,
          ],
          [4, 5, 6, 8, 9],
        );
      }
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    applyMoneyFormat(ws, moneyCells);
    setWidths(ws, [28, 14, 16, 14, 16, 14, 14, 14, 18, 24]);
    XLSX.utils.book_append_sheet(wb, ws, 'Pendientes');
  }

  const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string;
  const sameDay = toDateInput(range.start) === toDateInput(range.end);
  const filename = sameDay
    ? `Reporte_CobraPro_${toDateInput(range.start)}.xlsx`
    : `Reporte_CobraPro_${toDateInput(range.start)}_${toDateInput(range.end)}.xlsx`;

  return { base64, filename, summary };
}

/**
 * Comparte el archivo Excel:
 * - En Android/iOS abre el menú para enviarlo por WhatsApp, correo, Drive, etc.
 * - En navegador lo descarga.
 */
export async function exportReportFile(
  base64: string,
  filename: string,
  text: string,
): Promise<'shared' | 'downloaded'> {
  if (isNative()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: 'Reporte Cobra Pro',
      text,
      files: [written.uri],
      dialogTitle: 'Enviar reporte de cobranza',
    });
    return 'shared';
  }

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
