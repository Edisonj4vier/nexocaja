import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUiStore, type ModuleType } from '@/stores/ui.store';
import { useAuthStore } from '@/stores/auth.store';
import { useDashboard } from './hooks/useDashboard';
import { Button } from '@/components/ui/button';
import { ModulesMenuDropdown } from '@/components/common/ModulesMenuDropdown';
import { NotificationBell } from '@/components/common/NotificationBell';
import { BrandLogo } from '@/components/shared/BrandLogo';
import {
  LogOut,
  Users,
  Landmark,
  UserPlus,
  ArrowRightLeft,
  Clock,
  RefreshCw,
  Wallet,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  Mars,
  Venus,
} from 'lucide-react';

export default function ModulesHubPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { setActiveModule } = useUiStore();
  const { summary, isLoading, refetch } = useDashboard();

  // Clock state
  const [currentDate, setCurrentDate] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil',
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(now);
      setCurrentDate(formatted.charAt(0).toUpperCase() + formatted.slice(1));
    };

    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    logout();
  };

  const roleName =
    typeof user?.role === 'string'
      ? user.role
      : (user?.role as { name?: string } | undefined)?.name || 'USUARIO';
  const canOperateCash = roleName === 'ADMIN' || roleName === 'CASHIER';

  // Greeting by hour
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buenos días';
    if (hour < 19) return 'Buenas tardes';
    return 'Buenas noches';
  };

  const handleNavigate = (moduleName: ModuleType, route: string) => {
    setActiveModule(moduleName);
    navigate(route);
  };

  // Cash Register State
  const cashRegister = summary?.currentCashRegister;
  const isCashOpen = !!cashRegister && cashRegister.status === 'OPEN';
  const cashBalance = cashRegister
    ? `$${Number(cashRegister.currentBalance).toFixed(2)}`
    : '$0.00';

  // Financial calculations
  const todayDepositsTotal = Number(summary?.todayDeposits?.total || 0);
  const todayWithdrawalsTotal = Number(summary?.todayWithdrawals?.total || 0);
  const netFlow = todayDepositsTotal - todayWithdrawalsTotal;

  // User Initials
  const initials = `${user?.firstName?.[0] || 'U'}${user?.lastName?.[0] || 'S'}`.toUpperCase();

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-zinc-50 to-slate-100/70 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 flex flex-col font-sans text-slate-900 dark:text-zinc-100">
      {/* Top Header */}
      <header className="h-16 border-b border-slate-200/80 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md px-6 lg:px-12 flex items-center justify-between sticky top-0 z-40 shadow-xs">
        {/* Logo & Branch */}
        <div className="flex items-center gap-3">
          <BrandLogo variant="horizontal" size="md" />
          <span className="hidden sm:inline-block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 px-2 py-0.5 rounded-full">
            Sucursal Matriz
          </span>
        </div>

        {/* Center Clock */}
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 font-medium">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          <span>{currentDate || 'Cargando horario...'}</span>
        </div>

        {/* Right Info & Actions */}
        <div className="flex items-center gap-3">
          <NotificationBell />
          <ModulesMenuDropdown
            label="Módulos"
            isCashOpen={isCashOpen}
            activeLoansCount={summary?.loanPortfolio?.activeCount ?? 0}
            netFlow={netFlow}
          />

          {/* Refresh button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={refetch}
            disabled={isLoading}
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-zinc-800"
            title="Actualizar datos"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>

          {/* User badge */}
          <div className="flex items-center gap-3 pl-2 border-l border-slate-200 dark:border-zinc-800">
            <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center justify-center border border-emerald-200 dark:border-emerald-800 shadow-xs">
              {initials}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 leading-tight">
                {user?.lastName ? `${user.lastName} ${user.firstName}` : user?.firstName || 'Usuario'}
              </p>
              <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                {roleName}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              title="Cerrar sesión"
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-12 py-8 space-y-8">
        {/* Hero Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-2">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {getGreeting()}, {user?.firstName || 'Edison'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              Panel central de operaciones • Selecciona un módulo o ejecuta una acción directa.
            </p>
          </div>

          {/* Quick Actions Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              onClick={() => handleNavigate('ATENCION_CLIENTE', '/app/clients')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs font-semibold text-xs h-9 px-3.5 gap-1.5 transition-all rounded-lg"
            >
              <UserPlus className="w-4 h-4" />
              Nuevo Socio
            </Button>
            {canOperateCash && (
              <>
                <Button
                  variant="outline"
                  onClick={() => handleNavigate('CAJAS', '/app/movements')}
                  className="border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs h-9 px-3.5 gap-1.5 font-medium rounded-lg"
                >
                  <ArrowRightLeft className="w-4 h-4 text-emerald-600" />
                  Operación en Ventanilla
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleNavigate('CAJAS', '/app/cash-register')}
                  className="border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs h-9 px-3.5 gap-1.5 font-medium rounded-lg"
                >
                  <Wallet className="w-4 h-4 text-slate-500" />
                  {isCashOpen ? 'Arqueo de Caja' : 'Abrir Caja'}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Live Operational Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Socios Registrados
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 flex items-center justify-center">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {summary?.totalClients ?? 0}
            </div>
            <div className="mt-1 flex items-center gap-2.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              {summary?.clientsByGender ? (
                <>
                  <span
                    className="inline-flex items-center gap-1"
                    title="Hombres"
                    aria-label={`${summary.clientsByGender.male} hombres`}
                  >
                    <Mars className="w-3.5 h-3.5 text-sky-500" />
                    <span className="font-mono">{summary.clientsByGender.male}</span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1"
                    title="Mujeres"
                    aria-label={`${summary.clientsByGender.female} mujeres`}
                  >
                    <Venus className="w-3.5 h-3.5 text-pink-500" />
                    <span className="font-mono">{summary.clientsByGender.female}</span>
                  </span>
                  {summary.clientsByGender.unspecified > 0 && (
                    <span
                      className="text-slate-400 font-mono"
                      title="Sin género especificado"
                      aria-label={`${summary.clientsByGender.unspecified} sin género especificado`}
                    >
                      · {summary.clientsByGender.unspecified}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-slate-400">Base social activa</span>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Cuentas de Ahorro
              </span>
              <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/80 text-blue-600 flex items-center justify-center">
                <Wallet className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {summary?.activeAccounts ?? 0}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Libretas vigentes</p>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Depósitos Hoy
              </span>
              <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/80 text-teal-600 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              ${todayDepositsTotal.toFixed(2)}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {summary?.todayDeposits?.count ?? 0} operaciones
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Retiros Hoy
              </span>
              <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/80 text-rose-600 flex items-center justify-center">
                <TrendingDown className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              ${todayWithdrawalsTotal.toFixed(2)}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {summary?.todayWithdrawals?.count ?? 0} operaciones
            </p>
          </div>

          <button
            type="button"
            disabled={!canOperateCash}
            onClick={() => canOperateCash && handleNavigate('CAJAS', '/app/cash-register')}
            className={`text-left w-full bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-4 shadow-xs ${
              canOperateCash
                ? 'cursor-pointer hover:border-emerald-400/80 transition-colors'
                : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                {isCashOpen ? 'Caja Abierta' : 'Caja Cerrada'}
              </span>
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  isCashOpen
                    ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600'
                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-500'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {cashBalance}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isCashOpen ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              {isCashOpen ? 'Saldo en caja en operación' : 'Sin turno activo'}
            </p>
          </button>
        </div>

        {/* Bottom System Status Bar */}
        <div className="mt-8 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-xs border border-slate-200/80 dark:border-zinc-800 rounded-xl px-5 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-zinc-400">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span className="font-medium text-slate-700 dark:text-zinc-300">
              Servidor Conectado y Sincronizado
            </span>
            <span className="hidden md:inline text-slate-300 dark:text-zinc-700">•</span>
            <span className="hidden md:inline">Base de datos PostgreSQL Activa</span>
          </div>
          <div className="text-[11px] text-slate-400">
            Siete Colinas · Caja Comunal • Plataforma Financiera Cooperativa
          </div>
        </div>
      </main>
    </div>
  );
}
