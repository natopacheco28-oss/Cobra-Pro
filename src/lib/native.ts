import { Capacitor, registerPlugin } from '@capacitor/core';

export interface WhatsAppStatusResult {
  whatsapp: boolean;
  business: boolean;
}

export interface OpenWhatsAppResult {
  opened: boolean;
  method: 'app' | 'business' | 'web' | 'none';
}

export interface PrinterDevice {
  name: string;
  address: string;
  bonded: boolean;
}

export interface CobraNativePlugin {
  whatsappStatus(): Promise<WhatsAppStatusResult>;
  openWhatsApp(options: { phone: string; text: string; preferBusiness?: boolean }): Promise<OpenWhatsAppResult>;
  openExternal(options: { url: string }): Promise<void>;
  openMaps(options: { lat: number; lng: number; label?: string }): Promise<void>;
  scanPrinters(): Promise<{ devices: PrinterDevice[] }>;
  pairPrinter(options: { address: string }): Promise<{ started: boolean }>;
  connectPrinter(options: { address: string }): Promise<{ connected: boolean }>;
  disconnectPrinter(): Promise<void>;
  printText(options: { text: string; width: number }): Promise<void>;
}

export const CobraNative = registerPlugin<CobraNativePlugin>('CobraNative');

export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/** Abre una URL o esquema externo (Google Maps, WhatsApp Web, tel:, etc.). */
export async function openExternalUrl(url: string): Promise<void> {
  if (isNative()) {
    try {
      await CobraNative.openExternal({ url });
      return;
    } catch {
      // Si falla el plugin nativo, intenta con el navegador del WebView.
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
