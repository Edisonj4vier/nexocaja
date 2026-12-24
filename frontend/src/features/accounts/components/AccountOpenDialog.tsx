import { useState, useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { UppercaseInput } from '@/components/ui/uppercase-input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/stores/toast.store';
import { useFinancialProducts } from '../hooks/useFinancialProducts';
import type { Client } from '@/types';
import api from '@/lib/axios';
import { cn, formatCurrency, getApiErrorMessage } from '@/lib/utils';
import { validateEcuadorianCedula } from '@/utils/ecuadorianIdValidator';
import {
  Wallet,
  User,
  Users,
  Search,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';

const beneficiarySchema = z.object({
  fullName: z.string().min(2, 'Nombre requerido'),
  identificationNumber: z.string().optional(),
  relationship: z.string().min(1, 'Parentesco requerido'),
  percentage: z.coerce.number().min(0.01).max(100),
});

const EMPTY_ACCOUNT_DEFAULTS = {
  clientId: '',
  productId: '',
  agency: 'Matriz',
  beneficiaries: [] as Array<{
    fullName: string;
    identificationNumber?: string;
    relationship: string;
    percentage: number;
  }>,
};

function sumPercentageBasisPoints(items: Array<{ percentage: number }>): number {
  return items.reduce((sum, b) => sum + Math.round((Number(b.percentage) || 0) * 100), 0);
}

const accountSchema = z
  .object({
    clientId: z.string().min(1, 'Debe seleccionar un socio'),
    productId: z.string().min(1, 'Debe seleccionar un producto financiero'),
    agency: z.string().default('Matriz'),
    beneficiaries: z.array(beneficiarySchema).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.beneficiaries && data.beneficiaries.length > 0) {
      const totalBp = sumPercentageBasisPoints(data.beneficiaries);
      if (totalBp !== 10000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['beneficiaries'],
          message: `La suma de porcentajes de beneficiarios debe ser exactamente 100% (actual: ${(totalBp / 100).toFixed(2)}%)`,
        });
      }
    }
  });

type AccountFormValues = z.infer<typeof accountSchema>;

interface AccountOpenDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedClient?: Client | null;
  onSuccess?: () => void;
}

