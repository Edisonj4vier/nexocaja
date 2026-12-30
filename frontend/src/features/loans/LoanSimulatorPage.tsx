import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowRight,
  Calculator,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Scale,
} from 'lucide-react';
import { ClientSelectorField } from '@/components/clients/ClientSearchModal';
import { useLoans } from './hooks/useLoans';
import type { Client } from '@/types';
import type {
  AmortizationMethod,
  LoanFrequency,
  LoanProduct,
  SimulateLoanResponse,
} from '@/types/loan';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { downloadFile, getApiErrorMessage } from '@/lib/utils';
import { printPdf } from '@/lib/print-pdf';
import { toast } from '@/stores/toast.store';

const simulatorSchema = z.object({
  productId: z.string().optional(),
  principalAmount: z.coerce
    .number()
    .min(1, 'El monto debe ser mayor a $0')
    .max(1000000, 'Monto máximo excedido'),
  termCount: z.coerce
    .number()
    .int('Debe ser un número entero')
    .min(1, 'Mínimo 1 cuota')
    .max(360, 'Máximo 360 cuotas'),
  interestRate: z.coerce
    .number()
    .min(0, 'Tasa mínima 0%')
    .max(100, 'Tasa máxima 100%'),
  amortizationMethod: z.enum(['FRENCH', 'GERMAN', 'FLAT']),
  frequency: z.enum(['MONTHLY', 'BIWEEKLY', 'WEEKLY']),
  firstPaymentDate: z.string().optional(),
  includeComparison: z.boolean().default(true),
});

type SimulatorFormValues = z.infer<typeof simulatorSchema>;

