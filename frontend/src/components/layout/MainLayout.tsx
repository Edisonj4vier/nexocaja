import { useState, useEffect, useMemo } from 'react';
import { Outlet, NavLink, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';
import { useUiStore, type ModuleType } from '@/stores/ui.store';
import { Button } from '@/components/ui/button';
import { ModulesMenuDropdown } from '@/components/common/ModulesMenuDropdown';
import { NotificationBell } from '@/components/common/NotificationBell';
import { LogOut, Home, Users, UserCheck, Wallet, Landmark, ArrowRightLeft, FileText, ArrowLeft, Sun, Moon, Calculator, Layers, Banknote, ClipboardCheck, BookOpen, GitBranch, Scale, Building2 } from 'lucide-react';

export default function MainLayout() {
  const { user, logout } = useAuthStore();
  const { activeModule, setActiveModule } = useUiStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark';
    }
    return false;
  });

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const handleLogout = () => {
    logout();
  };

  const handleGoToHub = () => {
    setActiveModule(null);
    navigate('/');
  };

  // Automatically determine module from current URL path
  const currentPathModule: ModuleType = useMemo(() => {
    const path = location.pathname;
    if (path.startsWith('/app/clients') || path.startsWith('/app/accounts')) return 'ATENCION_CLIENTE';
    if (path.startsWith('/app/cash-register') || path.startsWith('/app/movements')) return 'CAJAS';
    if (path.startsWith('/app/loans')) return 'PRESTAMOS';
    if (path.startsWith('/app/approvals')) return 'APROBACIONES';
    if (path.startsWith('/app/accounting')) return 'CONTABILIDAD';
    if (path.startsWith('/app/users')) return 'ADMINISTRACION';
    if (path.startsWith('/app/reports')) return 'REPORTES';
    if (path.startsWith('/app/dashboard')) return 'DASHBOARD';
    return null;
  }, [location.pathname]);

  // Sync module state when navigating across modules
  useEffect(() => {
    if (currentPathModule && currentPathModule !== activeModule) {
      setActiveModule(currentPathModule);
    }
  }, [currentPathModule, activeModule, setActiveModule]);

  const effectiveModule = activeModule || currentPathModule;

  // If no module can be determined, redirect to hub
  if (!effectiveModule) {
    return <Navigate to="/" replace />;
  }

  const roleName =
    typeof user?.role === 'string'
      ? user.role
      : (user?.role as { name?: string } | undefined)?.name || '';
  const isAdmin = roleName === 'ADMIN';
  const canOperateCash = roleName === 'ADMIN' || roleName === 'CASHIER';

  const menuItems = [
    { name: 'Dashboard', icon: Home, path: '/app/dashboard', module: 'DASHBOARD', allowed: true },
    { name: 'Usuarios', icon: Users, path: '/app/users', module: 'ADMINISTRACION', allowed: isAdmin },
    { name: 'Clientes', icon: UserCheck, path: '/app/clients', module: 'ATENCION_CLIENTE', allowed: true },
    { name: 'Cuentas', icon: Wallet, path: '/app/accounts', module: 'ATENCION_CLIENTE', allowed: true },
    { name: 'Caja', icon: Landmark, path: '/app/cash-register', module: 'CAJAS', allowed: canOperateCash },
    { name: 'Movimientos', icon: ArrowRightLeft, path: '/app/movements', module: 'CAJAS', allowed: canOperateCash },
    { name: 'Cartera', icon: Banknote, path: '/app/loans', module: 'PRESTAMOS', allowed: true },
    { name: 'Simulador', icon: Calculator, path: '/app/loans/simulator', module: 'PRESTAMOS', allowed: true },
    { name: 'Productos', icon: Layers, path: '/app/loans/products', module: 'PRESTAMOS', allowed: true },
    { name: 'Bandeja Aprobaciones', icon: ClipboardCheck, path: '/app/approvals', module: 'APROBACIONES', allowed: isAdmin },
    { name: 'Resumen', icon: BookOpen, path: '/app/accounting', module: 'CONTABILIDAD', allowed: isAdmin },
    { name: 'Plan de Cuentas', icon: GitBranch, path: '/app/accounting/accounts', module: 'CONTABILIDAD', allowed: isAdmin },
    { name: 'Nota Crédito Bancos', icon: Building2, path: '/app/accounting/bank-credit-notes', module: 'CONTABILIDAD', allowed: isAdmin },
    { name: 'Balance General', icon: Scale, path: '/app/accounting/balance-sheet', module: 'CONTABILIDAD', allowed: isAdmin },
    { name: 'Reportes', icon: FileText, path: '/app/reports', module: 'REPORTES', allowed: true },
  ].filter((item) => item.allowed && item.module === effectiveModule);

  // Module names for UI
  const moduleNames: Record<string, string> = {
    'DASHBOARD': 'Visión Global',
    'ATENCION_CLIENTE': 'Atención al Cliente',
    'CAJAS': 'Cajas y Operaciones',
    'PRESTAMOS': 'Préstamos y Crédito',
    'APROBACIONES': 'Aprobaciones',
    'CONTABILIDAD': 'Contabilidad',
    'ADMINISTRACION': 'Administración',
    'REPORTES': 'Reportes',
  };

  return (
    <div className="flex h-screen bg-zinc-50 dark:bg-zinc-950 overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800/50 flex flex-col shadow-sm">
        <div className="h-16 flex items-center px-4 border-b border-zinc-200 dark:border-zinc-800/50 gap-3">
          <Button variant="ghost" size="icon" onClick={handleGoToHub} title="Volver a los módulos">
            <ArrowLeft className="w-5 h-5 text-zinc-500" />
          </Button>
          <div className="flex-1 overflow-hidden">
            <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate">
              {moduleNames[effectiveModule]}
            </h1>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {menuItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-foreground shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              {item.name}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* Header */}
        <header className="h-16 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800/50 flex items-center justify-between px-6 sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-zinc-800 dark:text-zinc-200 hidden md:block">
              Bienvenido, {user?.lastName} {user?.firstName}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={isDark ? 'Modo claro' : 'Modo oscuro'}
              className="rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              {isDark ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-zinc-500" />}
            </Button>
            <NotificationBell />
            <div className="hidden sm:block">
              <ModulesMenuDropdown label="Ver Módulos" showHomeLink />
            </div>
            <span className="text-xs font-semibold tracking-wider uppercase text-primary bg-primary/10 dark:bg-primary/20 px-3 py-1.5 rounded-full border border-primary/20">
              {roleName}
            </span>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="Cerrar sesión" className="rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
              <LogOut className="w-5 h-5 text-zinc-500 hover:text-destructive transition-colors" />
            </Button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
