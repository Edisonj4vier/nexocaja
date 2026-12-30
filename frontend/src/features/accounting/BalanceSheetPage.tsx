import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Scale,
  Printer,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import { useBalanceSheet, type BalanceSheetLine } from './hooks/useBalanceSheet';

function SectionRows({ lines }: { lines: BalanceSheetLine[] }) {
  return (
    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
      {lines.map((line) => {
        const isTopGroup = line.isGroup && line.level === 2;
        const isSubGroup = line.isGroup && (line.level ?? 0) >= 3;
        const isLeaf = !line.isGroup && (line.level ?? 0) >= 4;
        const rowClass = isTopGroup
          ? 'bg-slate-100/80 dark:bg-zinc-800/70 font-semibold'
          : isSubGroup
          ? 'bg-slate-50/70 dark:bg-zinc-800/40 font-medium'
          : 'hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors';
        const nameIndent =
          line.level === 5
            ? 'pl-14'
            : line.level === 4
            ? 'pl-10'
            : isSubGroup
            ? 'pl-6'
            : 'pl-4';
        return (
          <tr key={line.code} className={rowClass}>
            <td className="px-4 py-2 font-mono text-xs font-semibold text-slate-600 dark:text-zinc-400">
              {line.code}
            </td>
            <td
              className={`${nameIndent} pr-4 py-2 ${
                isLeaf
                  ? 'text-xs text-slate-600 dark:text-zinc-300'
                  : 'text-sm text-slate-800 dark:text-zinc-100'
              }`}
            >
              <span>{line.name}</span>
              {line.isDerived && (
                <Badge
                  variant="outline"
                  className="ml-2 text-[10px] border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  Derivado
                </Badge>
              )}
            </td>
            <td
              className={`px-4 py-2 text-right font-mono ${
                isTopGroup
                  ? 'text-sm font-bold text-slate-900 dark:text-zinc-50'
                  : isLeaf
                  ? 'text-xs text-slate-700 dark:text-zinc-300'
                  : 'text-sm font-medium text-slate-900 dark:text-zinc-100'
              }`}
            >
              {formatCurrency(line.amount)}
            </td>
          </tr>
        );
      })}
    </tbody>
  );
}

