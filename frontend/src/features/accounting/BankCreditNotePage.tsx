import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/stores/toast.store';
import { Building2, RefreshCw, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ClientSelectorField } from '@/components/clients/ClientSearchModal';
import type { Client } from '@/types';
import api from '@/lib/axios';
import { formatCurrency, getApiErrorMessage } from '@/lib/utils';

interface BankAccountOption {
  id: string;
  code: string;
  name: string;
  isDetail: boolean;
  isActive: boolean;
}

interface MemberAccountOption {
  id: string;
  accountNumber: string;
  balance: string | number;
  status: string;
  product: { code: string; name: string };
}

interface BankCreditNoteRow {
  id: string;
  documentNumber: string;
  transactionDate: string;
  amount: number;
  reason: string;
  createdAt: string;
  bankAccount: { code: string; name: string };
  account: {
    accountNumber: string;
    product: { name: string };
    client: { firstName: string; lastName: string };
  };
}

function todayEcuadorYMD() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guayaquil',
  }).format(new Date());
}

export default function BankCreditNotePage() {
  const [bankAccounts, setBankAccounts] = useState<BankAccountOption[]>([]);
  const [notes, setNotes] = useState<BankCreditNoteRow[]>([]);
  const [memberAccounts, setMemberAccounts] = useState<MemberAccountOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [bankAccountId, setBankAccountId] = useState('');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [accountId, setAccountId] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayEcuadorYMD);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, notesRes] = await Promise.all([
        api.get<BankAccountOption[]>('/accounting/accounts', {
          params: { isDetail: true, isActive: true, search: '1103' },
        }),
        api.get<BankCreditNoteRow[]>('/accounting/bank-credit-notes'),
      ]);
      const validBanks = accRes.data.filter(
        (a) => a.code.startsWith('1103') && a.isDetail && a.isActive,
      );
      setBankAccounts(validBanks);
      if (validBanks.length > 0 && !bankAccountId) {
        setBankAccountId(validBanks[0].id);
      }
      setNotes(notesRes.data);
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, 'No se pudo cargar Notas de Crédito Bancarias.'),
      );
    } finally {
      setLoading(false);
    }
  }, [bankAccountId]);

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedClient) {
      setMemberAccounts([]);
      setAccountId('');
      return;
    }
    let cancelled = false;
    api
      .get<MemberAccountOption[] | { data: MemberAccountOption[] }>('/accounts', {
        params: { clientId: selectedClient.id, limit: 50 },
      })
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : res.data.data ?? [];
        const active = list.filter((a) => a.status === 'ACTIVE');
        setMemberAccounts(active);
        setAccountId(active[0]?.id ?? '');
      })
      .catch(() => {
        if (!cancelled) {
          setMemberAccounts([]);
          setAccountId('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedClient]);

  const handleReset = () => {
    setSelectedClient(null);
    setAccountId('');
    setDocumentNumber('');
    setTransactionDate(todayEcuadorYMD());
    setAmount('');
    setReason('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!bankAccountId) return toast.error('Selecciona la cuenta bancaria.');
    if (!accountId) return toast.error('Selecciona la cuenta del socio.');
    if (!documentNumber.trim())
      return toast.error('Ingresa el número de documento.');
    if (!Number.isFinite(numericAmount) || numericAmount <= 0)
      return toast.error('Ingresa un valor mayor a cero.');
    if (!reason.trim())
      return toast.error('Ingresa el motivo de la transferencia.');

    setSaving(true);
    try {
      await api.post('/accounting/bank-credit-notes', {
        bankAccountId,
        accountId,
        documentNumber: documentNumber.trim(),
        transactionDate,
        amount: numericAmount,
        reason: reason.trim(),
      });
      toast.success('Nota de crédito bancaria registrada correctamente.');
      handleReset();
      await loadData();
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, 'No se pudo grabar la nota de crédito.'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              Nota de Crédito Bancos
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Registra depósitos o transferencias recibidas en bancos/cooperativas
              (1103) acreditando la cuenta del socio.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Recargar
          </Button>
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)}>
        <Card className="border-slate-200 dark:border-zinc-800">
          <CardContent className="p-6 space-y-6">
            {/* Débito */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-1.5 border-b border-slate-200 dark:border-zinc-800">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Débito (Cuenta Bancaria / Cooperativa)
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_100px] gap-3 items-end">
                <div className="space-y-1.5">
                  <Label>Operación débito</Label>
                  <Select value={bankAccountId} onValueChange={setBankAccountId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione cuenta bancaria (1103)" />
                    </SelectTrigger>
                    <SelectContent>
                      {bankAccounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id}>
                          <span className="font-mono font-semibold mr-2">
                            {acc.code}
                          </span>
                          {acc.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="h-9 rounded-lg border border-input bg-slate-50 dark:bg-zinc-900 flex items-center justify-center text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  USD
                </div>
              </div>
            </div>

            {/* Crédito */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-1.5 border-b border-slate-200 dark:border-zinc-800">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Crédito (Socio y Cuenta Destino)
                </h2>
              </div>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Persona crédito</Label>
                  <ClientSelectorField
                    selectedClient={selectedClient}
                    onSelect={setSelectedClient}
                    onClear={() => setSelectedClient(null)}
                    placeholder="Buscar y seleccionar socio..."
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-[1fr_100px] gap-3 items-end">
                  <div className="space-y-1.5">
                    <Label>Operación crédito (Cuenta del socio)</Label>
                    <Select
                      value={accountId}
                      onValueChange={setAccountId}
                      disabled={!selectedClient || memberAccounts.length === 0}
                    >
                      <SelectTrigger>
                        <SelectValue
                          placeholder={
                            !selectedClient
                              ? 'Seleccione primero un socio'
                              : memberAccounts.length === 0
                              ? 'El socio no tiene cuentas activas'
                              : 'Seleccione una cuenta'
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {memberAccounts.map((acc) => (
                          <SelectItem key={acc.id} value={acc.id}>
                            <span className="font-mono font-semibold mr-2">
                              {acc.accountNumber}
                            </span>
                            {acc.product.name} · Saldo{' '}
                            {formatCurrency(Number(acc.balance))}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="h-9 rounded-lg border border-input bg-slate-50 dark:bg-zinc-900 flex items-center justify-center text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    USD
                  </div>
                </div>
              </div>
            </div>

            {/* Transferencia */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-1.5 border-b border-slate-200 dark:border-zinc-800">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Transferencia
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="docNumber">Número de documento</Label>
                  <Input
                    id="docNumber"
                    placeholder="Ej. 5245225"
                    value={documentNumber}
                    onChange={(e) => setDocumentNumber(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="txDate">Fecha transacción</Label>
                  <Input
                    id="txDate"
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="amount">Valor de la transferencia ($)</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="50.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="font-mono"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reason">Motivo de la transferencia</Label>
                <textarea
                  id="reason"
                  rows={3}
                  placeholder="Ej. DPN. 5245225"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                disabled={saving}
              >
                Limpiar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Grabando...' : 'Grabar'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Recent Notes */}
      <Card className="overflow-hidden border-slate-200 dark:border-zinc-800">
        <CardHeader className="py-3 border-b border-slate-200 dark:border-zinc-800">
          <CardTitle className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            Notas de Crédito Bancarias Registradas
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-zinc-900/80 border-b border-slate-200 dark:border-zinc-800">
              <tr className="text-xs font-semibold uppercase text-slate-500">
                <th className="px-4 py-2.5">Documento</th>
                <th className="px-4 py-2.5">Fecha</th>
                <th className="px-4 py-2.5">Banco / Cooperativa</th>
                <th className="px-4 py-2.5">Socio / Cuenta</th>
                <th className="px-4 py-2.5">Motivo</th>
                <th className="px-4 py-2.5 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
              {notes.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No hay notas de crédito bancarias registradas.
                  </td>
                </tr>
              ) : (
                notes.map((n) => (
                  <tr
                    key={n.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40"
                  >
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
                      {n.documentNumber}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-zinc-400">
                      {String(n.transactionDate).split('T')[0]}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700 dark:text-zinc-300">
                      <Badge variant="outline" className="font-mono text-[10px] mr-1.5">
                        {n.bankAccount.code}
                      </Badge>
                      {n.bankAccount.name}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700 dark:text-zinc-300">
                      <div className="font-medium">
                        {n.account.client.lastName} {n.account.client.firstName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {n.account.accountNumber} · {n.account.product.name}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-zinc-400 max-w-xs truncate">
                      {n.reason}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(n.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