export function AccountOpenDialog({
  open,
  onOpenChange,
  preselectedClient,
  onSuccess,
}: AccountOpenDialogProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { products, isLoading: isLoadingProducts, error: productsError } = useFinancialProducts();
  const productsList = Array.isArray(products)
    ? products.filter((p) => !p.status || p.status === 'ACTIVE')
    : [];

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Client[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  const [beneficiaries, setBeneficiaries] = useState<
    Array<{ fullName: string; identificationNumber?: string; relationship: string; percentage: number }>
  >([]);
  const [newBenName, setNewBenName] = useState('');
  const [newBenId, setNewBenId] = useState('');
  const [newBenRelation, setNewBenRelation] = useState('');
  const [newBenPercentage, setNewBenPercentage] = useState('100');

  const form = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema) as Resolver<AccountFormValues>,
    defaultValues: EMPTY_ACCOUNT_DEFAULTS,
  });

  useEffect(() => {
    if (open) {
      setStep(1);
      setBeneficiaries([]);
      setNewBenName('');
      setNewBenId('');
      setNewBenRelation('');
      setNewBenPercentage('100');
      setSearchQuery('');
      setSearchResults([]);
      form.reset(EMPTY_ACCOUNT_DEFAULTS);
      form.clearErrors();

      if (preselectedClient && preselectedClient.status === 'ACTIVE') {
        setSelectedClient(preselectedClient);
        form.setValue('clientId', preselectedClient.id);
        setStep(2);
      } else {
        setSelectedClient(null);
      }
    }
  }, [open, preselectedClient, form]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length >= 2) {
        setIsSearching(true);
        try {
          const res = await api.get(
            `/clients?search=${encodeURIComponent(searchQuery)}&status=ACTIVE&limit=10`,
          );
          const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
          setSearchResults(list.filter((c: Client) => c.status === 'ACTIVE'));
        } catch {
          setSearchResults([]);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSearchResults([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectClient = (client: Client) => {
    if (client.status !== 'ACTIVE') {
      toast.error('Socio no habilitado', 'Solo socios activos pueden aperturar cuentas.');
      return;
    }
    setSelectedClient(client);
    form.setValue('clientId', client.id, { shouldValidate: true });
    form.clearErrors('clientId');
    setSearchQuery('');
    setSearchResults([]);
  };

  const totalBasisPoints = sumPercentageBasisPoints(beneficiaries);
  const totalPercentage = totalBasisPoints / 100;

  const handleBeneficiaryKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddBeneficiary();
    }
  };

  const handleAddBeneficiary = () => {
    if (!newBenName.trim() || !newBenRelation.trim() || !newBenPercentage) return;
    const perc = Number(newBenPercentage);
    if (Number.isNaN(perc) || perc <= 0) {
      toast.error('Porcentaje inválido', 'El porcentaje debe ser mayor a 0%.');
      return;
    }
    const nextBp = totalBasisPoints + Math.round(perc * 100);
    if (nextBp > 10000) {
      toast.error(
        'Porcentaje excedido',
        `El total no puede superar 100% (disponible: ${((10000 - totalBasisPoints) / 100).toFixed(2)}%).`,
      );
      return;
    }

    const cleanBenId = newBenId.trim();
    if (cleanBenId) {
      if (/^\d{10}$/.test(cleanBenId)) {
        const check = validateEcuadorianCedula(cleanBenId);
        if (!check.isValid) {
          toast.error('Cédula de beneficiario inválida', check.error || 'Verifica los 10 dígitos.');
          return;
        }
      } else if (!/^[a-zA-Z0-9]{5,20}$/.test(cleanBenId)) {
        toast.error(
          'Identificación inválida',
          'La identificación del beneficiario debe ser una cédula de 10 dígitos o pasaporte válido.',
        );
        return;
      }

      if (beneficiaries.some((b) => b.identificationNumber === cleanBenId)) {
        toast.error('Beneficiario duplicado', 'Ya existe un beneficiario con esa identificación.');
        return;
      }
    }

    const updated = [
      ...beneficiaries,
      {
        fullName: newBenName.trim().toUpperCase(),
        identificationNumber: cleanBenId || undefined,
        relationship: newBenRelation.trim().toUpperCase(),
        percentage: Math.round(perc * 100) / 100,
      },
    ];
    setBeneficiaries(updated);
    form.setValue('beneficiaries', updated, { shouldValidate: true });
    setNewBenName('');
    setNewBenId('');
    setNewBenRelation('');

    const remBp = Math.max(0, 10000 - sumPercentageBasisPoints(updated));
    setNewBenPercentage(remBp > 0 ? String(remBp / 100) : '');
  };

  const handleRemoveBeneficiary = (index: number) => {
    const updated = beneficiaries.filter((_, i) => i !== index);
    setBeneficiaries(updated);
    form.setValue('beneficiaries', updated, { shouldValidate: true });

    const remBp = Math.max(0, 10000 - sumPercentageBasisPoints(updated));
    setNewBenPercentage(remBp > 0 ? String(remBp / 100) : '');
  };

  const selectedProductId = form.watch('productId');
  const selectedProduct = productsList.find((p) => p.id === selectedProductId);

  const handleNext = async () => {
    if (step === 1) {
      if (!selectedClient) {
        form.setError('clientId', { message: 'Seleccione un socio' });
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!selectedProductId) {
        form.setError('productId', { message: 'Seleccione un producto financiero' });
        return;
      }
      setStep(3);
    }
  };

  const handlePrev = () => {
    if (step === 2 && preselectedClient) return;
    if (step > 1) setStep((prev) => prev - 1);
  };

  const onSubmit = async (values: AccountFormValues) => {
    if (step < 3) {
      await handleNext();
      return;
    }

    if (beneficiaries.length > 0 && totalBasisPoints !== 10000) {
      toast.error(
        'Porcentajes de beneficiarios incompletos',
        `Los beneficiarios asignados deben sumar exactamente 100% (actualmente suma ${totalPercentage}%).`,
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        clientId: values.clientId,
        productId: values.productId,
        agency: values.agency || 'Matriz',
        beneficiaries,
      };
      const response = await api.post('/accounts', payload);
      const newAccount = response.data;
      onOpenChange(false);
      onSuccess?.();
      const clientName = selectedClient
        ? `${selectedClient.lastName} ${selectedClient.firstName}`
        : 'el socio';
      const minOpen = Number(selectedProduct?.minOpeningAmount || 0);
      const companionAccount = newAccount.companionAccount as
        | { accountNumber?: string }
        | undefined;
      if (companionAccount?.accountNumber) {
        toast.success(
          '¡Cuentas Aperturadas ($15.00)!',
          `Ahorro Capital de Trabajo N° ${newAccount.accountNumber || ''} ($10.00) y Certificado de Aportación N° ${companionAccount.accountNumber} ($5.00) creados para ${clientName}.`,
          {
            action: {
              label: 'Ver Cuenta',
              onClick: () => navigate(`/app/accounts/${newAccount.id}`),
            },
          },
        );
      } else {
        toast.success(
          '¡Cuenta Aperturada en $0.00!',
          `Cuenta N° ${newAccount.accountNumber || ''} creada para ${clientName}.${
            minOpen > 0
              ? ` Realiza el depósito inicial mínimo de ${formatCurrency(minOpen)} en Ventanilla de Caja.`
              : ''
          }`,
          {
            action: {
              label: 'Ver Cuenta',
              onClick: () => navigate(`/app/accounts/${newAccount.id}`),
            },
          },
        );
      }
    } catch (err: unknown) {
      toast.error(
        'Error al aperturar cuenta',
        getApiErrorMessage(err, 'Error en el servidor'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        preventOutsideClose
        className="w-[96vw] max-w-[96vw] sm:max-w-3xl lg:max-w-4xl max-h-[92vh] overflow-y-auto overflow-x-hidden p-5 sm:p-7"
      >
        <DialogHeader className="border-b border-slate-100 dark:border-zinc-800 pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Wallet className="w-5 h-5 text-emerald-600 shrink-0" />
            <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Apertura de Cuenta Financiera
            </DialogTitle>
            <Badge
              variant="outline"
              className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold px-2 py-0.5"
            >
              Paso {step} de 3
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Asignación de producto financiero y libreta de ahorros sin redundancia de datos.
          </p>

          <div className="grid grid-cols-3 gap-2 pt-2.5">
            {[
              { id: 1, label: 'Titular Socio' },
              { id: 2, label: 'Producto Financiero' },
              { id: 3, label: 'Beneficiarios & Depósito' },
            ].map((s) => {
              const isActive = step === s.id;
              const isCompleted = step > s.id;

              return (
                <div
                  key={s.id}
                  className={cn(
                    'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all select-none',
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-semibold'
                      : isCompleted
                      ? 'bg-zinc-100/70 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 font-medium'
                      : 'bg-zinc-50 dark:bg-zinc-900/40 text-zinc-400 dark:text-zinc-600'
                  )}
                >
                  <span
                    className={cn(
                      'w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0',
                      isActive
                        ? 'bg-emerald-600 text-white'
                        : isCompleted
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
                        : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                    )}
                  >
                    {isCompleted ? '✓' : s.id}
                  </span>
                  <span className="truncate">{s.label}</span>
                </div>
              );
            })}
          </div>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                if (step < 3) {
                  void handleNext();
                }
              }
            }}
            className="space-y-6 pt-2"
          >
            {/* PASO 1: SELECCIONAR SOCIO */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="client-search-input"
                    className="text-xs font-bold text-slate-800 dark:text-zinc-200 block mb-1"
                  >
                    Buscar Socio por Cédula, Código o Nombres
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <Input
                      id="client-search-input"
                      placeholder="Ej. 1712345678 o SOC-000101 o Edison Pérez..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 h-9 text-xs"
                    />
                  </div>

                  {isSearching && (
                    <p className="text-[11px] text-slate-400 mt-1">Buscando socios...</p>
                  )}

                  {searchResults.length > 0 && (
                    <div className="mt-2 border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden shadow-xs">
                      {searchResults.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectClient(c)}
                          className="w-full text-left p-3 hover:bg-emerald-50/60 cursor-pointer flex items-center justify-between text-xs transition-colors"
                        >
                          <div>
                            <p className="font-bold text-slate-800">
                              {c.lastName} {c.firstName}
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {c.identificationType}: {c.identificationNumber} • {c.memberCode || 'SOC-N/A'}
                            </p>
                          </div>
                          <Badge variant="outline" className="text-[10px] text-emerald-700 bg-emerald-50">
                            Seleccionar
                          </Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {selectedClient && (
                  <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                        <User className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {selectedClient.lastName} {selectedClient.firstName}
                        </p>
                        <p className="text-[11px] text-emerald-800 font-mono">
                          {selectedClient.identificationType}: {selectedClient.identificationNumber} • {selectedClient.memberCode}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-white text-emerald-700 font-semibold text-[10px]">
                      Socio Verificado
                    </Badge>
                  </div>
                )}
              </div>
            )}

            {/* PASO 2: PRODUCTO FINANCIERO */}
            {step === 2 && (
              <div className="space-y-4">
                {selectedClient && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Titular de la Cuenta:</span>
                      <strong className="text-slate-800">{selectedClient.lastName} {selectedClient.firstName}</strong>
                    </div>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {selectedClient.memberCode}
                    </Badge>
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-bold text-slate-800 mb-2">
                    Selecciona el Producto Financiero de Ahorro:
                  </h3>
                  {isLoadingProducts ? (
                    <p className="text-xs text-slate-400 py-4">Cargando productos financieros...</p>
                  ) : productsError ? (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                      {productsError}
                    </div>
                  ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {productsList.map((prod) => {
                      const isSelected = form.watch('productId') === prod.id;
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => {
                            form.setValue('productId', prod.id, { shouldValidate: true });
                            form.clearErrors('productId');
                          }}
                          className={`text-left p-4 rounded-xl border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-50/60 shadow-xs ring-2 ring-emerald-500/20'
                              : 'border-slate-200 hover:border-emerald-300 hover:bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-mono text-[10px] font-bold text-slate-400">
                              {prod.code}
                            </span>
                            {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                          </div>
                          <h4 className="text-xs font-bold text-slate-900">{prod.name}</h4>
                          <div className="mt-3 pt-2 border-t border-slate-100 flex justify-between text-[11px]">
                            <span className="text-slate-400">Tasa Interés:</span>
                            <strong className="text-emerald-700">{Number(prod.interestRate).toFixed(2)}%</strong>
                          </div>
                          <div className="flex justify-between text-[11px] mt-0.5">
                            <span className="text-slate-400">Primer Depósito Mín.:</span>
                            <span className="text-slate-700 font-semibold">{formatCurrency(prod.minOpeningAmount)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  )}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800 text-xs">
                  <div>
                    <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-bold tracking-wider">Producto</span>
                    <strong className="text-slate-800 dark:text-zinc-100">{selectedProduct?.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-bold tracking-wider">Tasa de Interés</span>
                    <strong className="text-emerald-600 dark:text-emerald-400 font-semibold">{Number(selectedProduct?.interestRate || 0).toFixed(2)}% anual</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-bold tracking-wider">Número de Cuenta</span>
                    <span className="font-mono text-slate-600 dark:text-zinc-400 font-semibold">Generado al guardar</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedProduct?.code === 'AH-BASICA' ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-xs">
                      <span className="font-bold text-emerald-800 dark:text-emerald-300 block">
                        Apertura Dual (Requiere caja abierta)
                      </span>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                        Si el socio aún no posee Certificado de Aportación, se abrirán
                        ambas cuentas automáticamente: <strong>$10.00</strong> en{' '}
                        <em>Ahorro Capital de Trabajo</em> y <strong>$5.00</strong> en{' '}
                        <em>Certificado de Aportación</em> (total <strong>$15.00</strong>).
                        Si ya posee certificado, la nueva cuenta se abrirá en <strong>$0.00</strong>.
                      </p>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-xs">
                      <span className="font-bold text-emerald-800 dark:text-emerald-300 block">
                        Saldo de Apertura: $0.00 (Control de Caja)
                      </span>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                        La libreta se apertura en $0.00. El primer depósito en efectivo
                        {Number(selectedProduct?.minOpeningAmount || 0) > 0
                          ? ` (mínimo ${formatCurrency(selectedProduct?.minOpeningAmount)})`
                          : ''}{' '}
                        se registra en Ventanilla de Caja con comprobante oficial.
                      </p>
                    </div>
                  )}

                  <FormField
                    control={form.control}
                    name="agency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                          Agencia Emisora
                        </FormLabel>
                        <FormControl>
                          <Input {...field} className="h-9 text-xs" readOnly />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                {/* BENEFICIARIOS */}
                <div className="border border-slate-200 dark:border-zinc-800 rounded-xl p-4 sm:p-5 bg-slate-50/50 dark:bg-zinc-900/40 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-zinc-100">
                          Beneficiarios de la Cuenta
                        </h4>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                        Designación en caso de fallecimiento (opcional). Si se asignan, deben sumar exactamente 100%.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      {beneficiaries.length === 0 ? (
                        <Badge
                          variant="outline"
                          className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                        >
                          0% (Opcional)
                        </Badge>
                      ) : totalPercentage === 100 ? (
                        <Badge
                          variant="outline"
                          className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60"
                        >
                          ✓ 100% Asignado
                        </Badge>
                      ) : totalPercentage < 100 ? (
                        <Badge
                          variant="outline"
                          className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60"
                        >
                          Falta {100 - totalPercentage}% ({totalPercentage}%)
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60"
                        >
                          Excede {totalPercentage - 100}% ({totalPercentage}%)
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        'h-full transition-all duration-300',
                        totalPercentage === 100
                          ? 'bg-emerald-600'
                          : totalPercentage > 100
                          ? 'bg-rose-500'
                          : 'bg-amber-500'
                      )}
                      style={{ width: `${Math.min(100, totalPercentage)}%` }}
                    />
                  </div>

                  {beneficiaries.length > 0 && (
                    <div className="space-y-2">
                      {beneficiaries.map((b, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between p-2.5 sm:p-3 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0">
                              {i + 1}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-xs text-slate-800 dark:text-zinc-200 truncate">
                                {b.fullName}
                              </p>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                                <span>
                                  Parentesco: <strong className="text-slate-700 dark:text-zinc-300">{b.relationship}</strong>
                                </span>
                                {b.identificationNumber && (
                                  <span>
                                    • C.I.: <strong className="font-mono text-slate-700 dark:text-zinc-300">{b.identificationNumber}</strong>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <Badge
                              variant="outline"
                              className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"
                            >
                              {b.percentage}%
                            </Badge>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveBeneficiary(i)}
                              className="h-7 w-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Eliminar beneficiario"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200/60 dark:border-zinc-800/80">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 block mb-2">
                      Agregar Beneficiario
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-4">
                        <label
                          htmlFor="beneficiary-name-input"
                          className="text-[10px] text-slate-400 dark:text-zinc-500 block mb-1"
                        >
                          Nombres y Apellidos
                        </label>
                        <UppercaseInput
                          id="beneficiary-name-input"
                          placeholder="Ej. Carmen Rodríguez"
                          value={newBenName}
                          onChange={(e) => setNewBenName(e.target.value)}
                          onKeyDown={handleBeneficiaryKeyDown}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="beneficiary-id-input"
                          className="text-[10px] text-slate-400 dark:text-zinc-500 block mb-1"
                        >
                          Cédula (Opcional)
                        </label>
                        <Input
                          id="beneficiary-id-input"
                          placeholder="10 dígitos"
                          maxLength={10}
                          value={newBenId}
                          onChange={(e) => setNewBenId(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          onKeyDown={handleBeneficiaryKeyDown}
                          className="h-9 text-xs font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="beneficiary-relation-input"
                          className="text-[10px] text-slate-400 dark:text-zinc-500 block mb-1"
                        >
                          Parentesco
                        </label>
                        <UppercaseInput
                          id="beneficiary-relation-input"
                          list="account-relationships-list"
                          placeholder="Ej. Cónyuge, Hijo/a"
                          value={newBenRelation}
                          onChange={(e) => setNewBenRelation(e.target.value)}
                          onKeyDown={handleBeneficiaryKeyDown}
                          className="h-9 text-xs"
                        />
                        <datalist id="account-relationships-list">
                          <option value="CÓNYUGE" />
                          <option value="HIJO/A" />
                          <option value="PADRE/MADRE" />
                          <option value="HERMANO/A" />
                          <option value="SOBRINO/A" />
                          <option value="NIETO/A" />
                          <option value="OTRO" />
                        </datalist>
                      </div>
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="beneficiary-percentage-input"
                          className="text-[10px] text-slate-400 dark:text-zinc-500 block mb-1"
                        >
                          Porcentaje (%)
                        </label>
                        <div className="relative">
                          <Input
                            id="beneficiary-percentage-input"
                            type="number"
                            min="1"
                            max="100"
                            placeholder="Ej. 50"
                            value={newBenPercentage}
                            onChange={(e) => setNewBenPercentage(e.target.value)}
                            onKeyDown={handleBeneficiaryKeyDown}
                            className="h-9 text-xs pr-6 font-mono font-medium"
                          />
                          <span className="absolute right-2 top-2.5 text-xs text-slate-400 pointer-events-none">%</span>
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <Button
                          type="button"
                          onClick={handleAddBeneficiary}
                          disabled={!newBenName.trim() || !newBenRelation.trim() || !newBenPercentage}
                          className="h-9 w-full bg-slate-800 hover:bg-slate-900 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-xs gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar</span>
                        </Button>
                      </div>
                    </div>
                  </div>

                  {beneficiaries.length > 0 && totalPercentage !== 100 && (
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        {totalPercentage < 100
                          ? `Falta asignar ${100 - totalPercentage}% para completar el 100% reglamentario.`
                          : `Los porcentajes exceden el límite en ${totalPercentage - 100}%. Debe sumar exactamente 100%.`}
                      </span>
                    </div>
                  )}

                  {beneficiaries.length > 0 && totalPercentage === 100 && (
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>Distribución del 100% de beneficiarios validada conforme a la normativa de la SEPS.</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 dark:border-zinc-800 pt-4">
              {step > 1 && (!preselectedClient || step > 2) ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePrev}
                  className="gap-1 text-xs"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </Button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  className="text-xs"
                >
                  Cancelar
                </Button>

                {step < 3 ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleNext}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 text-xs font-semibold"
                  >
                    Siguiente
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSubmitting || (beneficiaries.length > 0 && totalPercentage !== 100)}
                    onClick={() => {
                      form.handleSubmit(onSubmit)();
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 text-xs font-semibold shadow-xs"
                  >
                    {isSubmitting ? 'Aperturando...' : 'Confirmar y Aperturar Cuenta'}
                  </Button>
                )}
              </div>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
