import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import api from '@/lib/axios';
import { useLoans } from './hooks/useLoans';
import type { Client, Account } from '@/types';
import type {
  AmortizationMethod,
  LoanFrequency,
  LoanGuarantorInput,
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
import { useDebounce } from '@/hooks/useDebounce';
import { formatCurrency } from '@/lib/utils';
import { toast } from '@/stores/toast.store';

export default function LoanRequestPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isFromSimulator =
    searchParams.has('amount') || searchParams.has('term') || searchParams.has('productId');
  const {
    products,
    isSubmitting,
    fetchActiveProducts,
    simulateLoan,
    createLoan,
  } = useLoans();

  // Client search & selection
  const [clientSearch, setClientSearch] = useState('');
  const debouncedClientSearch = useDebounce(clientSearch, 350);
  const [clientResults, setClientResults] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientAccounts, setClientAccounts] = useState<Account[]>([]);
  const [disbursementAccountId, setDisbursementAccountId] = useState<string>('');

  // Loan conditions
  const [selectedProduct, setSelectedProduct] = useState<LoanProduct | null>(null);
  const [principalAmount, setPrincipalAmount] = useState<number>(1000);
  const [termCount, setTermCount] = useState<number>(12);
  const [interestRate, setInterestRate] = useState<number>(15);
  const [amortizationMethod, setAmortizationMethod] =
    useState<AmortizationMethod>('FRENCH');
  const [frequency, setFrequency] = useState<LoanFrequency>('MONTHLY');
  const [firstPaymentDate, setFirstPaymentDate] = useState<string>('');
  const [purpose, setPurpose] = useState<string>('');
  const [observations, setObservations] = useState<string>('');
  const [preview, setPreview] = useState<SimulateLoanResponse | null>(null);

  // Guarantors
  const [guarantors, setGuarantors] = useState<LoanGuarantorInput[]>([]);

  useEffect(() => {
    const paramProductId = searchParams.get('productId');
    const paramAmount = searchParams.get('amount');
    const paramTerm = searchParams.get('term');
    const paramRate = searchParams.get('rate');
    const paramMethod = searchParams.get('method') as AmortizationMethod | null;
    const paramFrequency = searchParams.get('frequency') as LoanFrequency | null;
    const paramFirstPaymentDate = searchParams.get('firstPaymentDate');

    fetchActiveProducts().then((list) => {
      if (list.length === 0) return;

      const matched = paramProductId
        ? list.find((p) => p.id === paramProductId)
        : undefined;
      const targetProduct = matched ?? list[0];
      setSelectedProduct(targetProduct);

      const resolvedAmount = paramAmount
        ? Number(paramAmount)
        : Math.max(1000, Number(targetProduct.minAmount));
      const resolvedTerm = paramTerm ? Number(paramTerm) : 12;
      const resolvedRate = paramRate
        ? Number(paramRate)
        : Number(targetProduct.interestRate);
      const resolvedMethod =
        paramMethod === 'FRENCH' || paramMethod === 'GERMAN'
          ? paramMethod
          : targetProduct.defaultAmortizationMethod;
      const resolvedFrequency =
        paramFrequency === 'MONTHLY' ||
        paramFrequency === 'BIWEEKLY' ||
        paramFrequency === 'WEEKLY'
          ? paramFrequency
          : 'MONTHLY';

      setPrincipalAmount(resolvedAmount);
      setTermCount(resolvedTerm);
      setInterestRate(resolvedRate);
      setAmortizationMethod(resolvedMethod);
      setFrequency(resolvedFrequency);
      if (paramFirstPaymentDate) {
        setFirstPaymentDate(paramFirstPaymentDate);
      }

      if (isFromSimulator) {
        simulateLoan({
          productId: matched?.id,
          principalAmount: resolvedAmount,
          termCount: resolvedTerm,
          interestRate: resolvedRate,
          amortizationMethod: resolvedMethod,
          frequency: resolvedFrequency,
          firstPaymentDate: paramFirstPaymentDate || undefined,
        })
          .then(setPreview)
          .catch(() => {});
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchActiveProducts]);

  useEffect(() => {
    if (!debouncedClientSearch.trim()) {
      setClientResults([]);
      return;
    }
    api
      .get<{ data: Client[] }>(`/clients?search=${encodeURIComponent(debouncedClientSearch)}&limit=6`)
      .then(({ data }) => {
        setClientResults(data.data ?? []);
      })
      .catch(() => {});
  }, [debouncedClientSearch]);

  const handleSelectClient = async (client: Client) => {
    setSelectedClient(client);
    setClientResults([]);
    setClientSearch('');
    setDisbursementAccountId('');
    try {
      const { data } = await api.get<{ data: Account[] }>(
        `/accounts?clientId=${client.id}&limit=20`,
      );
      const activeSavings = (data.data ?? []).filter(
        (a) => a.status === 'ACTIVE' && a.product?.type !== 'CONTRIBUTION',
      );
      setClientAccounts(activeSavings);
      if (activeSavings.length > 0) {
        setDisbursementAccountId(activeSavings[0].id);
      }
    } catch {
      setClientAccounts([]);
    }
  };

  const handleProductChange = (productId: string) => {
    const found = products.find((p) => p.id === productId);
    if (!found) return;
    setSelectedProduct(found);
    setInterestRate(Number(found.interestRate));
    setAmortizationMethod(found.defaultAmortizationMethod);
    if (principalAmount < Number(found.minAmount)) {
      setPrincipalAmount(Number(found.minAmount));
    }
    if (principalAmount > Number(found.maxAmount)) {
      setPrincipalAmount(Number(found.maxAmount));
    }
  };

  const handlePreview = async () => {
    if (!selectedProduct) return;
    try {
      const res = await simulateLoan({
        productId: selectedProduct.id,
        principalAmount: Number(principalAmount),
        termCount: Number(termCount),
        interestRate: Number(interestRate),
        amortizationMethod,
        frequency,
        firstPaymentDate: firstPaymentDate || undefined,
      });
      setPreview(res);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Error al previsualizar cuotas.');
    }
  };

  const addGuarantor = () => {
    setGuarantors((prev) => [
      ...prev,
      {
        fullName: '',
        identificationNumber: '',
        phone: '',
        relationship: '',
        monthlyIncome: undefined,
      },
    ]);
  };

  const updateGuarantor = (
    idx: number,
    field: keyof LoanGuarantorInput,
    value: string | number | undefined,
  ) => {
    setGuarantors((prev) =>
      prev.map((g, i) => (i === idx ? { ...g, [field]: value } : g)),
    );
  };

  const removeGuarantor = (idx: number) => {
    setGuarantors((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) {
      toast.error('Debes seleccionar un socio solicitante.');
      return;
    }
    if (!selectedProduct) {
      toast.error('Debes seleccionar un producto de crédito.');
      return;
    }

    try {
      const created = await createLoan({
        clientId: selectedClient.id,
        productId: selectedProduct.id,
        disbursementAccountId: disbursementAccountId || undefined,
        principalAmount: Number(principalAmount),
        termCount: Number(termCount),
        interestRate: Number(interestRate),
        amortizationMethod,
        frequency,
        firstPaymentDate: firstPaymentDate || undefined,
        purpose: purpose || undefined,
        observations: observations || undefined,
        guarantors: guarantors.filter(
          (g) => g.fullName.trim() && g.identificationNumber.trim(),
        ),
      });
      toast.success(`Solicitud ${created.loanNumber} registrada correctamente.`);
      navigate(`/app/loans/${created.id}`);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || 'Error al registrar la solicitud de crédito.',
      );
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/app/loans')}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              Nueva Solicitud de Crédito
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Registra una solicitud en estado Pendiente de Aprobación para revisión administrativa.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {isFromSimulator && (
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <Calculator className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>
              Condiciones precargadas desde el <strong>Simulador de Crédito</strong>. Selecciona el socio solicitante y confirma la solicitud.
            </span>
          </div>
        )}
        {/* Step 1: Socio y Cuenta de Desembolso */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-emerald-600" />
            1. Socio Solicitante y Cuenta de Acreditación
          </h2>

          {!selectedClient ? (
            <div className="space-y-2 relative">
              <Label>Buscar Socio (Nombre, Cédula o Código)</Label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Escribe cédula o apellido del socio..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  className="pl-9 rounded-lg"
                />
              </div>
              {clientResults.length > 0 && (
                <div className="border border-zinc-200 dark:border-zinc-700 rounded-lg divide-y divide-zinc-100 dark:divide-zinc-800 bg-white dark:bg-zinc-900 shadow-md">
                  {clientResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectClient(c)}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center justify-between text-sm"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-zinc-100">
                          {c.lastName} {c.firstName}
                        </span>
                        <span className="ml-2 font-mono text-xs text-slate-500">
                          {c.identificationNumber}
                        </span>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {c.status}
                      </Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-zinc-100">
                    {selectedClient.lastName} {selectedClient.firstName}
                  </span>
                  <Badge variant="outline" className="font-mono text-xs">
                    {selectedClient.identificationNumber}
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">
                  Aportaciones:{' '}
                  <span className="font-mono font-semibold">
                    {formatCurrency(selectedClient.totalContributions ?? 0)}
                  </span>{' '}
                  • Ingresos mensuales:{' '}
                  <span className="font-mono font-semibold">
                    {formatCurrency(selectedClient.monthlyIncome ?? 0)}
                  </span>
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedClient(null);
                  setClientAccounts([]);
                  setDisbursementAccountId('');
                }}
              >
                Cambiar Socio
              </Button>
            </div>
          )}

          {selectedClient && (
            <div className="space-y-1.5">
              <Label>Cuenta de Ahorros para Desembolso</Label>
              {clientAccounts.length === 0 ? (
                <p className="text-xs text-amber-600">
                  El socio no tiene cuentas de ahorro activas aún. Podrás seleccionar una al momento del desembolso.
                </p>
              ) : (
                <Select
                  value={disbursementAccountId}
                  onValueChange={setDisbursementAccountId}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Seleccionar cuenta de ahorros..." />
                  </SelectTrigger>
                  <SelectContent>
                    {clientAccounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.accountNumber} — {acc.product?.name ?? 'Ahorros'} (Saldo:{' '}
                        {formatCurrency(acc.balance)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </div>

        {/* Step 2: Producto y Condiciones */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-emerald-600" />
              2. Condiciones del Crédito
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePreview}
            >
              Previsualizar Cuota
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Producto de Crédito</Label>
              <Select
                value={selectedProduct?.id ?? ''}
                onValueChange={handleProductChange}
              >
                <SelectTrigger className="rounded-lg">
                  <SelectValue placeholder="Seleccionar línea..." />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Monto Solicitado (USD)</Label>
              <CurrencyInput
                className="rounded-lg"
                value={principalAmount}
                onValueChange={(val) => setPrincipalAmount(val === '' ? 0 : val)}
              />
              {selectedProduct && (
                <p className="text-[11px] text-slate-400">
                  {formatCurrency(selectedProduct.minAmount)} –{' '}
                  {formatCurrency(selectedProduct.maxAmount)}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>N° de Cuotas</Label>
              <Input
                type="number"
                className="font-mono rounded-lg"
                value={termCount}
                onChange={(e) => setTermCount(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Tasa Anual (%)</Label>
              <Input
                type="number"
                step="0.01"
                className="font-mono rounded-lg"
                value={interestRate}
                onChange={(e) => setInterestRate(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Sistema de Amortización</Label>
              <Select
                value={amortizationMethod}
                onValueChange={(v) => setAmortizationMethod(v as AmortizationMethod)}
              >
                <SelectTrigger className="rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FRENCH">Francés (Cuota Fija)</SelectItem>
                  <SelectItem value="GERMAN">Alemán (Capital Fijo)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Frecuencia de Pago</Label>
              <Select
                value={frequency}
                onValueChange={(v) => setFrequency(v as LoanFrequency)}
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

            <div className="space-y-1.5">
              <Label>Fecha Estimada 1er Pago (Opcional)</Label>
              <Input
                type="date"
                className="rounded-lg"
                value={firstPaymentDate}
                onChange={(e) => setFirstPaymentDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Destino / Propósito del Crédito</Label>
              <Input
                placeholder="Ej. Capital de trabajo para tienda de abarrotes"
                className="rounded-lg"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>
          </div>

          {preview && (
            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 text-xs">
              <div>
                <span className="text-slate-500 block">
                  {preview.summary.method === 'FRENCH' ? 'Cuota Fija' : '1ra Cuota'}
                </span>
                <span className="text-base font-bold font-mono text-emerald-600">
                  {formatCurrency(preview.summary.firstInstallmentAmount)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Interés Total</span>
                <span className="text-base font-bold font-mono text-amber-600">
                  {formatCurrency(preview.summary.totalInterest)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Total a Pagar</span>
                <span className="text-base font-bold font-mono text-slate-900 dark:text-zinc-100">
                  {formatCurrency(preview.summary.totalPayable)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Step 3: Garantes */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-600" />
              3. Garantes (Opcional)
            </h2>
            <Button type="button" variant="outline" size="sm" onClick={addGuarantor}>
              <Plus className="w-4 h-4 mr-1.5" />
              Agregar Garante
            </Button>
          </div>

          {guarantors.length === 0 ? (
            <p className="text-xs text-slate-500">
              No se han agregado garantes personales para esta solicitud.
            </p>
          ) : (
            <div className="space-y-3">
              {guarantors.map((g, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-5 gap-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30 items-end"
                >
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs">Nombre Completo</Label>
                    <Input
                      value={g.fullName}
                      onChange={(e) =>
                        updateGuarantor(idx, 'fullName', e.target.value)
                      }
                      placeholder="APELLIDOS NOMBRES"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Cédula</Label>
                    <Input
                      value={g.identificationNumber}
                      onChange={(e) =>
                        updateGuarantor(idx, 'identificationNumber', e.target.value)
                      }
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Parentesco</Label>
                    <Input
                      value={g.relationship}
                      onChange={(e) =>
                        updateGuarantor(idx, 'relationship', e.target.value)
                      }
                      placeholder="Cónyuge / Hermano"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="space-y-1 flex-1">
                      <Label className="text-xs">Teléfono</Label>
                      <Input
                        value={g.phone ?? ''}
                        onChange={(e) =>
                          updateGuarantor(idx, 'phone', e.target.value)
                        }
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeGuarantor(idx)}
                      className="text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Observaciones</Label>
            <Input
              placeholder="Notas internas de la solicitud..."
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
            />
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/app/loans')}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !selectedClient || !selectedProduct}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <CheckCircle2 className="w-4 h-4 mr-2" />
            {isSubmitting ? 'Registrando...' : 'Enviar Solicitud de Crédito'}
          </Button>
        </div>
      </form>
    </div>
  );
}
