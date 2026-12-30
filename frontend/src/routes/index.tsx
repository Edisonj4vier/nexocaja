import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from '@/features/auth/LoginPage';
import MainLayout from '@/components/layout/MainLayout';
import { useAuthStore } from '@/stores/auth.store';

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const ModulesHubPage = lazy(() => import('@/features/dashboard/ModulesHubPage'));
const UsersPage = lazy(() => import('@/features/users/UsersPage'));
const ClientsPage = lazy(() => import('@/features/clients/ClientsPage'));
const ClientProfilePage = lazy(() => import('@/features/clients/ClientProfilePage'));
const AccountsPage = lazy(() => import('@/features/accounts/AccountsPage'));
const AccountDetailPage = lazy(() => import('@/features/accounts/AccountDetailPage'));
const CashRegisterPage = lazy(() => import('@/features/cash-register/CashRegisterPage'));
const MovementsPage = lazy(() => import('@/features/movements/MovementsPage'));
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'));
const LoanSimulatorPage = lazy(() => import('@/features/loans/LoanSimulatorPage'));
const LoanProductsPage = lazy(() => import('@/features/loans/LoanProductsPage'));
const LoansPage = lazy(() => import('@/features/loans/LoansPage'));
const LoanRequestPage = lazy(() => import('@/features/loans/LoanRequestPage'));
const LoanDetailPage = lazy(() => import('@/features/loans/LoanDetailPage'));
const LoanApprovalsPage = lazy(() => import('@/features/approvals/LoanApprovalsPage'));
const AccountingPage = lazy(() => import('@/features/accounting/AccountingPage'));
const ChartOfAccountsPage = lazy(() => import('@/features/accounting/ChartOfAccountsPage'));
const BankCreditNotePage = lazy(() => import('@/features/accounting/BankCreditNotePage'));
const BalanceSheetPage = lazy(() => import('@/features/accounting/BalanceSheetPage'));
const PageLoader = () => (
  <div className="flex h-[50vh] w-full items-center justify-center text-sm text-zinc-500">
    Cargando módulo...
  </div>
);

// Protected Route Wrapper
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

// Public Route Wrapper (only for non-authenticated users)
const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />
      {/* Hub Route */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <ModulesHubPage />
          </ProtectedRoute>
        }
      />

      {/* Main App Routes (Sidebar Layout) */}
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="clients" element={<ClientsPage />} />
        <Route path="clients/:id" element={<ClientProfilePage />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="accounts/:id" element={<AccountDetailPage />} />
        <Route path="cash-register" element={<CashRegisterPage />} />
        <Route path="movements" element={<MovementsPage />} />
        <Route path="loans" element={<LoansPage />} />
        <Route path="loans/new" element={<LoanRequestPage />} />
        <Route path="loans/simulator" element={<LoanSimulatorPage />} />
        <Route path="loans/products" element={<LoanProductsPage />} />
        <Route path="loans/:id" element={<LoanDetailPage />} />
        <Route path="approvals" element={<LoanApprovalsPage />} />
        <Route path="accounting" element={<AccountingPage />} />
        <Route path="accounting/accounts" element={<ChartOfAccountsPage />} />
        <Route path="accounting/bank-credit-notes" element={<BankCreditNotePage />} />
        <Route path="accounting/balance-sheet" element={<BalanceSheetPage />} />
        <Route path="reports" element={<ReportsPage />} />
      </Route>

      {/* Top-level compatibility redirects */}
      <Route path="/dashboard" element={<Navigate to="/app/dashboard" replace />} />
      <Route path="/users" element={<Navigate to="/app/users" replace />} />
      <Route path="/clients" element={<Navigate to="/app/clients" replace />} />
      <Route path="/accounts" element={<Navigate to="/app/accounts" replace />} />
      <Route path="/cash-register" element={<Navigate to="/app/cash-register" replace />} />
      <Route path="/movements" element={<Navigate to="/app/movements" replace />} />
      <Route path="/loans" element={<Navigate to="/app/loans" replace />} />
      <Route path="/accounting" element={<Navigate to="/app/accounting" replace />} />
      <Route path="/reports" element={<Navigate to="/app/reports" replace />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
