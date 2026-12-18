import type { AppSettings, Client, Loan, Payment } from '../types';
import { formatDateTime, formatMoney } from './format';
import { CobraNative, isNative, type PrinterDevice } from './native';

export type { PrinterDevice };

export async function scanPrinters(): Promise<PrinterDevice[]> {
  if (!isNative()) {
    throw new Error('La búsqueda de impresoras solo está disponible en la app Android');
  }
  const res = await CobraNative.scanPrinters();
  return Array.isArray(res.devices) ? res.devices : [];
}

export async function pairPrinter(address: string): Promise<void> {
  if (!isNative()) throw new Error('Solo disponible en la app Android');
  await CobraNative.pairPrinter({ address });
}

export async function connectPrinter(address: string): Promise<void> {
  if (!isNative()) throw new Error('Solo disponible en la app Android');
  await CobraNative.connectPrinter({ address });
}

export async function disconnectPrinter(): Promise<void> {
  if (!isNative()) return;
  try {
    await CobraNative.disconnectPrinter();
  } catch {
    // Sin conexión abierta.
  }
}

export async function printPrinterText(text: string, width: 58 | 80): Promise<void> {
  if (!isNative()) throw new Error('Solo disponible en la app Android');
  await CobraNative.printText({ text, width });
}

function center(text: string, width: number): string {
  const clean = text.length > width ? text.slice(0, width) : text;
  const pad = Math.max(0, Math.floor((width - clean.length) / 2));
  return `${' '.repeat(pad)}${clean}`;
}

function linePair(left: string, right: string, width: number): string {
  const space = Math.max(1, width - left.length - right.length);
  if (left.length + right.length >= width) {
    return `${left}\n${right.padStart(width)}`;
  }
  return `${left}${' '.repeat(space)}${right}`;
}

function rule(width: number): string {
  return '-'.repeat(width);
}

/** Arma el texto de un recibo de abono para impresora térmica de 58 mm u 80 mm. */
export function buildPaymentReceiptText(
  settings: AppSettings,
  client: Client | undefined,
  loan: Loan,
  payment: Payment,
  paidTotal: number,
): string {
  const width = settings.printerWidth === 80 ? 48 : 32;
  const remaining = Math.max(0, loan.total - paidTotal);
  const businessName = settings.businessName.trim() || 'COBRA PRO';
  const lines: string[] = [];

  lines.push(center(businessName.toUpperCase(), width));
  if (settings.businessAddress.trim()) {
    settings.businessAddress
      .trim()
      .split(/\n+/)
      .forEach((part) => lines.push(center(part, width)));
  }
  const contact = [settings.businessPhone.trim(), settings.businessWhatsapp.trim() ? `WhatsApp ${settings.businessWhatsapp.trim()}` : '']
    .filter(Boolean)
    .join(' · ');
  if (contact) lines.push(center(contact, width));
  lines.push(rule(width));
  lines.push(center('RECIBO DE PAGO', width));
  lines.push(rule(width));
  lines.push(`Fecha: ${formatDateTime(payment.paidAt)}`);
  lines.push(`Recibo: ${payment.id.slice(-8).toUpperCase()}`);
  lines.push(`Cliente: ${(client?.name ?? 'Cliente').slice(0, width)}`);
  lines.push(`Credito: ${loan.installments} pagos`);
  lines.push(rule(width));
  lines.push(linePair('Abono recibido:', formatMoney(payment.amount), width));
  lines.push(linePair('Forma de pago:', payment.method.charAt(0) + payment.method.slice(1).toLowerCase(), width));
  lines.push(linePair('Total pagado:', formatMoney(paidTotal), width));
  lines.push(linePair('Saldo pendiente:', formatMoney(remaining), width));
  lines.push(rule(width));
  if (remaining <= 0.01) {
    lines.push(center('*** CREDITO LIQUIDADO ***', width));
  } else {
    lines.push(center('Gracias por su pago', width));
  }
  if (payment.note.trim()) {
    lines.push(`Nota: ${payment.note.trim().slice(0, width * 2)}`);
  }
  lines.push('');
  lines.push(center('Cobra Pro', width));
  lines.push('');
  return lines.join('\n');
}

export async function printPaymentReceipt(
  settings: AppSettings,
  client: Client | undefined,
  loan: Loan,
  payment: Payment,
  paidTotal: number,
): Promise<void> {
  if (!isNative()) throw new Error('La impresión solo está disponible en la app Android');
  if (!settings.printerAddress) throw new Error('Primero vincula una impresora en Ajustes');
  try {
    await CobraNative.connectPrinter({ address: settings.printerAddress });
  } catch {
    // El plugin puede conservar la conexión abierta; se intenta imprimir igual.
  }
  const text = buildPaymentReceiptText(settings, client, loan, payment, paidTotal);
  await printPrinterText(text, settings.printerWidth === 80 ? 80 : 58);
}
