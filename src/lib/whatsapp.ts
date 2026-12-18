import { digitsOnly } from './format';
import { CobraNative, isNative, openExternalUrl } from './native';

export interface WhatsAppDetection {
  /** true si se pudo revisar el dispositivo; false en navegador web. */
  supported: boolean;
  whatsapp: boolean;
  business: boolean;
}

/** Convierte el teléfono capturado a formato internacional de México (52 + 10 dígitos). */
export function normalizePhone(raw: string): string {
  let digits = digitsOnly(raw);
  if (!digits) return '';
  if (digits.length === 10) digits = `52${digits}`;
  if (digits.startsWith('044') || digits.startsWith('045')) {
    digits = `52${digits.slice(3)}`;
  }
  return digits;
}

export function prettyPhone(raw: string): string {
  const digits = digitsOnly(raw);
  if (digits.length === 10) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  if (digits.length === 12 && digits.startsWith('52')) {
    return `+52 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  return raw.trim();
}

export async function detectWhatsApp(): Promise<WhatsAppDetection> {
  if (!isNative()) {
    return { supported: false, whatsapp: false, business: false };
  }
  try {
    const res = await CobraNative.whatsappStatus();
    return { supported: true, whatsapp: !!res.whatsapp, business: !!res.business };
  } catch {
    return { supported: false, whatsapp: false, business: false };
  }
}

export interface SendWhatsAppResult {
  channel: 'app' | 'business' | 'web';
  url: string;
}

/**
 * Envía un mensaje de WhatsApp:
 * 1) Si el teléfono tiene WhatsApp o WhatsApp Business instalado, abre esa app.
 * 2) Si no hay ninguna instalada, abre WhatsApp Web en el navegador.
 */
export async function sendWhatsApp(
  phoneRaw: string,
  text: string,
  preferBusiness = false,
): Promise<SendWhatsAppResult> {
  const phone = normalizePhone(phoneRaw);
  if (!phone) throw new Error('El cliente no tiene un número de teléfono válido');

  const webUrl = `https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;

  if (isNative()) {
    try {
      const res = await CobraNative.openWhatsApp({ phone, text, preferBusiness });
      if (res.opened && res.method !== 'none') {
        return { channel: res.method === 'web' ? 'web' : res.method, url: webUrl };
      }
    } catch {
      // Continúa con WhatsApp Web como alternativa.
    }
    await openExternalUrl(webUrl);
    return { channel: 'web', url: webUrl };
  }

  // En navegador: primero intenta WhatsApp Web en una pestaña nueva.
  const win = window.open(webUrl, '_blank', 'noopener,noreferrer');
  if (!win) {
    // Si el navegador bloqueó la ventana, abre en la misma pestaña.
    window.location.href = webUrl;
  }
  return { channel: 'web', url: webUrl };
}
