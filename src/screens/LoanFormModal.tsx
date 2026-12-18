import { useMemo, useState } from 'react';
import { Calculator, CalendarDays, Save, Users } from 'lucide-react';
import type { Client, Frequency, InterestMode } from '../types';
import { useApp } from '../store/AppContext';
import { FREQUENCIES, INTEREST_MODES } from '../lib/constants';
import { formatDate, formatMoney, parseDateInput, toDateInput } from '../lib/format';
import {
  addPeriods,
  calculateLoan,
  frequencyPer,
  type LoanCalculation,
} from '../lib/loan';
import { prettyPhone } from '../lib/whatsapp';
import { Button, Card, Field, Input, Modal, SectionTitle, Select, Textarea, cn } from '../components/ui';

export function LoanFormModal({
  clients,
  initialClientId,
  onClose,
  onSaved,
  onGoClients,
}: {
  clients: Client[];
  initialClientId?: string | null;
  onClose: () => void;
  onSaved?: (loanId: string) => void;
  onGoClients?: () => void;
}) {
  const { addLoan, toast } = useApp();
  const [clientId, setClientId] = useState(initialClientId || clients[0]?.id || '');
  const [principal, setPrincipal] = useState('');
  const [frequency, setFrequency] = useState<Frequency>('SEMANAL');
  const [interestMode, setInterestMode] = useState<InterestMode>('PER_THOUSAND');
  const [ratePerThousand, setRatePerThousand] = useState('');
  const [percent, setPercent] = useState('');
  const [fixedInterest, setFixedInterest] = useState('');
  const [installments, setInstallments] = useState('12');
  const [startDate, setStartDate] = useState(toDateInput());
  const [notes, setNotes] = useState('');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);

  const per = frequencyPer(frequency);
  const principalNum = Number(principal.replace(',', '.'));
  const rateNum = Number(ratePerThousand.replace(',', '.'));
  const percentNum = Number(percent.replace(',', '.'));
  const fixedNum = Number(fixedInterest.replace(',', '.'));
  const installmentsNum = Number(installments);

  const principalError =
    tried && (!Number.isFinite(principalNum) || principalNum <= 0)
      ? 'Ingresa un capital mayor a 0'
      : undefined;
  const rateError =
    tried && interestMode === 'PER_THOUSAND' && (!Number.isFinite(rateNum) || ratePerThousand.trim() === '' || rateNum < 0)
      ? 'Indica cuánto pagará por cada $1,000'
      : undefined;
  const percentError =
    tried && interestMode === 'PERCENTAGE' && (!Number.isFinite(percentNum) || percent.trim() === '' || percentNum < 0)
      ? 'Indica el porcentaje de interés'
      : undefined;
  const fixedError =
    tried && interestMode === 'FIXED_PER_PERIOD' && (!Number.isFinite(fixedNum) || fixedInterest.trim() === '' || fixedNum < 0)
      ? 'Indica el interés a pagar por periodo'
      : undefined;
  const installmentsError =
    tried && (!Number.isInteger(installmentsNum) || installmentsNum < 1)
      ? 'Debe ser un número entero mayor a 0'
      : undefined;
  const clientError = tried && !clientId ? 'Selecciona un cliente' : undefined;

  const preview: LoanCalculation | null = useMemo(() => {
    if (!Number.isFinite(principalNum) || principalNum <= 0) return null;
    if (!Number.isInteger(installmentsNum) || installmentsNum < 1) return null;
    if (interestMode === 'PER_THOUSAND') {
      if (ratePerThousand.trim() === '' || !Number.isFinite(rateNum) || rateNum < 0) return null;
    } else if (interestMode === 'PERCENTAGE') {
      if (percent.trim() === '' || !Number.isFinite(percentNum) || percentNum < 0) return null;
    } else if (fixedInterest.trim() === '' || !Number.isFinite(fixedNum) || fixedNum < 0) {
      return null;
    }
    return calculateLoan({
      principal: principalNum,
      frequency,
      interestMode,
      ratePerThousand: rateNum,
      percent: percentNum,
      fixedInterest: fixedNum,
      installments: installmentsNum,
    });
  }, [
    principalNum,
    installmentsNum,
    interestMode,
    ratePerThousand,
    rateNum,
    percent,
    percentNum,
    fixedInterest,
    fixedNum,
    frequency,
  ]);

  const startMs = parseDateInput(startDate);
  const endDate = addPeriods(new Date(startMs), frequency, Math.max(1, Number.isInteger(installmentsNum) ? installmentsNum : 1));

  const selectedClient = clients.find((c) => c.id === clientId);

  async function handleSave() {
    setTried(true);
    if (clients.length === 0) {
      toast('Primero registra un cliente', 'error');
      return;
    }
    if (
      !clientId ||
      !Number.isFinite(principalNum) ||
      principalNum <= 0 ||
      !Number.isInteger(installmentsNum) ||
      installmentsNum < 1 ||
      (interestMode === 'PER_THOUSAND' && (ratePerThousand.trim() === '' || !Number.isFinite(rateNum) || rateNum < 0)) ||
      (interestMode === 'PERCENTAGE' && (percent.trim() === '' || !Number.isFinite(percentNum) || percentNum < 0)) ||
      (interestMode === 'FIXED_PER_PERIOD' && (fixedInterest.trim() === '' || !Number.isFinite(fixedNum) || fixedNum < 0))
    ) {
      toast('Revisa los datos del crédito', 'error');
      return;
    }
    setSaving(true);
    try {
      const loan = await addLoan({
        clientId,
        principal: principalNum,
        frequency,
        interestMode,
        ratePerThousand: interestMode === 'PER_THOUSAND' ? rateNum : undefined,
        percent: interestMode === 'PERCENTAGE' ? percentNum : undefined,
        fixedInterest: interestMode === 'FIXED_PER_PERIOD' ? fixedNum : undefined,
        installments: installmentsNum,
        startDate: startMs,
        notes,
      });
      toast('Crédito registrado', 'success');
      onSaved?.(loan.id);
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo guardar el crédito', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title="Nuevo crédito"
      subtitle="Monto, plazo, frecuencia e intereses"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex gap-2">
          <Button variant="outline" full onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            full
            onClick={handleSave}
            loading={saving}
            disabled={clients.length === 0}
            icon={<Save className="h-4 w-4" />}
          >
            Guardar crédito
          </Button>
        </div>
      }
    >
      {clients.length === 0 ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primarycontainer text-electric">
            <Users className="h-7 w-7" />
          </div>
          <p className="text-sm text-muted">
            Para crear un crédito primero debes registrar al cliente con su INE, fotos y ubicación.
          </p>
          {onGoClients && (
            <Button
              full
              onClick={() => {
                onClose();
                onGoClients();
              }}
            >
              Ir a Clientes
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <section className="space-y-3">
            <SectionTitle title="Cliente" />
            <Field error={clientError}>
              <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {prettyPhone(c.phone)}
                  </option>
                ))}
              </Select>
            </Field>
            {selectedClient && (
              <p className="rounded-xl bg-surfacevar px-3 py-2 text-xs text-muted">
                {selectedClient.address || 'Sin dirección capturada'}
              </p>
            )}
          </section>

          <section className="space-y-3">
            <SectionTitle title="Monto y plazo" />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Capital a prestar (MXN)" required error={principalError}>
                <Input
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                  placeholder="Ej. 3000"
                  inputMode="decimal"
                />
              </Field>
              <Field label="Número de pagos (plazo)" required error={installmentsError}>
                <Input
                  value={installments}
                  onChange={(e) => setInstallments(e.target.value)}
                  placeholder="Ej. 12"
                  inputMode="numeric"
                />
              </Field>
            </div>

            <Field label="Frecuencia de pago" required>
              <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-surfacevar p-1.5">
                {FREQUENCIES.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setFrequency(f.value)}
                    className={cn(
                      'rounded-xl px-2 py-2 text-xs font-semibold transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97]',
                      frequency === f.value
                        ? 'bg-electric text-white shadow-sm'
                        : 'text-muted hover:text-ink',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Fecha de inicio" required>
              <div className="relative">
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="pr-10"
                />
                <CalendarDays className="pointer-events-none absolute right-3 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-muted sm:block" />
              </div>
            </Field>
          </section>

          <section className="space-y-3">
            <SectionTitle title={`Forma de interés (${per})`} />
            <p className="text-xs text-muted">
              Elige cómo pagará el cliente. En “Pago por $1,000” el monto ya incluye capital e
              interés. En “Porcentaje” capturas el interés total sobre el capital.
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {INTEREST_MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => setInterestMode(mode.value)}
                  className={cn(
                    'rounded-2xl border px-2 py-2.5 text-center text-xs font-semibold transition-[transform,background-color,color,border-color] duration-150 ease-out active:scale-[0.98]',
                    interestMode === mode.value
                      ? 'border-electric bg-primarycontainer text-deepblue'
                      : 'border-outline bg-white text-muted',
                  )}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted">
              {INTEREST_MODES.find((m) => m.value === interestMode)?.hint}
            </p>

            {interestMode === 'PER_THOUSAND' ? (
              <Field
                label={`¿Cuánto pagará por cada $1,000 cada ${per}?`}
                required
                error={rateError}
                hint={`Ejemplo: prestas $1,000 a 24 días y pones $50 diarios → paga $50 al día, total $1,200 e interés $200.`}
              >
                <Input
                  value={ratePerThousand}
                  onChange={(e) => setRatePerThousand(e.target.value)}
                  placeholder="Ej. 50"
                  inputMode="decimal"
                />
              </Field>
            ) : interestMode === 'PERCENTAGE' ? (
              <Field
                label="Porcentaje de interés total (%)"
                required
                error={percentError}
                hint={`Ejemplo: 20% sobre $10,000 = $2,000 de interés. Con 24 pagos diarios, paga $500 al día.`}
              >
                <Input
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                  placeholder="Ej. 20"
                  inputMode="decimal"
                />
              </Field>
            ) : (
              <Field
                label={`¿Cuánto interés pagará por cada ${per}?`}
                required
                error={fixedError}
                hint={`Es el interés en pesos que pagará en cada ${per}, además de su abono a capital.`}
              >
                <Input
                  value={fixedInterest}
                  onChange={(e) => setFixedInterest(e.target.value)}
                  placeholder="Ej. 300"
                  inputMode="decimal"
                />
              </Field>
            )}
          </section>

          <section>
            <SectionTitle title="Vista previa del crédito" />
            {preview ? (
              <Card className="animate-pop-in space-y-3 border-electric/30 bg-primarycontainer/30">
                <div className="grid grid-cols-2 gap-2.5">
                  <PreviewStat label={`Pago por ${per}`} value={`${formatMoney(preview.installmentAmount)} / ${per}`} highlight />
                  {interestMode === 'FIXED_PER_PERIOD' && (
                    <PreviewStat label={`Interés por ${per}`} value={formatMoney(preview.interestPerPeriod)} />
                  )}
                  <PreviewStat label="Capital" value={formatMoney(principalNum || 0)} />
                  <PreviewStat label="Total de intereses" value={formatMoney(preview.totalInterest)} />
                  <PreviewStat label="Total a pagar" value={formatMoney(preview.total)} highlight />
                  {interestMode === 'PERCENTAGE' ? (
                    <PreviewStat label="Interés total" value={`${percentNum || 0}%`} />
                  ) : (
                    <PreviewStat
                      label={interestMode === 'PER_THOUSAND' ? 'Pago por cada $1,000' : 'Equivale por cada $1,000'}
                      value={formatMoney(preview.equivalentPerThousand)}
                    />
                  )}
                  <PreviewStat label="Último pago estimado" value={formatDate(endDate.getTime())} />
                </div>
                <div className="flex items-start gap-2 rounded-xl bg-white/80 px-3 py-2 text-xs text-muted">
                  <Calculator className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
                  {interestMode === 'PER_THOUSAND' ? (
                    <span>
                      El cliente pagará <strong className="text-ink">{formatMoney(preview.installmentAmount)}</strong>{' '}
                      cada {per} durante {installmentsNum} pagos: total{' '}
                      <strong className="text-ink">{formatMoney(preview.total)}</strong>. Ese pago ya
                      incluye capital e interés.
                    </span>
                  ) : interestMode === 'PERCENTAGE' ? (
                    <span>
                      Interés del <strong className="text-ink">{percentNum || 0}%</strong> sobre el capital:{' '}
                      <strong className="text-ink">{formatMoney(preview.totalInterest)}</strong>. Paga{' '}
                      <strong className="text-ink">{formatMoney(preview.installmentAmount)}</strong> cada{' '}
                      {per} durante {installmentsNum} pagos.
                    </span>
                  ) : (
                    <span>
                      El cliente pagará <strong className="text-ink">{formatMoney(fixedNum || 0)}</strong> de
                      interés fijo cada {per}, además de su abono a capital.
                    </span>
                  )}
                </div>
                {interestMode === 'PER_THOUSAND' && preview.total < principalNum - 0.01 && (
                  <p className="rounded-xl bg-[#fdf0dd] px-3 py-2 text-xs font-medium text-[#a86a12]">
                    El total a pagar es menor que el capital. Revisa el plazo o el pago por cada $1,000.
                  </p>
                )}

                <div>
                  <button
                    type="button"
                    onClick={() => setShowSchedule((v) => !v)}
                    className="text-xs font-semibold text-electric"
                  >
                    {showSchedule ? 'Ocultar calendario de pagos' : `Ver calendario de pagos (${installmentsNum})`}
                  </button>
                  {showSchedule && (
                    <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto rounded-xl bg-white/80 p-2.5">
                      {Array.from({ length: installmentsNum }).map((_, idx) => {
                        const n = idx + 1;
                        const due = addPeriods(new Date(startMs), frequency, n);
                        const isLast = n === installmentsNum;
                        const amount = isLast
                          ? Math.max(0, preview.total - preview.installmentAmount * (installmentsNum - 1))
                          : preview.installmentAmount;
                        return (
                          <div key={n} className="flex items-center justify-between text-xs">
                            <span className="text-muted">
                              Pago {n} · {formatDate(due.getTime())}
                            </span>
                            <span className="font-semibold text-ink">{formatMoney(amount)}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Card>
            ) : (
              <div className="rounded-2xl border border-dashed border-outline px-4 py-6 text-center text-sm text-muted">
                Captura el capital y la tasa de interés para ver el resumen del crédito.
              </div>
            )}
          </section>

          <section>
            <Field label="Notas del crédito (opcional)">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Destino del crédito, condiciones especiales, aval…"
                rows={2}
              />
            </Field>
          </section>
        </div>
      )}
    </Modal>
  );
}

function PreviewStat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-xl bg-white/80 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className={cn('mt-0.5 text-sm font-bold', highlight ? 'text-electric' : 'text-ink')}>{value}</p>
    </div>
  );
}