export default function BalanceSheetPage() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useBalanceSheet();

  const generatedLabel = data
    ? new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(data.generatedAt))
    : '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 flex items-center justify-center">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              Balance General (CUC / SEPS)
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Estado de situación financiera resumido con créditos desembolsados,
              ahorros y aportaciones.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            disabled={!data}
            className="gap-2"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => void refetch()}
            disabled={isLoading}
            title="Actualizar balance"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block border-b pb-3">
        <h1 className="text-xl font-bold">Siete Colinas · Caja Comunal</h1>
        <p className="text-sm text-slate-600">
          Balance General Resumido (CUC / SEPS) — {generatedLabel}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {isLoading && !data ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-slate-500">
            Calculando Balance General...
          </CardContent>
        </Card>
      ) : data ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Total Activo (Grupo 1)
                </p>
                <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                  {formatCurrency(data.totals.assets)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Total Pasivo (Grupo 2)
                </p>
                <p className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
                  {formatCurrency(data.totals.liabilities)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Total Patrimonio (Grupo 3)
                </p>
                <p className="text-2xl font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-1">
                  {formatCurrency(data.totals.equity)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Cartera Vigente (Saldo)
                </p>
                <p className="text-2xl font-bold font-mono text-slate-900 dark:text-zinc-100 mt-1">
                  {formatCurrency(data.totals.portfolioOutstanding)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Desembolsado: {formatCurrency(data.totals.disbursedLoans)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Equation Status */}
          <Card
            className={
              data.equationBalanced
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20'
            }
          >
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {data.equationBalanced ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                )}
                <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  {data.equationBalanced
                    ? 'Ecuación Contable Cuadrada'
                    : 'Diferencia detectada en Ecuación Contable'}
                </span>
              </div>
              <div className="text-xs font-mono text-slate-700 dark:text-zinc-300">
                Activo ({formatCurrency(data.totals.assets)}) = Pasivo (
                {formatCurrency(data.totals.liabilities)}) + Patrimonio (
                {formatCurrency(data.totals.equity)})
              </div>
            </CardContent>
          </Card>

          {/* Two-Column Balance Sheet */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* ACTIVO */}
            <Card className="overflow-hidden">
              <CardHeader className="bg-emerald-50/60 dark:bg-emerald-950/30 border-b border-emerald-100 dark:border-emerald-900/50 py-3">
                <CardTitle className="text-sm font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                  <span>1. Activo</span>
                  <span className="font-mono">
                    {formatCurrency(data.totals.assets)}
                  </span>
                </CardTitle>
              </CardHeader>
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-zinc-900/80 border-b border-slate-200 dark:border-zinc-800">
                  <tr>
                    <th className="px-4 py-2 text-[11px] font-semibold uppercase text-slate-500">
                      Código
                    </th>
                    <th className="px-4 py-2 text-[11px] font-semibold uppercase text-slate-500">
                      Cuenta
                    </th>
                    <th className="px-4 py-2 text-right text-[11px] font-semibold uppercase text-slate-500">
                      Saldo
                    </th>
                  </tr>
                </thead>
                <SectionRows lines={data.assets} />
                <tfoot className="bg-slate-50 dark:bg-zinc-900/60 border-t border-slate-200 dark:border-zinc-800">
                  <tr>
                    <td
                      colSpan={2}
                      className="px-4 py-2.5 text-xs font-bold uppercase text-slate-700 dark:text-zinc-200"
                    >
                      Total Activo
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(data.totals.assets)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </Card>

            {/* PASIVO + PATRIMONIO */}
            <div className="space-y-4">
              <Card className="overflow-hidden">
                <CardHeader className="bg-amber-50/60 dark:bg-amber-950/30 border-b border-amber-100 dark:border-amber-900/50 py-3">
                  <CardTitle className="text-sm font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300 flex items-center justify-between">
                    <span>2. Pasivo</span>
                    <span className="font-mono">
                      {formatCurrency(data.totals.liabilities)}
                    </span>
                  </CardTitle>
                </CardHeader>
                <table className="w-full text-left border-collapse">
                  <SectionRows lines={data.liabilities} />
                  <tfoot className="bg-slate-50 dark:bg-zinc-900/60 border-t border-slate-200 dark:border-zinc-800">
                    <tr>
                      <td
                        colSpan={2}
                        className="px-4 py-2.5 text-xs font-bold uppercase text-slate-700 dark:text-zinc-200"
                      >
                        Total Pasivo
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm font-bold text-amber-700 dark:text-amber-400">
                        {formatCurrency(data.totals.liabilities)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </Card>

              <Card className="overflow-hidden">
                <CardHeader className="bg-indigo-50/60 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-indigo-900/50 py-3">
                  <CardTitle className="text-sm font-bold uppercase tracking-wide text-indigo-800 dark:text-indigo-300 flex items-center justify-between">
                    <span>3. Patrimonio</span>
                    <span className="font-mono">
                      {formatCurrency(data.totals.equity)}
                    </span>
                  </CardTitle>
                </CardHeader>
                <table className="w-full text-left border-collapse">
                  <SectionRows lines={data.equity} />
                  <tfoot className="bg-slate-50 dark:bg-zinc-900/60 border-t border-slate-200 dark:border-zinc-800">
                    <tr>
                      <td
                        colSpan={2}
                        className="px-4 py-2.5 text-xs font-bold uppercase text-slate-700 dark:text-zinc-200"
                      >
                        Total Pasivo + Patrimonio
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm font-bold text-indigo-700 dark:text-indigo-400">
                        {formatCurrency(data.totals.liabilitiesAndEquity)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </Card>

              {data.income && data.income.length > 0 && (
                <Card className="overflow-hidden">
                  <CardHeader className="bg-sky-50/60 dark:bg-sky-950/30 border-b border-sky-100 dark:border-sky-900/50 py-3">
                    <CardTitle className="text-sm font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300 flex items-center justify-between">
                      <span>5. Ingresos (Intereses de Cartera)</span>
                      <span className="font-mono">
                        {formatCurrency(data.totals.totalIncome ?? 0)}
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <table className="w-full text-left border-collapse">
                    <SectionRows lines={data.income} />
                    <tfoot className="bg-slate-50 dark:bg-zinc-900/60 border-t border-slate-200 dark:border-zinc-800">
                      <tr>
                        <td
                          colSpan={2}
                          className="px-4 py-2.5 text-xs font-bold uppercase text-slate-700 dark:text-zinc-200"
                        >
                          Total Intereses Generados
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-sm font-bold text-sky-700 dark:text-sky-400">
                          {formatCurrency(data.totals.totalIncome ?? 0)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </Card>
              )}
            </div>
          </div>

          {/* Disbursed Loans Detail */}
          <Card className="overflow-hidden">
            <CardHeader className="py-3 border-b border-slate-200 dark:border-zinc-800 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                  Detalle de Créditos Desembolsados (Cartera 1402 / 1404)
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  {data.loans.length} préstamo(s) activo(s) · Intereses y mora
                  cobrados: {formatCurrency(data.totals.interestCollected)}
                </p>
              </div>
              <span className="text-[11px] text-slate-400">
                Generado: {generatedLabel}
              </span>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-zinc-900/80 border-b border-slate-200 dark:border-zinc-800">
                  <tr>
                    <th className="px-4 py-2.5 text-xs font-semibold uppercase text-slate-500">
                      N° Crédito
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold uppercase text-slate-500">
                      Socio
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold uppercase text-slate-500">
                      Producto
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold uppercase text-slate-500">
                      Desembolso
                    </th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
                      Monto Original
                    </th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
                      Saldo Capital
                    </th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500 print:hidden">
                      Ver
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                  {data.loans.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-sm text-slate-500"
                      >
                        No hay créditos desembolsados activos.
                      </td>
                    </tr>
                  ) : (
                    data.loans.map((loan) => (
                      <tr
                        key={loan.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                      >
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
                          {loan.loanNumber}
                        </td>
                        <td className="px-4 py-2.5 text-sm text-slate-700 dark:text-zinc-200">
                          {loan.clientName}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-zinc-400">
                          {loan.productName}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge variant="outline" className="text-[10px]">
                            {loan.disbursementMethod === 'ACCOUNT_CREDIT'
                              ? 'A Cuenta (21013501)'
                              : 'Efectivo (11010510)'}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-sm text-slate-700 dark:text-zinc-300">
                          {formatCurrency(loan.principalAmount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold text-slate-900 dark:text-zinc-100">
                          {formatCurrency(loan.outstandingPrincipal)}
                        </td>
                        <td className="px-4 py-2.5 text-right print:hidden">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/app/loans/${loan.id}`)}
                            className="gap-1 text-emerald-700 hover:text-emerald-800"
                          >
                            Ficha
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <p className="text-xs text-slate-500 dark:text-zinc-400">
            * El rubro <strong>110105 — Fondos Disponibles</strong> se calcula
            por ecuación contable (`Total Pasivo + Patrimonio − Total Cartera`)
            mientras se implementa el Libro Diario (`journal_entries`). Apertura
            de caja abierta actual:{' '}
            <strong className="font-mono">
              {formatCurrency(data.totals.openCashBalance)}
            </strong>
            .
          </p>
        </>
      ) : null}
    </div>
  );
}