const formatCurrency = (value: number) =>
  `$${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function LoanSimulatorPage() {
  const navigate = useNavigate();
  const {
    products,
    isSimulating,
    isExporting,
    fetchActiveProducts,
    simulateLoan,
    exportSimulation,
  } = useLoans();

  const [result, setResult] = useState<SimulateLoanResponse | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<LoanProduct | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  const form = useForm<SimulatorFormValues>({
    resolver: zodResolver(simulatorSchema) as Resolver<SimulatorFormValues>,
    defaultValues: {
      productId: '',
      principalAmount: undefined as unknown as number,
      termCount: undefined as unknown as number,
      interestRate: undefined as unknown as number,
      amortizationMethod: 'FRENCH',
      frequency: 'MONTHLY',
      firstPaymentDate: '',
      includeComparison: false,
    },
  });

  const applyProductDefaults = (product: LoanProduct) => {
    setSelectedProduct(product);
    form.setValue('productId', product.id);
    form.setValue('interestRate', Number(product.interestRate));
    form.setValue('amortizationMethod', product.defaultAmortizationMethod);

    const currentAmt = Number(form.getValues('principalAmount'));
    const minAmt = Number(product.minAmount);
    const maxAmt = Number(product.maxAmount);
    if (Number.isFinite(currentAmt) && currentAmt > 0) {
      if (currentAmt < minAmt) form.setValue('principalAmount', minAmt);
      if (currentAmt > maxAmt) form.setValue('principalAmount', maxAmt);
    }

    const currentTerm = Number(form.getValues('termCount'));
    if (Number.isFinite(currentTerm) && currentTerm > 0) {
      if (currentTerm < product.minTermMonths) {
        form.setValue('termCount', product.minTermMonths);
      } else if (currentTerm > product.maxTermMonths) {
        form.setValue('termCount', product.maxTermMonths);
      }
    }
  };

  useEffect(() => {
    fetchActiveProducts().catch(() => {
      toast.error('No se pudieron cargar los productos de crédito.');
    });
  }, [fetchActiveProducts]);

  const handleProductChange = (productId: string) => {
    if (productId === 'CUSTOM') {
      form.setValue('productId', '');
      setSelectedProduct(null);
      return;
    }

    const found = products.find((p) => p.id === productId);
    if (found) {
      applyProductDefaults(found);
    }
  };

  const onSubmit = async (values: SimulatorFormValues) => {
    try {
      const response = await simulateLoan({
        clientId: selectedClient?.id,
        productId: values.productId || undefined,
        principalAmount: Number(values.principalAmount),
        termCount: Number(values.termCount),
        interestRate: Number(values.interestRate),
        amortizationMethod: values.amortizationMethod,
        frequency: values.frequency,
        firstPaymentDate: values.firstPaymentDate || undefined,
        includeComparison: values.includeComparison,
      });
      setResult(response);
    } catch (err: unknown) {
      toast.error(
        getApiErrorMessage(err, 'Error al simular la tabla de amortización.'),
      );
    }
  };

  const handleExport = async (format: 'pdf' | 'xlsx', printMode = false) => {
    const values = form.getValues();
    try {
      const blob = await exportSimulation(
        {
          clientId: selectedClient?.id,
          productId: values.productId || undefined,
          principalAmount: Number(values.principalAmount),
          termCount: Number(values.termCount),
          interestRate: Number(values.interestRate),
          amortizationMethod: values.amortizationMethod,
          frequency: values.frequency,
          firstPaymentDate: values.firstPaymentDate || undefined,
        },
        format,
      );

      if (printMode && format === 'pdf') {
        await printPdf(blob);
      } else {
        const mimeType =
          format === 'xlsx'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'application/pdf';
        downloadFile(
          blob,
          `simulacion-amortizacion.${format === 'xlsx' ? 'xlsx' : 'pdf'}`,
          mimeType,
        );
        toast.success(`Tabla exportada en formato ${format.toUpperCase()}.`);
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Error al exportar la simulación.'));
    }
  };

  const handleConvertToRequest = () => {
    const values = form.getValues();
    const params = new URLSearchParams();
    if (selectedClient) params.set('clientId', selectedClient.id);
    if (values.productId) params.set('productId', values.productId);
    params.set('amount', String(values.principalAmount));
    params.set('term', String(values.termCount));
    params.set('rate', String(values.interestRate));
    params.set('method', values.amortizationMethod);
    params.set('frequency', values.frequency);
    if (values.firstPaymentDate) {
      params.set('firstPaymentDate', values.firstPaymentDate);
    }
    navigate(`/app/loans/new?${params.toString()}`);
  };

  const method = form.watch('amortizationMethod');
  const frequency = form.watch('frequency');
  const includeComparison = form.watch('includeComparison');

  const interestDiff =
    result?.comparison && result?.summary
      ? Math.abs(
          result.summary.totalInterest - result.comparison.summary.totalInterest,
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 flex items-center gap-2.5">
            <Calculator className="w-6 h-6 text-emerald-600" />
            Simulador de Crédito y Amortización
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Calcula cuotas, intereses y compara el Sistema Francés (cuota fija) vs. Sistema Alemán (capital fijo).
          </p>
        </div>

        {result && (
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              disabled={isExporting}
              onClick={() => handleExport('xlsx')}
              className="rounded-lg"
            >
              <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600" />
              Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isExporting}
              onClick={() => handleExport('pdf')}
              className="rounded-lg"
            >
              <Download className="w-4 h-4 mr-1.5 text-blue-600" />
              PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isExporting}
              onClick={() => handleExport('pdf', true)}
              className="rounded-lg"
            >
              <Printer className="w-4 h-4 mr-1.5 text-slate-600 dark:text-zinc-300" />
              Imprimir
            </Button>
          </div>
        )}
      </div>

      {/* Main Grid: Form + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Panel: Parameters Form */}
        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-xs h-fit">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100 mb-4">
            Parámetros del Crédito
          </h2>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Client Selector */}
            <div className="space-y-1.5">
              <Label>Socio / Cliente</Label>
              <ClientSelectorField
                selectedClient={selectedClient}
                onSelect={setSelectedClient}
                onClear={() => setSelectedClient(null)}
                statusFilter="ACTIVE"
              />
            </div>
            {/* Loan Product */}
            <div className="space-y-1.5">
              <Label>Línea de Crédito (Opcional)</Label>
              <Select
                value={form.watch('productId') || 'CUSTOM'}
                onValueChange={handleProductChange}
              >
                <SelectTrigger className="rounded-lg">
                  <SelectValue placeholder="Seleccionar producto..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CUSTOM">Simulación Libre (Personalizada)</SelectItem>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} — {p.name} ({Number(p.interestRate)}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedProduct && (
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Rango: {formatCurrency(Number(selectedProduct.minAmount))} –{' '}
                  {formatCurrency(Number(selectedProduct.maxAmount))} | Plazo:{' '}
                  {selectedProduct.minTermMonths}–{selectedProduct.maxTermMonths} meses
                </p>
              )}
            </div>

            {/* Principal Amount */}
            <div className="space-y-1.5">
              <Label htmlFor="principalAmount">Monto Solicitado (USD)</Label>
              <CurrencyInput
                id="principalAmount"
                className="rounded-lg"
                value={form.watch('principalAmount')}
                onValueChange={(val) =>
                  form.setValue('principalAmount', val === '' ? 0 : val, {
                    shouldValidate: true,
                  })
                }
              />
              {form.formState.errors.principalAmount && (
                <p className="text-xs text-rose-600">
                  {form.formState.errors.principalAmount.message}
                </p>
              )}
            </div>

            {/* Term & Rate */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="termCount">N° de Cuotas</Label>
                <Input
                  id="termCount"
                  type="number"
                  className="font-mono rounded-lg"
                  {...form.register('termCount')}
                />
                {form.formState.errors.termCount && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.termCount.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="interestRate">Tasa Anual (%)</Label>
                <Input
                  id="interestRate"
                  type="number"
                  step="0.01"
                  className="font-mono rounded-lg"
                  {...form.register('interestRate')}
                />
                {form.formState.errors.interestRate && (
                  <p className="text-xs text-rose-600">
                    {form.formState.errors.interestRate.message}
                  </p>
                )}
              </div>
            </div>

            {/* Method & Frequency */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Sistema</Label>
                <Select
                  value={method}
                  onValueChange={(val) =>
                    form.setValue('amortizationMethod', val as AmortizationMethod)
                  }
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FRENCH">Francés</SelectItem>
                    <SelectItem value="GERMAN">Alemán</SelectItem>
                    <SelectItem value="FLAT">Directo</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Frecuencia</Label>
                <Select
                  value={frequency}
                  onValueChange={(val) =>
                    form.setValue('frequency', val as LoanFrequency)
                  }
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MONTHLY">Mensual</SelectItem>
                    <SelectItem value="BIWEEKLY">Quincenal</SelectItem>
                    <SelectItem value="WEEKLY">Semanal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* First Payment Date */}
            <div className="space-y-1.5">
              <Label htmlFor="firstPaymentDate">Fecha Primer Pago (Opcional)</Label>
              <Input
                id="firstPaymentDate"
                type="date"
                className="rounded-lg"
                {...form.register('firstPaymentDate')}
              />
            </div>

            {/* Comparison Checkbox */}
            <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={includeComparison}
                onChange={(e) => form.setValue('includeComparison', e.target.checked)}
                className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              />
              Incluir comparativa con otro sistema
            </label>

            <Button
              type="submit"
              disabled={isSimulating}
              className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Calculator className="w-4 h-4 mr-2" />
              {isSimulating ? 'Calculando...' : 'Calcular Tabla de Amortización'}
            </Button>
          </form>
        </div>

        {/* Right Panel: Summary + Schedule */}
        <div className="lg:col-span-8 space-y-5">
          {!result && (
            <div className="bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-10 flex flex-col items-center justify-center text-center">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mb-3">
                <Calculator className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Sin simulación activa
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm">
                Ingresa el monto, plazo, tasa y sistema de amortización, luego presiona{' '}
                <strong>Calcular Tabla de Amortización</strong>.
              </p>
            </div>
          )}
          {result && (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
                  <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    {result.summary.method === 'GERMAN' ? 'Primera Cuota' : 'Cuota Fija'}
                  </span>
                  <div className="mt-1.5 text-xl font-bold font-mono text-emerald-600">
                    {formatCurrency(result.summary.firstInstallmentAmount)}
                  </div>
                  {result.summary.method === 'GERMAN' && (
                    <span className="text-[11px] text-slate-400 font-mono">
                      Última: {formatCurrency(result.summary.lastInstallmentAmount)}
                    </span>
                  )}
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
                  <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    Capital Solicitado
                  </span>
                  <div className="mt-1.5 text-xl font-bold font-mono text-slate-900 dark:text-zinc-100">
                    {formatCurrency(result.summary.principalAmount)}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {result.summary.termCount} cuotas ·{' '}
                    {result.schedule.reduce((acc, row) => acc + (row.days ?? 0), 0)} días
                  </span>
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
                  <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    Total Intereses
                  </span>
                  <div className="mt-1.5 text-xl font-bold font-mono text-amber-600">
                    {formatCurrency(result.summary.totalInterest)}
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {result.summary.annualInterestRate}% anual
                  </span>
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
                  <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    Total a Pagar
                  </span>
                  <div className="mt-1.5 text-xl font-bold font-mono text-slate-900 dark:text-zinc-100">
                    {formatCurrency(result.summary.totalPayable)}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {(result.summary.totalProgrammedSavings ?? 0) > 0
                      ? 'Capital + Interés + AHPRO'
                      : 'Capital + Interés'}
                  </span>
                </div>
              </div>

              {/* Comparison Banner */}
              {result.comparison && (
                <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Scale className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                        Comparativa vs.{' '}
                        {result.comparison.summary.method === 'GERMAN'
                          ? 'Sistema Alemán'
                          : 'Sistema Francés'}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">
                        Con el sistema{' '}
                        <strong>
                          {result.comparison.summary.method === 'GERMAN' ? 'Alemán' : 'Francés'}
                        </strong>
                        , la primera cuota sería{' '}
                        <span className="font-mono font-semibold">
                          {formatCurrency(result.comparison.summary.firstInstallmentAmount)}
                        </span>{' '}
                        y el interés total{' '}
                        <span className="font-mono font-semibold">
                          {formatCurrency(result.comparison.summary.totalInterest)}
                        </span>
                        .
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className="font-mono text-xs bg-white dark:bg-zinc-900 border-emerald-300 text-emerald-700 dark:text-emerald-300 shrink-0"
                  >
                    Diferencia interés: {formatCurrency(interestDiff)}
                  </Badge>
                </div>
              )}

              {/* Amortization Schedule Table */}
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
                <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      Tabla de Amortización Proyectada
                    </h3>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {result.summary.method === 'FRENCH'
                      ? 'Sistema Francés'
                      : result.summary.method === 'FLAT'
                      ? 'Interés Directo (Capital Inicial)'
                      : 'Sistema Alemán'}
                  </Badge>
                </div>

                <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-zinc-800/70 sticky top-0 z-10 border-b border-zinc-200 dark:border-zinc-800">
                      <tr className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                        <th className="py-2 px-3 text-center">N°</th>
                        <th className="py-2 px-3 text-left">Fecha Venc.</th>
                        <th className="py-2 px-3 text-center">Días</th>
                        <th className="py-2 px-3 text-right">Capital</th>
                        <th className="py-2 px-3 text-right">Interés</th>
                        <th className="py-2 px-3 text-right">AHPRO</th>
                        <th className="py-2 px-3 text-right">Cuota Variable</th>
                        <th className="py-2 px-3 text-right">Cuota Total</th>
                        <th className="py-2 px-3 text-right">Saldo Capital</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                      {result.schedule.map((row) => (
                        <tr
                          key={row.installmentNumber}
                          className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="py-1.5 px-3 text-center font-mono text-xs text-slate-500">
                            {row.installmentNumber}
                          </td>
                          <td className="py-1.5 px-3 font-mono text-xs text-slate-700 dark:text-zinc-300">
                            {row.dueDate}
                          </td>
                          <td className="py-1.5 px-3 text-center font-mono text-xs text-slate-500">
                            {row.days}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono text-slate-700 dark:text-zinc-300">
                            {formatCurrency(row.principalAmount)}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono text-amber-700 dark:text-amber-400">
                            {formatCurrency(row.interestAmount)}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(row.programmedSavingsAmount ?? 0)}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono text-sky-700 dark:text-sky-400">
                            {formatCurrency(row.variableAmount ?? 0)}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-zinc-100">
                            {formatCurrency(row.totalAmount)}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono text-slate-600 dark:text-zinc-400">
                            {formatCurrency(row.remainingBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50 dark:bg-zinc-800 sticky bottom-0 z-10 border-t-2 border-zinc-200 dark:border-zinc-700 font-semibold text-xs">
                      <tr>
                        <td
                          colSpan={2}
                          className="py-2 px-3 text-slate-700 dark:text-zinc-200"
                        >
                          TOTAL
                        </td>
                        <td className="py-2 px-3 text-center font-mono text-slate-600 dark:text-zinc-300">
                          {result.schedule.reduce((acc, row) => acc + (row.days ?? 0), 0)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-900 dark:text-zinc-100">
                          {formatCurrency(result.summary.principalAmount)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-amber-700 dark:text-amber-400">
                          {formatCurrency(result.summary.totalInterest)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(result.summary.totalProgrammedSavings ?? 0)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-sky-700 dark:text-sky-400">
                          {formatCurrency(result.summary.totalVariableAmount ?? 0)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-900 dark:text-zinc-100">
                          {formatCurrency(result.summary.totalPayable)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-500">
                          {formatCurrency(0)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={handleConvertToRequest}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Solicitar este Crédito
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
