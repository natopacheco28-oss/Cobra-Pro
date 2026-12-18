import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { AppData, Client, CollectionRoute, Loan, Payment } from '../types';
import { APP_SCHEMA } from './constants';
import { toDateInput } from './format';
import { isNative } from './native';

/** Datos que se transfieren al vender o traspasar la cartera. */
export interface PortfolioData {
  clients: Client[];
  loans: Loan[];
  payments: Payment[];
  routes: CollectionRoute[];
}

export interface PortfolioFile {
  app: 'CobraPro';
  kind: 'portfolio';
  schema: number;
  exportedAt: number;
  summary: {
    clients: number;
    loans: number;
    payments: number;
    routes: number;
  };
  data: PortfolioData;
}

export interface PortfolioMergeResult {
  data: AppData;
  added: {
    clients: number;
    loans: number;
    payments: number;
    routes: number;
  };
  skipped: number;
}

export function buildPortfolioFile(data: AppData): PortfolioFile {
  // La cartera no incluye auth ni settings del cobrador.
  const portfolio: PortfolioData = {
    clients: data.clients,
    loans: data.loans,
    payments: data.payments,
    routes: data.routes,
  };
  return {
    app: 'CobraPro',
    kind: 'portfolio',
    schema: APP_SCHEMA,
    exportedAt: Date.now(),
    summary: {
      clients: portfolio.clients.length,
      loans: portfolio.loans.length,
      payments: portfolio.payments.length,
      routes: portfolio.routes.length,
    },
    data: portfolio,
  };
}

export function serializePortfolio(data: AppData): string {
  return JSON.stringify(buildPortfolioFile(data), null, 2);
}

export function parsePortfolioFile(text: string): PortfolioData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo de cartera está dañado o no es un JSON válido');
  }
  const file = parsed as Partial<PortfolioFile>;
  if (!file || file.app !== 'CobraPro' || file.kind !== 'portfolio' || !file.data) {
    throw new Error('El archivo no es un respaldo de cartera de Cobra Pro');
  }
  const raw = file.data as Partial<PortfolioData>;
  if (!Array.isArray(raw.clients) || !Array.isArray(raw.loans) || !Array.isArray(raw.payments)) {
    throw new Error('El respaldo de cartera no contiene los datos esperados');
  }
  return {
    clients: raw.clients.filter((c): c is Client => !!c && typeof c === 'object' && !!c.id),
    loans: raw.loans.filter((l): l is Loan => !!l && typeof l === 'object' && !!l.id),
    payments: raw.payments.filter((p): p is Payment => !!p && typeof p === 'object' && !!p.id),
    routes: Array.isArray(raw.routes) ? raw.routes.filter((r): r is CollectionRoute => !!r && typeof r === 'object' && !!r.id) : [],
  };
}

/**
 * Agrega los datos del archivo a la cartera actual sin duplicar registros.
 * No cambia el usuario, la contraseña ni la configuración del cobrador.
 */
export function mergePortfolio(current: AppData, incoming: PortfolioData): PortfolioMergeResult {
  const currentClientIds = new Set(current.clients.map((c) => c.id));
  const addedClients: Client[] = [];
  for (const client of incoming.clients) {
    if (currentClientIds.has(client.id)) continue;
    currentClientIds.add(client.id);
    addedClients.push(client);
  }
  const clients = [...current.clients, ...addedClients];

  const currentLoanIds = new Set(current.loans.map((l) => l.id));
  const addedLoans: Loan[] = [];
  for (const loan of incoming.loans) {
    if (currentLoanIds.has(loan.id) || !currentClientIds.has(loan.clientId)) continue;
    currentLoanIds.add(loan.id);
    addedLoans.push(loan);
  }
  const loans = [...current.loans, ...addedLoans];

  const currentPaymentIds = new Set(current.payments.map((p) => p.id));
  const addedPayments: Payment[] = [];
  for (const payment of incoming.payments) {
    if (currentPaymentIds.has(payment.id) || !currentLoanIds.has(payment.loanId)) continue;
    currentPaymentIds.add(payment.id);
    addedPayments.push(payment);
  }
  const payments = [...current.payments, ...addedPayments];

  const currentRouteIds = new Set(current.routes.map((r) => r.id));
  const addedRoutes: CollectionRoute[] = [];
  for (const route of incoming.routes) {
    if (currentRouteIds.has(route.id)) continue;
    currentRouteIds.add(route.id);
    addedRoutes.push(route);
  }
  const routes = [...current.routes, ...addedRoutes];

  const added = {
    clients: addedClients.length,
    loans: addedLoans.length,
    payments: addedPayments.length,
    routes: addedRoutes.length,
  };
  const skipped =
    incoming.clients.length -
    added.clients +
    (incoming.loans.length - added.loans) +
    (incoming.payments.length - added.payments) +
    (incoming.routes.length - added.routes);

  return {
    data: { ...current, clients, loans, payments, routes },
    added,
    skipped,
  };
}

/**
 * Comparte el respaldo de cartera:
 * - En Android abre el menú para guardarlo en WhatsApp, Drive, correo, etc.
 * - En navegador lo descarga como archivo JSON.
 */
export async function exportPortfolioFile(data: AppData): Promise<'shared' | 'downloaded'> {
  const content = serializePortfolio(data);
  const filename = `Cartera_CobraPro_${toDateInput(new Date())}.json`;

  if (isNative()) {
    const base64 = btoa(unescape(encodeURIComponent(content)));
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: 'Cartera Cobra Pro',
      text: 'Respaldo de cartera de Cobra Pro. Restáuralo en Ajustes → Cartera.',
      files: [written.uri],
      dialogTitle: 'Compartir cartera',
    });
    return 'shared';
  }

  const blob = new Blob([content], { type: 'application/json' });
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
