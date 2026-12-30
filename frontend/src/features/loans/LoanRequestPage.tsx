import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import api from '@/lib/axios';
import { getApiErrorMessage } from '@/lib/utils';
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ClientSearchModal } from '@/components/clients/ClientSearchModal';
import { formatCurrency } from '@/lib/utils';
import { toast } from '@/stores/toast.store';

const OTHER_RELATIONSHIP = 'Otro (especificar)';
const RELATIONSHIP_GROUPS = [
  {
    label: '1. Pareja (Cónyuge o Conviviente)',
    options: [
      'Cónyuge (Esposo / Esposa)',
      'Unión de hecho / Conviviente / Pareja',
    ],
  },
  {
    label: '2. Familiares directos (Consanguinidad)',
    options: [
      'Padre',
      'Madre',
      'Hijo / Hija',
      'Hermano / Hermana',
      'Abuelo / Abuela',
      'Nieto / Nieta',
      'Tío / Tía',
      'Sobrino / Sobrina',
      'Primo / Prima',
    ],
  },
  {
    label: '3. Familiares políticos (Afinidad)',
    options: [
      'Suegro / Suegra',
      'Yerno / Nuera',
      'Cuñado / Cuñada',
      'Padrastro / Madrastra',
      'Hijastro / Hijastra',
    ],
  },
  {
    label: '4. Referencias no familiares / Otros',
    options: [
      'Amigo / Amiga',
      'Vecino / Vecina',
      'Compañero / Compañera de trabajo',
      'Jefe / Supervisor',
      'Socio / Socia',
      'Tutor / Tutora legal',
      OTHER_RELATIONSHIP,
    ],
  },
];
const KNOWN_RELATIONSHIPS = new Set(
  RELATIONSHIP_GROUPS.flatMap((grp) => grp.options),
);

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function RelationshipSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const isOther =
    value === OTHER_RELATIONSHIP ||
    (value !== '' && !KNOWN_RELATIONSHIPS.has(value));
  const selectedLabel = isOther ? OTHER_RELATIONSHIP : value;

  const q = normalizeSearch(query);
  const filteredGroups = RELATIONSHIP_GROUPS.map((group) => ({
    ...group,
    options: q
      ? group.options.filter(
          (opt) =>
            normalizeSearch(opt).includes(q) ||
            normalizeSearch(group.label).includes(q),
        )
      : group.options,
  })).filter((group) => group.options.length > 0);

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery('');
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none hover:bg-slate-50 dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 cursor-pointer"
          >
            <span
              className={
                selectedLabel
                  ? 'truncate text-left'
                  : 'truncate text-left text-muted-foreground'
              }
            >
              {selectedLabel || 'Seleccionar...'}
            </span>
            <ChevronDown className="size-4 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          avoidCollisions={false}
          align="start"
          className="w-72 p-0 rounded-xl overflow-hidden"
        >
          <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 px-3 py-2">
            <Search className="size-4 shrink-0 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar parentesco..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="h-56 overflow-y-auto p-1">
            {filteredGroups.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                Sin resultados.
              </p>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.label} className="mb-1 last:mb-0">
                  <div className="px-2 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    {group.label}
                  </div>
                  {group.options.map((option) => {
                    const active = selectedLabel === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          onChange(option);
                          setOpen(false);
                          setQuery('');
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <span className="truncate">{option}</span>
                        {active && (
                          <Check className="size-4 shrink-0 text-emerald-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
      {isOther && (
        <Input
          value={value === OTHER_RELATIONSHIP ? '' : value}
          onChange={(e) => onChange(e.target.value || OTHER_RELATIONSHIP)}
          placeholder="Especifique parentesco"
        />
      )}
    </>
  );
}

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
  const [clientModalOpen, setClientModalOpen] = useState(false);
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
  const [guarantorModalOpen, setGuarantorModalOpen] = useState(false);
  const [editingGuarantorIdx, setEditingGuarantorIdx] = useState<number | null>(
    null,
  );

  const handleSelectClient = async (client: Client) => {
    setSelectedClient(client);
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

  useEffect(() => {
    const paramClientId = searchParams.get('clientId');
    const paramProductId = searchParams.get('productId');
    const paramAmount = searchParams.get('amount');
    const paramTerm = searchParams.get('term');
    const paramRate = searchParams.get('rate');
    const paramMethod = searchParams.get('method') as AmortizationMethod | null;
    const paramFrequency = searchParams.get('frequency') as LoanFrequency | null;
    const paramFirstPaymentDate = searchParams.get('firstPaymentDate');

    if (paramClientId) {
      api
        .get<Client>(`/clients/${paramClientId}`)
        .then(({ data }) => {
          if (data?.id) {
            void handleSelectClient(data);
          }
        })
        .catch(() => {});
    }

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
        paramMethod === 'FRENCH' ||
        paramMethod === 'GERMAN' ||
        paramMethod === 'FLAT'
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
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Error al previsualizar cuotas.'));
    }
  };

  const openGuarantorModal = (idx: number | null) => {
    setEditingGuarantorIdx(idx);
    setGuarantorModalOpen(true);
  };

  const handleSelectGuarantor = (client: Client) => {
    if (selectedClient && client.id === selectedClient.id) {
      toast.error('El socio solicitante no puede ser su propio garante.');
      return;
    }
    if (
      guarantors.some(
        (g, i) => i !== editingGuarantorIdx && g.clientId === client.id,
      )
    ) {
      toast.error('Esta persona ya fue agregada como garante.');
      return;
    }
    const fullName =
      client.personType === 'LEGAL' && client.tradeName
        ? client.tradeName
        : `${client.lastName} ${client.firstName}`.trim();
    const mapped: LoanGuarantorInput = {
      clientId: client.id,
      fullName,
      identificationNumber: client.identificationNumber,
      phone: client.phone ?? client.secondaryPhone ?? '',
      relationship:
        editingGuarantorIdx !== null
          ? guarantors[editingGuarantorIdx]?.relationship ?? ''
          : '',
      monthlyIncome:
        client.monthlyIncome != null && client.monthlyIncome !== ''
          ? Number(client.monthlyIncome)
          : undefined,
    };
    setGuarantors((prev) =>
      editingGuarantorIdx !== null
        ? prev.map((g, i) => (i === editingGuarantorIdx ? mapped : g))
        : [...prev, mapped],
    );
    setEditingGuarantorIdx(null);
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
    } catch (err: unknown) {
      toast.error(
        getApiErrorMessage(err, 'Error al registrar la solicitud de crédito.'),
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
            <div className="space-y-2">
              <Label>Socio Solicitante</Label>
              <button
                type="button"
                onClick={() => setClientModalOpen(true)}
                className="w-full h-10 px-3.5 rounded-lg border border-input bg-background hover:bg-slate-50 dark:hover:bg-zinc-900 flex items-center justify-between text-sm text-slate-500 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400" />
                  <span>Buscar socio por código, cédula o nombre...</span>
                </span>
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Abrir lista
                </span>
              </button>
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
                  Ahorro Capital de Trabajo:{' '}
                  <span className="font-mono font-semibold">
                    {formatCurrency(
                      clientAccounts
                        .filter((a) => a.product?.code === 'AH-BASICA')
                        .reduce((sum, a) => sum + Number(a.balance || 0), 0),
                    )}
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
                onClick={() => setClientModalOpen(true)}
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
                  <SelectItem value="FLAT">Directo (Sobre Capital Inicial)</SelectItem>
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
                  {preview.summary.method === 'GERMAN' ? '1ra Cuota' : 'Cuota Fija'}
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openGuarantorModal(null)}
            >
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
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={g.fullName}
                        onChange={(e) =>
                          updateGuarantor(idx, 'fullName', e.target.value)
                        }
                        placeholder="APELLIDOS NOMBRES"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="shrink-0"
                        onClick={() => openGuarantorModal(idx)}
                        title="Seleccionar persona"
                      >
                        <Search className="w-4 h-4" />
                      </Button>
                    </div>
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
                    <RelationshipSelect
                      value={g.relationship}
                      onChange={(v) => updateGuarantor(idx, 'relationship', v)}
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

      <ClientSearchModal
        open={clientModalOpen}
        onOpenChange={setClientModalOpen}
        onSelect={handleSelectClient}
        selectedClientId={selectedClient?.id}
        statusFilter="ACTIVE"
      />

      <ClientSearchModal
        open={guarantorModalOpen}
        onOpenChange={(open) => {
          setGuarantorModalOpen(open);
          if (!open) setEditingGuarantorIdx(null);
        }}
        onSelect={handleSelectGuarantor}
        selectedClientId={
          editingGuarantorIdx !== null
            ? guarantors[editingGuarantorIdx]?.clientId
            : undefined
        }
        statusFilter="ACTIVE"
      />
    </div>
  );
}
