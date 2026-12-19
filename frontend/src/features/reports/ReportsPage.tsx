import { useState, useEffect } from 'react';
import { useReports } from './hooks/useReports';
import { formatEcuadorDateYMD } from '@/utils/date';
import { DateFilterInput } from '@/components/shared/DateFilterInput';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  FileSpreadsheet,
  FileText,
  Search,
  Users,
  Wallet,
  ArrowRightLeft,
  Landmark,
  Loader2,
  Calendar,
  RotateCcw,
  Banknote,
  AlertTriangle,
} from 'lucide-react';
import api from '@/lib/axios';
import { printPdf } from '@/lib/print-pdf';

type ReportType =
  | 'movements'
  | 'clients'
  | 'accounts'
  | 'cash-registers'
  | 'loans'
  | 'loan-delinquency';

export default function ReportsPage() {
  const [selectedReport, setSelectedReport] = useState<ReportType>('movements');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [movementTypeFilter, setMovementTypeFilter] = useState('ALL');

  const {
    reportData,
    isLoading,
    isExporting,
    error,
    fetchReportPreview,
    downloadFile,
  } = useReports();

  // Helper for date presets
  const applyPreset = (preset: 'today' | '7days' | 'month' | 'clear') => {
    const now = new Date();
    if (preset === 'today') {
      const todayStr = formatEcuadorDateYMD(now);
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === '7days') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(now.getDate() - 7);
      setStartDate(formatEcuadorDateYMD(sevenDaysAgo));
      setEndDate(formatEcuadorDateYMD(now));
    } else if (preset === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(formatEcuadorDateYMD(firstDay));
      setEndDate(formatEcuadorDateYMD(now));
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const getFilterParams = () => {
    const params: Record<string, any> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (statusFilter !== 'ALL') params.status = statusFilter;
    if (selectedReport === 'movements' && movementTypeFilter !== 'ALL') {
      params.type = movementTypeFilter;
    }
    return params;
  };

  const handlePreview = () => {
    fetchReportPreview(selectedReport, getFilterParams());
  };

  const handleExport = async (format: 'xlsx' | 'pdf') => {
    if (format === 'xlsx') {
      await downloadFile(
        selectedReport,
        getFilterParams(),
        format,
        `reporte_${selectedReport}`,
      );
    } else {
      try {
        const response = await api.get(`/reports/${selectedReport}`, {
          params: { ...getFilterParams(), format: 'pdf' },
          responseType: 'blob',
        });
        await printPdf(response.data, `reporte_${selectedReport}.pdf`);
      } catch (e) {
        console.error('Error al generar PDF para impresión', e);
      }
    }
  };

  const handleTabChange = (tabId: ReportType) => {
    setSelectedReport(tabId);
    setStatusFilter('ALL');
    setMovementTypeFilter('ALL');
  };

  // Auto-fetch preview when switching report type
  useEffect(() => {
    fetchReportPreview(selectedReport, getFilterParams());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedReport]);

  const reportTabs = [
    {
      id: 'movements' as ReportType,
      label: 'Movimientos',
      icon: ArrowRightLeft,
      desc: 'Depósitos y retiros por fechas',
    },
    {
      id: 'clients' as ReportType,
      label: 'Clientes',
      icon: Users,
      desc: 'Padrón de clientes y saldos',
    },
    {
      id: 'accounts' as ReportType,
      label: 'Cuentas',
      icon: Wallet,
      desc: 'Cuentas de ahorro y aperturas',
    },
    {
      id: 'cash-registers' as ReportType,
      label: 'Cajas',
      icon: Landmark,
      desc: 'Arqueos y cierres diarios',
    },
    {
      id: 'loans' as ReportType,
      label: 'Cartera Préstamos',
      icon: Banknote,
      desc: 'Créditos otorgados y saldos',
    },
    {
      id: 'loan-delinquency' as ReportType,
      label: 'Morosidad',
      icon: AlertTriangle,
      desc: 'Cartera vencida por tramos',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
          Centro de Reportes
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Genera, previsualiza y exporta reportes en formato Excel y PDF.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-md border border-red-200 text-sm">
          {error}
        </div>
      )}

      {/* Report Types Grid / Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {reportTabs.map((tab) => {
          const isSelected = selectedReport === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`p-4 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 shadow-md'
                  : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <tab.icon
                  className={`w-5 h-5 ${
                    isSelected ? 'text-white dark:text-zinc-900' : 'text-zinc-500'
                  }`}
                />
                <div>
                  <h3 className="font-semibold text-sm">{tab.label}</h3>
                  <p
                    className={`text-xs ${
                      isSelected
                        ? 'text-zinc-300 dark:text-zinc-600'
                        : 'text-zinc-400'
                    }`}
                  >
                    {tab.desc}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter and Export Toolbar Card */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Filtros del Reporte</span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => applyPreset('today')}
              >
                Hoy
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => applyPreset('7days')}
              >
                Últimos 7 días
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => applyPreset('month')}
              >
                Este Mes
              </Button>
              <Button
                variant={startDate || endDate ? 'outline' : 'ghost'}
                size="sm"
                onClick={() => applyPreset('clear')}
                className="gap-1 text-xs text-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-100"
                title="Restablecer fechas"
              >
                <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
                <span>Restablecer</span>
              </Button>
            </div>
          </CardTitle>
          <CardDescription>
            Configura los parámetros de consulta y selecciona el formato de salida.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {/* Start Date */}
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-500">Fecha Inicio (dd/mm/aaaa)</Label>
              <DateFilterInput
                value={startDate}
                onChange={setStartDate}
                className="w-full [&>input]:w-full"
                aria-label="Fecha Inicio"
              />
            </div>

            {/* End Date */}
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-500">Fecha Fin (dd/mm/aaaa)</Label>
              <DateFilterInput
                value={endDate}
                onChange={setEndDate}
                className="w-full [&>input]:w-full"
                aria-label="Fecha Fin"
              />
            </div>

            {/* Dynamic filter based on report */}
            {selectedReport === 'movements' && (
              <div className="space-y-1.5">
                <Label className="text-xs text-zinc-500">Tipo de Movimiento</Label>
                <Select
                  value={movementTypeFilter}
                  onValueChange={setMovementTypeFilter}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos los tipos</SelectItem>
                    <SelectItem value="DEPOSIT">Solo Depósitos</SelectItem>
                    <SelectItem value="WITHDRAWAL">Solo Retiros</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {selectedReport !== 'movements' && (
              <div className="space-y-1.5">
                <Label className="text-xs text-zinc-500">Estado</Label>
                <Select
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos los estados</SelectItem>
                    {selectedReport === 'cash-registers' ? (
                      <>
                        <SelectItem value="OPEN">Abierta</SelectItem>
                        <SelectItem value="CLOSED">Cerrada</SelectItem>
                      </>
                    ) : (
                      <>
                        <SelectItem value="ACTIVE">Activo</SelectItem>
                        <SelectItem value="INACTIVE">Inactivo</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-end gap-2">
              <Button
                variant="secondary"
                className="w-full"
                onClick={handlePreview}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Search className="w-4 h-4 mr-2" />
                )}
                Consultar
              </Button>
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-zinc-400">
              Formatos disponibles para descarga inmediata:
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="text-emerald-700 hover:text-emerald-800 border-emerald-200 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                onClick={() => handleExport('xlsx')}
                disabled={isExporting}
              >
                <FileSpreadsheet className="w-4 h-4 mr-2 text-emerald-600" />
                Exportar Excel (.xlsx)
              </Button>
              <Button
                variant="outline"
                className="text-rose-700 hover:text-rose-800 border-rose-200 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                onClick={() => handleExport('pdf')}
                disabled={isExporting}
              >
                <FileText className="w-4 h-4 mr-2 text-rose-600" />
                Exportar PDF (.pdf)
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary KPI Bar for Movements */}
      {selectedReport === 'movements' && reportData?.summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-4 border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Total Operaciones</p>
            <p className="text-xl font-bold mt-1">
              {reportData.summary.totalMovements}
            </p>
          </Card>
          <Card className="p-4 border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Total Depósitos</p>
            <p className="text-xl font-bold text-green-600 mt-1">
              ${reportData.summary.totalDeposits}
            </p>
          </Card>
          <Card className="p-4 border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Total Retiros</p>
            <p className="text-xl font-bold text-rose-600 mt-1">
              ${reportData.summary.totalWithdrawals}
            </p>
          </Card>
          <Card className="p-4 border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Flujo Neto</p>
            <p className="text-xl font-bold text-indigo-600 mt-1">
              ${reportData.summary.netFlow}
            </p>
          </Card>
        </div>
      )}

      {/* Report Data Preview Table */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardHeader>
          <CardTitle className="text-base flex items-center justify-between">
            <span>Vista Previa del Reporte</span>
            <span className="text-xs text-zinc-400 font-normal">
              {reportData?.data
                ? `Mostrando ${reportData.data.length} registros`
                : 'Sin datos'}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-16 text-center text-zinc-500">
              <Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin text-zinc-400" />
              <p className="text-sm font-medium">Cargando reporte...</p>
            </div>
          ) : reportData?.data && reportData.data.length > 0 ? (
            <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-sm text-left">
                {selectedReport === 'movements' && (
                  <>
                    <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="px-4 py-3">Tipo</th>
                        <th className="px-4 py-3">Monto</th>
                        <th className="px-4 py-3">Cuenta</th>
                        <th className="px-4 py-3">Cliente</th>
                        <th className="px-4 py-3">Cajero</th>
                        <th className="px-4 py-3">Observaciones</th>
                        <th className="px-4 py-3">Fecha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {reportData.data.map((row: any) => (
                        <tr
                          key={row.id}
                          className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <td className="px-4 py-3">
                            {row.type === 'DEPOSIT' || row.type === 'LOAN_DISBURSEMENT' ? (
                              <Badge className="bg-green-100 text-green-800 dark:bg-green-900/60 dark:text-green-200">
                                {row.type === 'LOAN_DISBURSEMENT' ? 'Desembolso' : 'Depósito'}
                              </Badge>
                            ) : (
                              <Badge className="bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200">
                                {row.type === 'LOAN_PAYMENT' ? 'Pago Cuota' : 'Retiro'}
                              </Badge>
                            )}
                          </td>
                          <td
                            className={`px-4 py-3 font-bold ${
                              row.type === 'DEPOSIT' || row.type === 'LOAN_DISBURSEMENT'
                                ? 'text-green-600'
                                : 'text-rose-600'
                            }`}
                          >
                            ${row.amount ?? '0.00'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">
                            {row.accountNumber || '-'}
                          </td>
                          <td className="px-4 py-3">{row.clientName || '-'}</td>
                          <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                            {row.cashier || '-'}
                          </td>
                          <td className="px-4 py-3 text-zinc-500 text-xs">
                            {row.observations || '-'}
                          </td>
                          <td className="px-4 py-3 text-zinc-500 text-xs">
                            {row.createdAt && !Number.isNaN(new Date(row.createdAt).getTime())
                              ? new Date(row.createdAt).toLocaleDateString('es-EC')
                              : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}

                {selectedReport === 'clients' && (
                  <>
                    <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="px-4 py-3">Identificación</th>
                        <th className="px-4 py-3">Nombre Completo</th>
                        <th className="px-4 py-3">Teléfono</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-4 py-3">N° Cuentas</th>
                        <th className="px-4 py-3">Saldo Total</th>
                        <th className="px-4 py-3">Registro</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {reportData.data.map((row: any) => (
                        <tr
                          key={row.id}
                          className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <td className="px-4 py-3 font-mono text-xs">
                            {row.identificationType ? `${row.identificationType}: ` : ''}{row.identificationNumber || '-'}
                          </td>
                          <td className="px-4 py-3 font-medium">
                            {row.fullName || '-'}
                          </td>
                          <td className="px-4 py-3 text-zinc-500">
                            {row.phone || '-'}
                          </td>
                          <td className="px-4 py-3 text-zinc-500">
                            {row.email || '-'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                row.status === 'ACTIVE'
                                  ? 'default'
                                  : 'secondary'
                              }
                            >
                              {row.status || '-'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {row.accountsCount ?? 0}
                          </td>
                          <td className="px-4 py-3 font-bold text-emerald-600">
                            ${row.totalBalance ?? '0.00'}
                          </td>
                          <td className="px-4 py-3 text-zinc-500 text-xs">
                            {row.createdAt && !Number.isNaN(new Date(row.createdAt).getTime())
                              ? new Date(row.createdAt).toLocaleDateString('es-EC')
                              : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}

                {selectedReport === 'accounts' && (
                  <>
                    <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="px-4 py-3">N° Cuenta</th>
                        <th className="px-4 py-3">Cliente</th>
                        <th className="px-4 py-3">Identificación</th>
                        <th className="px-4 py-3">Saldo</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-4 py-3">Fecha de Apertura</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {reportData.data.map((row: any) => (
                        <tr
                          key={row.id}
                          className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <td className="px-4 py-3 font-mono font-medium">
                            {row.accountNumber || '-'}
                          </td>
                          <td className="px-4 py-3">{row.clientName || '-'}</td>
                          <td className="px-4 py-3 font-mono text-xs text-zinc-500">
                            {row.clientIdentification || '-'}
                          </td>
                          <td className="px-4 py-3 font-bold text-emerald-600">
                            ${row.balance ?? '0.00'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                row.status === 'ACTIVE'
                                  ? 'default'
                                  : 'secondary'
                              }
                            >
                              {row.status || '-'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-zinc-500 text-xs">
                            {row.openedAt && !Number.isNaN(new Date(row.openedAt).getTime())
                              ? new Date(row.openedAt).toLocaleDateString('es-EC')
                              : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}

                {/* 4. Cash Registers Headers */}
                {selectedReport === 'cash-registers' && (
                  <>
                    <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="px-4 py-3">Cajero</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-4 py-3">Saldo Inicial</th>
                        <th className="px-4 py-3">Saldo Cierre/Actual</th>
                        <th className="px-4 py-3">Movimientos</th>
                        <th className="px-4 py-3">Apertura</th>
                        <th className="px-4 py-3">Cierre</th>
                        <th className="px-4 py-3">Observaciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {reportData.data.map((row: any) => (
                        <tr
                          key={row.id}
                          className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <td className="px-4 py-3 font-medium">
                            {row.cashier || '-'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              className={
                                row.status === 'OPEN'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                                  : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
                              }
                            >
                              {row.status === 'OPEN' ? 'ABIERTA' : 'CERRADA'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 font-mono">${row.openingBalance ?? '0.00'}</td>
                          <td className="px-4 py-3 font-mono font-bold text-emerald-600">
                            ${row.closingBalance ?? '0.00'}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {row.movementsCount ?? 0}
                          </td>
                          <td className="px-4 py-3 text-zinc-500 text-xs">
                            {row.openedAt && !Number.isNaN(new Date(row.openedAt).getTime())
                              ? new Date(row.openedAt).toLocaleString('es-EC')
                              : '-'}
                          </td>
                          <td className="px-4 py-3 text-zinc-500 text-xs">
                            {row.closedAt && row.closedAt !== '-' && !Number.isNaN(new Date(row.closedAt).getTime())
                              ? new Date(row.closedAt).toLocaleString('es-EC')
                              : '-'}
                          </td>
                          <td className="px-4 py-3 text-zinc-500 text-xs">
                            {row.observations || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}
                {/* 5. Loans Report */}
                {selectedReport === 'loans' && (
                  <>
                    <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="px-4 py-3">N° Préstamo</th>
                        <th className="px-4 py-3">Socio</th>
                        <th className="px-4 py-3">Línea</th>
                        <th className="px-4 py-3 text-right">Monto</th>
                        <th className="px-4 py-3 text-right">Saldo Capital</th>
                        <th className="px-4 py-3 text-center">Tasa / Cuotas</th>
                        <th className="px-4 py-3 text-center">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {reportData.data.map((row: any) => (
                        <tr
                          key={row.id}
                          className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <td className="px-4 py-3 font-mono text-xs font-semibold">
                            {row.loanNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div>{row.clientName}</div>
                            <div className="font-mono text-xs text-zinc-500">
                              {row.clientDni}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs">{row.productName}</td>
                          <td className="px-4 py-3 text-right font-mono">
                            ${row.principalAmount}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600">
                            ${row.outstandingPrincipal}
                          </td>
                          <td className="px-4 py-3 text-center font-mono text-xs">
                            {row.interestRate} • {row.termCount}c
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Badge variant="outline">{row.status}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}

                {/* 6. Loan Delinquency Report */}
                {selectedReport === 'loan-delinquency' && (
                  <>
                    <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="px-4 py-3">N° Préstamo</th>
                        <th className="px-4 py-3">Socio</th>
                        <th className="px-4 py-3">Línea</th>
                        <th className="px-4 py-3 text-right">Saldo Capital</th>
                        <th className="px-4 py-3 text-center">Cuotas Venc.</th>
                        <th className="px-4 py-3 text-center">Días Mora</th>
                        <th className="px-4 py-3 text-center">Tramo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {reportData.data.map((row: any) => (
                        <tr
                          key={row.id}
                          className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <td className="px-4 py-3 font-mono text-xs font-semibold">
                            {row.loanNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div>{row.clientName}</div>
                            <div className="font-mono text-xs text-zinc-500">
                              {row.clientDni}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs">{row.productName}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-rose-600">
                            ${row.outstandingPrincipal}
                          </td>
                          <td className="px-4 py-3 text-center font-mono">
                            {row.overdueInstallments}
                          </td>
                          <td className="px-4 py-3 text-center font-mono font-semibold text-rose-600">
                            {row.daysPastDue} días
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200">
                              {row.bucket}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}
              </table>
            </div>
          ) : (
            <div className="py-16 text-center text-zinc-500">
              <Calendar className="w-8 h-8 mx-auto mb-2 text-zinc-300 dark:text-zinc-700" />
              <p className="text-sm font-medium">
                No se encontraron registros para los filtros seleccionados.
              </p>
              <p className="text-xs text-zinc-400">
                Prueba ajustando el rango de fechas o los filtros de búsqueda.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
