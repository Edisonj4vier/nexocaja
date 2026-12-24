import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Calculator,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Home,
  Landmark,
  LayoutGrid,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { useUiStore, type ModuleType } from '@/stores/ui.store';
import { Badge } from '@/components/ui/badge';

export interface ModulesMenuDropdownProps {
  label?: string;
  showHomeLink?: boolean;
  isCashOpen?: boolean;
  activeLoansCount?: number;
  netFlow?: number;
}

export function ModulesMenuDropdown({
  label = 'Módulos',
  showHomeLink = false,
  isCashOpen,
  activeLoansCount,
  netFlow,
}: ModulesMenuDropdownProps) {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { activeModule, setActiveModule } = useUiStore();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const roleName =
    typeof user?.role === 'string'
      ? user.role
      : (user?.role as { name?: string } | undefined)?.name || 'USUARIO';
  const isAdmin = roleName === 'ADMIN';
  const canOperateCash = roleName === 'ADMIN' || roleName === 'CASHIER';

  const handleNavigate = (moduleName: ModuleType, route: string) => {
    setOpen(false);
    setActiveModule(moduleName);
    navigate(route);
  };

  const handleGoHome = () => {
    setOpen(false);
    setActiveModule(null);
    navigate('/');
  };

  const moduleItems = [
    {
      moduleName: 'ATENCION_CLIENTE' as ModuleType,
      route: '/app/clients',
      title: 'Atención al Cliente',
      description: 'Registro de socios y apertura de libretas de ahorro.',
      badge: 'Socios & Cuentas',
      icon: Users,
      iconBg: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600',
      visible: true,
    },
    {
      moduleName: 'CAJAS' as ModuleType,
      route: '/app/cash-register',
      title: 'Operaciones de Caja',
      description: 'Apertura de turno, depósitos, retiros y arqueo diario.',
      badge:
        isCashOpen === undefined
          ? 'Caja & Ventanilla'
          : isCashOpen
            ? 'Caja Abierta'
            : 'Caja Cerrada',
      icon: Landmark,
      iconBg: 'bg-teal-50 dark:bg-teal-950/70 text-teal-600',
      visible: canOperateCash,
    },
    {
      moduleName: 'PRESTAMOS' as ModuleType,
      route: '/app/loans',
      title: 'Préstamos y Crédito',
      description: 'Solicitudes, aprobación, desembolso y simulador.',
      badge:
        activeLoansCount === undefined
          ? 'Cartera & Simulador'
          : `${activeLoansCount} activos`,
      icon: Calculator,
      iconBg: 'bg-amber-50 dark:bg-amber-950/70 text-amber-600',
      visible: true,
    },
    {
      moduleName: 'APROBACIONES' as ModuleType,
      route: '/app/approvals',
      title: 'Aprobaciones',
      description: 'Bandeja de evaluación y resolución de créditos.',
      badge: 'Comité / Admin',
      icon: ClipboardCheck,
      iconBg: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600',
      visible: isAdmin,
    },
    {
      moduleName: 'REPORTES' as ModuleType,
      route: '/app/reports',
      title: 'Reportes y Auditoría',
      description: 'Historial de transacciones y exportación PDF/Excel.',
      badge: 'PDF & Excel',
      icon: FileText,
      iconBg: 'bg-blue-50 dark:bg-blue-950/70 text-blue-600',
      visible: true,
    },
    {
      moduleName: 'DASHBOARD' as ModuleType,
      route: '/app/dashboard',
      title: 'Visión Global',
      description: 'Indicadores de liquidez, flujo neto y analítica.',
      badge:
        netFlow === undefined
          ? 'Analítica'
          : netFlow >= 0
            ? `+$${netFlow.toFixed(2)}`
            : `-$${Math.abs(netFlow).toFixed(2)}`,
      icon: BarChart3,
      iconBg: 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600',
      visible: true,
    },
    {
      moduleName: 'CONTABILIDAD' as ModuleType,
      route: '/app/accounting',
      title: 'Contabilidad',
      description: 'Plan de cuentas, libro diario, mayor y balances.',
      badge: 'Plan de Cuentas',
      icon: BookOpen,
      iconBg: 'bg-cyan-50 dark:bg-cyan-950/70 text-cyan-600',
      visible: isAdmin,
    },
    {
      moduleName: 'ADMINISTRACION' as ModuleType,
      route: '/app/users',
      title: 'Administración',
      description: 'Usuarios, cajeros, perfiles y seguridad.',
      badge: 'Acceso Total',
      icon: ShieldCheck,
      iconBg: 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200',
      visible: isAdmin,
    },
  ].filter((m) => m.visible);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="cursor-pointer flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shadow-xs hover:border-emerald-400 text-slate-700 dark:text-zinc-200"
      >
        <LayoutGrid className="w-3.5 h-3.5 text-emerald-600" />
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Cerrar menú de módulos"
            className="fixed inset-0 z-40 bg-transparent cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-[330px] sm:w-[460px] z-50 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-100 dark:border-zinc-800">
              <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                Módulos del Sistema Financiero
              </span>
              <span className="text-[11px] text-slate-400">
                Perfil: {roleName}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {moduleItems.map((item) => {
                const Icon = item.icon;
                const isCurrent = activeModule === item.moduleName;
                return (
                  <button
                    key={item.moduleName}
                    type="button"
                    onClick={() => handleNavigate(item.moduleName, item.route)}
                    className={`text-left p-3 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                      isCurrent
                        ? 'border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 dark:border-emerald-700'
                        : 'border-slate-200/70 dark:border-zinc-800 hover:border-emerald-400 dark:hover:border-emerald-600 hover:bg-slate-50/80 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${item.iconBg}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-zinc-100 truncate block">
                        {item.title}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2 mt-0.5 leading-snug">
                        {item.description}
                      </p>
                      <Badge
                        variant="outline"
                        className="mt-1.5 text-[10px] font-medium"
                      >
                        {item.badge}
                      </Badge>
                    </div>
                  </button>
                );
              })}
            </div>

            {showHomeLink && (
              <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex justify-end">
                <button
                  type="button"
                  onClick={handleGoHome}
                  className="text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-emerald-600 flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  Ir al Panel Principal
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
