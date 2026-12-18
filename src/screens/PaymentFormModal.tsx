import { useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import type { Loan, PaymentMethod } from '../types';
import { useApp } from '../store/AppContext';
import { PAYMENT_METHODS } from '../lib/constants';
import { formatMoney, parseDateInput, toDateInput } from '../lib/format';
import { paidForLoan } from '../lib/loan';
import { isNative } from '../lib/native';
import { printPaymentReceipt } from '../lib/printer';
import { Button, Field, Input, Modal, Select, Textarea } from '../components/ui';

const methodLabels: Record<PaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  OTRO: 'Otro',
};

export function PaymentFormModal({
  loans,
  initialLoanId,
  suggestedAmount,
  onClose,
  onSaved,
}: {
  loans: Loan[];
  initialLoanId?: string;
  suggestedAmount?: number;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { data, addPayment, toast } = useApp();
  const selectable = loans.filter((l) => l.status !== 'CANCELADO');
  const [loanId, setLoanId] = useState(initialLoanId || selectable[0]?.id || '');
  const [amount, setAmount] = useState(
    suggestedAmount && suggestedAmount > 0 ? suggestedAmount.toFixed(2) : '',
  );
  const [method, setMethod] = useState<PaymentMethod>('EFECTIVO');
  const [note, setNote] = useState('');
  const [paidDate, setPaidDate] = useState(toDateInput());
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  const loan = selectable.find((l) => l.id === loanId);
  const client = loan ? data.clients.find((c) => c.id === loan.clientId) : undefined;
  const paid = loan ? paidForLoan(loan.id, data.payments) : 0;
  const remaining = loan ? Math.max(0, loan.total - paid) : 0;

  const amountNum = Number(amount.replace(',', '.'));
  const amountError =
    tried && (!Number.isFinite(amountNum) || amountNum <= 0) ? 'Ingresa un importe mayor a 0' : undefined;
  const loanError = tried && !loanId ? 'Selecciona un crédito' : undefined;

  const quickAmounts = useMemo(() => {
    if (!loan) return [];
    const values = new Set<number>();
    if (loan.installmentAmount > 0) values.add(loan.installmentAmount);
    if (remaining > 0) values.add(remaining);
    return Array.from(values).slice(0, 2);
  }, [loan, remaining]);

  async function handleSave() {
    setTried(true);
    if (!loan || !Number.isFinite(amountNum) || amountNum <= 0) {
      toast('Revisa el crédito y el importe del abono', 'error');
      return;
    }
    setSaving(true);
    try {
      const payment = await addPayment({
        loanId: loan.id,
        amount: amountNum,
        method,
        note,
        paidAt: parseDateInput(paidDate),
      });
      let toastMessage = 'Abono registrado';
      if (isNative() && data.settings.printerAddress) {
        try {
          await printPaymentReceipt(data.settings, client, loan, payment, paid + payment.amount);
          toastMessage = 'Abono registrado y recibo impreso';
        } catch {
          toastMessage = 'Abono registrado. No se pudo imprimir el recibo';
        }
      }
      toast(toastMessage, 'success');
      onSaved?.();
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo registrar el abono', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title="Registrar abono"
      subtitle="Pago recibido del cliente"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <Button variant="outline" full onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button full onClick={handleSave} loading={saving} icon={<Save className="h-4 w-4" />}>
            Guardar abono
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {selectable.length === 0 ? (
          <p className="rounded-xl bg-[#fdf0dd] px-3 py-2 text-sm text-[#a86a12]">
            No hay créditos disponibles para abonar. Primero registra un crédito.
          </p>
        ) : (
          <>
            <Field label="Crédito" required error={loanError}>
              <Select
                value={loanId}
                onChange={(e) => setLoanId(e.target.value)}
                disabled={!!initialLoanId}
              >
                {selectable.map((l) => {
                  const c = data.clients.find((cli) => cli.id === l.clientId);
                  const paidL = paidForLoan(l.id, data.payments);
                  return (
                    <option key={l.id} value={l.id}>
                      {c?.name ?? 'Cliente'} · Total {formatMoney(l.total)} · Restante{' '}
                      {formatMoney(Math.max(0, l.total - paidL))}
                    </option>
                  );
                })}
              </Select>
            </Field>

            {loan && (
              <div className="rounded-2xl bg-secondarycontainer px-3.5 py-3 text-sm text-[#0E5B52]">
                <p className="font-semibold">{client?.name ?? 'Cliente'}</p>
                <p className="mt-0.5 text-xs">
                  Cobrado {formatMoney(paid)} de {formatMoney(loan.total)} · Restante{' '}
                  <strong>{formatMoney(remaining)}</strong>
                </p>
              </div>
            )}

            <Field label="Importe del abono (MXN)" required error={amountError}>
              <Input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Ej. 300.00"
                inputMode="decimal"
              />
            </Field>

            {quickAmounts.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {quickAmounts.map((value, index) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAmount(value.toFixed(2))}
                    className="rounded-full border border-outline bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-electric"
                  >
                    {index === 0 ? 'Cuota' : 'Liquidar'}: {formatMoney(value)}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Método de pago">
                <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {methodLabels[m]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Fecha del pago">
                <Input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
              </Field>
            </div>

            <Field label="Nota (opcional)">
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ej. pago de la semana 3, abonó extra…"
                rows={2}
              />
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}
