import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  MessageCircle,
  Send,
  type LucideIcon,
} from 'lucide-react';
import type { Client } from '../types';
import { formatDate, formatMoney } from '../lib/format';
import { buildSchedule, frequencyPer, paidForLoan } from '../lib/loan';
import { detectWhatsApp, sendWhatsApp, type WhatsAppDetection } from '../lib/whatsapp';
import { useApp } from '../store/AppContext';
import { Badge, Button, Field, Modal, Textarea, cn } from './ui';

type TemplateId = 'seguimiento' | 'recordatorio' | 'abono' | 'atraso';

interface Template {
  id: TemplateId;
  label: string;
  icon: LucideIcon;
  text: string;
}

export function WhatsAppDialog({
  open,
  client,
  onClose,
}: {
  open: boolean;
  client: Client;
  onClose: () => void;
}) {
  const { data, toast } = useApp();
  const [detection, setDetection] = useState<WhatsAppDetection | null>(null);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [preferBusiness, setPreferBusiness] = useState(false);
  const [templateId, setTemplateId] = useState<TemplateId>('seguimiento');

  const templates = useMemo<Template[]>(() => {
    const firstName = client.name.trim().split(/\s+/)[0] || 'cliente';
    const settings = data.settings;
    const business = settings.businessName.trim();
    const signatureParts = [
      business,
      settings.businessWhatsapp.trim() ? `WhatsApp ${settings.businessWhatsapp.trim()}` : '',
    ].filter(Boolean);
    const signature = signatureParts.length ? `\n\n— ${signatureParts.join(' · ')}` : '';
    const saludo = business
      ? `Hola ${firstName}, le saluda su cobrador de ${business}.`
      : `Hola ${firstName}, le saluda su cobrador.`;

    const clientLoans = data.loans
      .filter((l) => l.clientId === client.id && l.status !== 'CANCELADO')
      .sort((a, b) => b.createdAt - a.createdAt);
    const paidOf = (loanId: string) => paidForLoan(loanId, data.payments);
    const activeLoan =
      clientLoans.find((l) => paidOf(l.id) < l.total - 0.01) ?? clientLoans[0];
    const paid = activeLoan ? paidOf(activeLoan.id) : 0;
    const remaining = activeLoan ? Math.max(0, activeLoan.total - paid) : 0;
    const schedule = activeLoan ? buildSchedule(activeLoan, paid) : [];
    const now = Date.now();
    const nextPending = schedule.find((s) => s.status !== 'PAGADO');
    const overdue = schedule.find((s) => s.status === 'VENCIDO') ?? (nextPending && nextPending.dueDate < now ? nextPending : undefined);
    const per = activeLoan ? frequencyPer(activeLoan.frequency) : 'pago';

    const clientPayments = data.payments
      .filter((p) => p.clientId === client.id)
      .sort((a, b) => b.paidAt - a.paidAt);
    const latestPayment = clientPayments[0];
    const latestLoan = latestPayment
      ? data.loans.find((l) => l.id === latestPayment.loanId)
      : activeLoan;
    const latestLoanRemaining = latestLoan
      ? Math.max(0, latestLoan.total - paidOf(latestLoan.id))
      : 0;

    const seguimiento = `${saludo} Me comunico con usted para dar seguimiento a su crédito.${signature}`;

    const recordatorio = activeLoan
      ? `Hola ${firstName}, le recordamos su próximo pago de ${formatMoney(
          nextPending?.amount ?? activeLoan.installmentAmount,
        )} por ${per}${
          nextPending ? ` con vencimiento el ${formatDate(nextPending.dueDate)}` : ''
        }. Saldo pendiente: ${formatMoney(remaining)}.${signature}`
      : seguimiento;

    const abono = latestPayment
      ? `Hola ${firstName}, confirmamos que recibimos su pago de ${formatMoney(
          latestPayment.amount,
        )} el ${formatDate(latestPayment.paidAt)}. ${
          latestLoanRemaining <= 0.01
            ? '¡Su crédito quedó liquidado! Muchas gracias.'
            : `Saldo pendiente: ${formatMoney(latestLoanRemaining)}.`
        }${signature}`
      : `Hola ${firstName}, gracias por su pago. En cuanto se registre le confirmaremos su saldo.${signature}`;

    const atraso = overdue
      ? `Hola ${firstName}, le recordamos que su pago de ${formatMoney(
          overdue.amount,
        )} con vencimiento el ${formatDate(overdue.dueDate)} está vencido. ${
          activeLoan ? `Saldo pendiente: ${formatMoney(remaining)}. ` : ''
        }Le pedimos regularizar su pago a la brevedad.${signature}`
      : `Hola ${firstName}, le recordamos revisar su saldo pendiente${
          activeLoan ? ` de ${formatMoney(remaining)}` : ''
        } para evitar atrasos.${signature}`;

    return [
      { id: 'seguimiento', label: 'Seguimiento', icon: MessageCircle, text: seguimiento },
      { id: 'recordatorio', label: 'Recordatorio', icon: BellRing, text: recordatorio },
      { id: 'abono', label: 'Pago recibido', icon: CheckCircle2, text: abono },
      { id: 'atraso', label: 'Atraso', icon: AlertTriangle, text: atraso },
    ];
  }, [client.id, client.name, data.loans, data.payments, data.settings]);

  const [message, setMessage] = useState(templates[0]?.text ?? '');

  useEffect(() => {
    if (!open) return;
    setTemplateId('seguimiento');
    setMessage(templates[0]?.text ?? '');
    setPreferBusiness(false);
    setDetection(null);
    let active = true;
    setChecking(true);
    detectWhatsApp()
      .then((res) => {
        if (active) setDetection(res);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
    // Solo al abrir el diálogo o cambiar de cliente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, client.id]);

  function applyTemplate(id: TemplateId) {
    setTemplateId(id);
    const template = templates.find((t) => t.id === id);
    if (template) setMessage(template.text);
  }

  async function handleSend() {
    if (!message.trim()) {
      toast('Escribe el mensaje para el cliente', 'error');
      return;
    }
    setSending(true);
    try {
      const result = await sendWhatsApp(client.phone, message.trim(), preferBusiness);
      if (result.channel === 'app') toast('Abriendo WhatsApp…', 'success');
      else if (result.channel === 'business') toast('Abriendo WhatsApp Business…', 'success');
      else toast('Abriendo WhatsApp Web…', 'success');
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo abrir WhatsApp', 'error');
    } finally {
      setSending(false);
    }
  }

  let statusBadge;
  if (checking) {
    statusBadge = <Badge tone="neutral">Revisando WhatsApp instalado…</Badge>;
  } else if (!detection || !detection.supported) {
    statusBadge = <Badge tone="info">Se abrirá WhatsApp Web en el navegador</Badge>;
  } else if (detection.whatsapp && detection.business) {
    statusBadge = <Badge tone="success">WhatsApp y WhatsApp Business detectados</Badge>;
  } else if (detection.whatsapp) {
    statusBadge = <Badge tone="success">WhatsApp detectado en el teléfono</Badge>;
  } else if (detection.business) {
    statusBadge = <Badge tone="success">WhatsApp Business detectado</Badge>;
  } else {
    statusBadge = <Badge tone="warning">Sin WhatsApp instalado: se abrirá WhatsApp Web</Badge>;
  }

  return (
    <Modal
      open={open}
      title="Enviar WhatsApp"
      subtitle={client.name}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <Button variant="outline" full onClick={onClose}>
            Cancelar
          </Button>
          <Button
            full
            onClick={handleSend}
            loading={sending}
            icon={<Send className="h-4 w-4" />}
            disabled={checking}
          >
            Enviar
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {statusBadge}
          {detection?.supported && detection.business && (
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
              <input
                type="checkbox"
                checked={preferBusiness}
                onChange={(e) => setPreferBusiness(e.target.checked)}
                className="h-4 w-4 rounded border-outline accent-electric"
              />
              Usar WhatsApp Business
            </label>
          )}
        </div>

        <div className="rounded-xl bg-surfacevar px-3 py-2 text-sm text-muted">
          Número: <span className="font-semibold text-ink">{client.phone || 'Sin teléfono'}</span>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-semibold text-ink">Plantilla</p>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {templates.map((template) => {
              const Icon = template.icon;
              const active = templateId === template.id;
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => applyTemplate(template.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-[transform,background-color,color,border-color] duration-150 ease-out active:scale-95',
                    active
                      ? 'border-electric bg-primarycontainer text-deepblue'
                      : 'border-outline bg-white text-muted hover:text-ink',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {template.label}
                </button>
              );
            })}
          </div>
        </div>

        <Field label="Mensaje">
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} />
        </Field>
      </div>
    </Modal>
  );
}
