import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  FileSpreadsheet,
  Send,
  Share2,
  TriangleAlert,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatMoney, toDateInput } from '../lib/format';
import {
  computeReportSummary,
  exportReportFile,
  generateReportExcel,
  resolveReportRange,
  type ReportPeriod,
} from '../lib/report';
import { isNative } from '../lib/native';
import { Button, Card, Field, Input, Modal, cn } from '../components/ui';

const PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: 'day', label: 'Hoy' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'custom', label: 'Elegir fechas' },
];

export function ReportModal({
  initialPeriod = 'day',
  onClose,
}: {
  initialPeriod?: ReportPeriod;
  onClose: () => void;
}) {
  const { data, toast } = useApp();
  const today = toDateInput(new Date());
  const [period, setPeriod] = useState<ReportPeriod>(initialPeriod);
  const [customStart, setCustomStart] = useState(today);
  const [customEnd, setCustomEnd] = useState(today);
  const [generating, setGenerating] = useState(false);

  const customInvalid =
    period === 'custom' && (!customStart || !customEnd || customEnd < customStart);

  const range = useMemo(
    () => resolveReportRange(period, new Date(), customStart, customEnd),
    [period, customStart, customEnd],
  );

  const summary = useMemo(() => computeReportSummary(data, range), [data, range]);

  async function handleGenerate() {
    if (customInvalid) {
      toast('La fecha final debe ser igual o posterior a la fecha inicial', 'error');
      return;
    }
    setGenerating(true);
    try {
      const report = generateReportExcel(data, period, customStart, customEnd);
      const text = `Reporte de cobranza (${report.summary.range.shortLabel}) — Cobrado: ${formatMoney(
        report.summary.totalCollectedPeriod,
      )}; pendiente: ${formatMoney(report.summary.totalOutstanding)}.`;
      const mode = await exportReportFile(report.base64, report.filename, text);
      toast(
        mode === 'shared' ? 'Reporte listo para compartir' : 'Reporte Excel descargado',
        'success',
      );
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.toLowerCase().includes('cancel')) {
        toast('Envío cancelado', 'info');
      } else {
        toast(message || 'No se pudo generar el reporte', 'error');
      }
    } finally {
      setGenerating(false);
    }
  }

  return (
    <Modal
      open
      title="Reporte de cobranza"
      subtitle="Excel para tu empleador o prestamista"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex gap-2">
          <Button variant="outline" full onClick={onClose} disabled={generating}>
            Cancelar
          </Button>
          <Button
            full
            onClick={handleGenerate}
            loading={generating}
            disabled={customInvalid}
            icon={
              isNative() ? <Share2 className="h-4 w-4" /> : <FileSpreadsheet className="h-4 w-4" />
            }
          >
            {isNative() ? 'Generar y compartir Excel' : 'Generar y descargar Excel'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="mb-1.5 text-sm font-semibold text-ink">Periodo del reporte</p>
          <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-surfacevar p-1.5">
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setPeriod(option.value)}
                className={cn(
                  'rounded-xl px-1.5 py-2 text-[11px] font-semibold transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97]',
                  period === option.value
                    ? 'bg-electric text-white shadow-sm'
                    : 'text-muted hover:text-ink',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde">
              <Input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
            </Field>
            <Field label="Hasta" error={customInvalid ? 'Debe ser igual o posterior a Desde' : undefined}>
              <Input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </Field>
          </div>
        )}

        <div className="rounded-2xl bg-lightbg px-3.5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            {period === 'day' ? (
              <CalendarDays className="h-4 w-4 text-electric" />
            ) : (
              <CalendarRange className="h-4 w-4 text-electric" />
            )}
            {range.label}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {summary.countPayments} cobro{summary.countPayments === 1 ? '' : 's'} en el periodo ·{' '}
            {summary.loanRows.length} préstamo{summary.loanRows.length === 1 ? '' : 's'} en cartera
          </p>
        </div>

        <Card className="space-y-3 border-electric/30 bg-primarycontainer/30">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-white/80 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                Cobrado en el periodo
              </p>
              <p className="mt-0.5 text-base font-bold text-success">
                {formatMoney(summary.totalCollectedPeriod)}
              </p>
            </div>
            <div className="rounded-xl bg-white/80 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                Saldo pendiente total
              </p>
              <p className="mt-0.5 text-base font-bold text-electric">
                {formatMoney(summary.totalOutstanding)}
              </p>
            </div>
            <div className="rounded-xl bg-white/80 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                Cuotas pendientes del periodo
              </p>
              <p className="mt-0.5 text-sm font-bold text-warning">
                {formatMoney(summary.totalPendingInstallments)}
              </p>
            </div>
            <div className="rounded-xl bg-white/80 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                Préstamos activos / vencidos
              </p>
              <p className="mt-0.5 text-sm font-bold text-ink">
                {summary.totalActive} /{' '}
                <span className={summary.totalOverdue > 0 ? 'text-danger' : undefined}>
                  {summary.totalOverdue}
                </span>
              </p>
            </div>
          </div>

          {summary.totalOverdue > 0 && (
            <p className="flex items-center gap-2 rounded-xl bg-[#fbe3e5] px-3 py-2 text-xs font-medium text-[#b03a42]">
              <TriangleAlert className="h-4 w-4 shrink-0" />
              Hay {summary.totalOverdue} préstamo{summary.totalOverdue === 1 ? '' : 's'} con pagos
              vencidos incluido{summary.totalOverdue === 1 ? '' : 's'} en el reporte.
            </p>
          )}
        </Card>

        <div className="rounded-2xl border border-outline/70 bg-white px-3.5 py-3 text-xs text-muted">
          <p className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
            <FileSpreadsheet className="h-4 w-4 text-electric" /> El Excel incluye 4 hojas
          </p>
          <ul className="list-inside list-disc space-y-0.5">
            <li>
              <strong className="text-ink">Resumen:</strong> totales del periodo y cobros por préstamo.
            </li>
            <li>
              <strong className="text-ink">Cobros:</strong> cada abono con fecha, cliente, monto y método.
            </li>
            <li>
              <strong className="text-ink">Préstamos:</strong> capital, total, cobrado, saldo pendiente y
              próximo pago de cada préstamo.
            </li>
            <li>
              <strong className="text-ink">Pendientes:</strong> cuotas no pagadas hasta el periodo.
            </li>
          </ul>
        </div>

        {isNative() ? (
          <p className="flex items-start gap-2 text-xs text-muted">
            <Send className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
            Al generar el Excel se abrirá el menú de Android para enviarlo por WhatsApp, correo,
            Google Drive o cualquier app.
          </p>
        ) : (
          <p className="flex items-start gap-2 text-xs text-muted">
            <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
            En este navegador el archivo Excel se descarga a tu dispositivo para que lo envíes por
            correo o WhatsApp.
          </p>
        )}
      </div>
    </Modal>
  );
}
