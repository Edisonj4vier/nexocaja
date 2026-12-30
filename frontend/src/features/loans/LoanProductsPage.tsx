import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Layers, Pencil, Plus } from 'lucide-react';
import { useLoans } from './hooks/useLoans';
import { getApiErrorMessage } from '@/lib/utils';
import type { AmortizationMethod, LoanProduct } from '@/types/loan';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { getUserRoleName } from '@/lib/utils';

const productSchema = z.object({
  code: z.string().min(2, 'Código requerido'),
  name: z.string().min(3, 'Nombre requerido'),
  description: z.string().optional(),
  minAmount: z.coerce.number().min(1),
  maxAmount: z.coerce.number().min(1),
  minTermMonths: z.coerce.number().int().min(1),
  maxTermMonths: z.coerce.number().int().min(1),
  interestRate: z.coerce.number().min(0).max(100),
  lateFeeRate: z.coerce.number().min(0).max(100),
  graceDays: z.coerce.number().int().min(0).max(90),
  defaultAmortizationMethod: z.enum(['FRENCH', 'GERMAN', 'FLAT']),
  minContributionRatio: z.coerce.number().min(0).max(100),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

type ProductFormValues = z.infer<typeof productSchema>;

export default function LoanProductsPage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = getUserRoleName(user) === 'ADMIN';

  const {
    products,
    isLoadingProducts,
    isSubmitting,
    fetchAllProducts,
    fetchActiveProducts,
    createProduct,
    updateProduct,
  } = useLoans();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<LoanProduct | null>(null);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as Resolver<ProductFormValues>,
    defaultValues: {
      code: '',
      name: '',
      description: '',
      minAmount: 100,
      maxAmount: 10000,
      minTermMonths: 3,
      maxTermMonths: 24,
      interestRate: 15,
      lateFeeRate: 4,
      graceDays: 3,
      defaultAmortizationMethod: 'FRENCH',
      minContributionRatio: 10,
      status: 'ACTIVE',
    },
  });

  const loadProducts = async () => {
    try {
      if (isAdmin) {
        await fetchAllProducts();
      } else {
        await fetchActiveProducts();
      }
    } catch {
      toast.error('No se pudieron cargar los productos de crédito.');
    }
  };

  useEffect(() => {
    void loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const openCreate = () => {
    setEditingProduct(null);
    form.reset({
      code: '',
      name: '',
      description: '',
      minAmount: 100,
      maxAmount: 10000,
      minTermMonths: 3,
      maxTermMonths: 24,
      interestRate: 15,
      lateFeeRate: 4,
      graceDays: 3,
      defaultAmortizationMethod: 'FRENCH',
      minContributionRatio: 10,
      status: 'ACTIVE',
    });
    setIsDialogOpen(true);
  };

  const openEdit = (product: LoanProduct) => {
    setEditingProduct(product);
    form.reset({
      code: product.code,
      name: product.name,
      description: product.description || '',
      minAmount: Number(product.minAmount),
      maxAmount: Number(product.maxAmount),
      minTermMonths: product.minTermMonths,
      maxTermMonths: product.maxTermMonths,
      interestRate: Number(product.interestRate),
      lateFeeRate: Number(product.lateFeeRate),
      graceDays: product.graceDays,
      defaultAmortizationMethod: product.defaultAmortizationMethod,
      minContributionRatio: Number(product.minContributionRatio),
      status: product.status,
    });
    setIsDialogOpen(true);
  };

  const onSubmit = async (values: ProductFormValues) => {
    try {
      if (editingProduct) {
        const rest = { ...values };
        delete (rest as Partial<ProductFormValues>).code;
        await updateProduct(editingProduct.id, rest);
        toast.success('Producto de crédito actualizado.');
      } else {
        await createProduct(values);
        toast.success('Producto de crédito creado.');
      }
      setIsDialogOpen(false);
      await loadProducts();
    } catch (err: unknown) {
      toast.error(
        getApiErrorMessage(err, 'Error al guardar el producto de crédito.'),
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 flex items-center gap-2.5">
            <Layers className="w-6 h-6 text-emerald-600" />
            Productos de Crédito
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Configuración de líneas de crédito, tasas de interés, plazos y condiciones de mora.
          </p>
        </div>

        {isAdmin && (
          <Button
            onClick={openCreate}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nuevo Producto
          </Button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-800/70 border-b border-zinc-200 dark:border-zinc-800">
              <tr className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                <th className="py-3 px-4 text-left">Código</th>
                <th className="py-3 px-4 text-left">Nombre</th>
                <th className="py-3 px-4 text-right">Monto (USD)</th>
                <th className="py-3 px-4 text-center">Plazo (Meses)</th>
                <th className="py-3 px-4 text-right">Tasa Anual</th>
                <th className="py-3 px-4 text-center">Sistema</th>
                <th className="py-3 px-4 text-left">Cuenta CUC / SEPS</th>
                <th className="py-3 px-4 text-center">Estado</th>
                {isAdmin && <th className="py-3 px-4 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {isLoadingProducts ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Cargando productos de crédito...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No hay productos de crédito registrados.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800 dark:text-zinc-200">
                      {p.code}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-zinc-100">
                        {p.name}
                      </div>
                      {p.description && (
                        <div className="text-xs text-slate-500 dark:text-zinc-400 truncate max-w-xs">
                          {p.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 dark:text-zinc-300">
                      ${Number(p.minAmount).toLocaleString()} – $
                      {Number(p.maxAmount).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-xs text-slate-700 dark:text-zinc-300">
                      {p.minTermMonths} – {p.maxTermMonths}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {Number(p.interestRate).toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Badge variant="outline" className="text-xs">
                        {p.defaultAmortizationMethod === 'FRENCH'
                          ? 'Francés'
                          : p.defaultAmortizationMethod === 'FLAT'
                          ? 'Directo'
                          : 'Alemán'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-mono font-semibold text-slate-700 dark:text-zinc-300">
                        {p.accountingPortfolio || 'Sin parametrizar'}
                      </div>
                      {p.accountingInterestIncome && (
                        <div className="text-[11px] text-slate-400 font-mono">
                          Int: {p.accountingInterestIncome.split(' - ')[0]}
                          {p.accountingLateFeeIncome
                            ? ` · Mora: ${p.accountingLateFeeIncome.split(' - ')[0]}`
                            : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Badge
                        variant="outline"
                        className={
                          p.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                        }
                      >
                        {p.status === 'ACTIVE' ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(p)}
                          title="Editar producto"
                        >
                          <Pencil className="w-4 h-4 text-slate-500" />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingProduct
                ? `Editar Producto: ${editingProduct.code}`
                : 'Nuevo Producto de Crédito'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="code">Código</Label>
                <Input
                  id="code"
                  disabled={!!editingProduct}
                  className="font-mono uppercase rounded-lg"
                  placeholder="MICRO-01"
                  {...form.register('code')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="name">Nombre</Label>
                <Input
                  id="name"
                  className="rounded-lg"
                  placeholder="Microcrédito Productivo"
                  {...form.register('name')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Descripción</Label>
              <Input
                id="description"
                className="rounded-lg"
                {...form.register('description')}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="minAmount">Monto Mínimo ($)</Label>
                <CurrencyInput
                  id="minAmount"
                  className="rounded-lg"
                  value={form.watch('minAmount')}
                  onValueChange={(val) =>
                    form.setValue('minAmount', val === '' ? 0 : val, {
                      shouldValidate: true,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="maxAmount">Monto Máximo ($)</Label>
                <CurrencyInput
                  id="maxAmount"
                  className="rounded-lg"
                  value={form.watch('maxAmount')}
                  onValueChange={(val) =>
                    form.setValue('maxAmount', val === '' ? 0 : val, {
                      shouldValidate: true,
                    })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="minTermMonths">Plazo Mín. (Meses)</Label>
                <Input
                  id="minTermMonths"
                  type="number"
                  className="font-mono rounded-lg"
                  {...form.register('minTermMonths')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="maxTermMonths">Plazo Máx. (Meses)</Label>
                <Input
                  id="maxTermMonths"
                  type="number"
                  className="font-mono rounded-lg"
                  {...form.register('maxTermMonths')}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="interestRate">Tasa Anual (%)</Label>
                <Input
                  id="interestRate"
                  type="number"
                  step="0.01"
                  className="font-mono rounded-lg"
                  {...form.register('interestRate')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lateFeeRate">Tasa Mora (%)</Label>
                <Input
                  id="lateFeeRate"
                  type="number"
                  step="0.01"
                  className="font-mono rounded-lg"
                  {...form.register('lateFeeRate')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="graceDays">Días Gracia</Label>
                <Input
                  id="graceDays"
                  type="number"
                  className="font-mono rounded-lg"
                  {...form.register('graceDays')}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Sistema por Defecto</Label>
                <Select
                  value={form.watch('defaultAmortizationMethod')}
                  onValueChange={(val) =>
                    form.setValue('defaultAmortizationMethod', val as AmortizationMethod)
                  }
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
                <Label>Estado</Label>
                <Select
                  value={form.watch('status')}
                  onValueChange={(val) =>
                    form.setValue('status', val as 'ACTIVE' | 'INACTIVE')
                  }
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Activo</SelectItem>
                    <SelectItem value="INACTIVE">Inactivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isSubmitting ? 'Guardando...' : 'Guardar Producto'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
