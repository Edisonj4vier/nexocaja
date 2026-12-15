import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from '@/features/auth/LoginPage';
import DashboardPage from '@/features/dashboard/DashboardPage';
import ModulesHubPage from '@/features/dashboard/ModulesHubPage';
import UsersPage from '@/features/users/UsersPage';
import ClientsPage from '@/features/clients/ClientsPage';
import ClientProfilePage from '@/features/clients/ClientProfilePage';
import AccountsPage from '@/features/accounts/AccountsPage';
import AccountDetailPage from '@/features/accounts/AccountDetailPage';
import CashRegisterPage from '@/features/cash-register/CashRegisterPage';
import MovementsPage from '@/features/movements/MovementsPage';
import ReportsPage from '@/features/reports/ReportsPage';
import LoanSimulatorPage from '@/features/loans/LoanSimulatorPage';
import LoanProductsPage from '@/features/loans/LoanProductsPage';
import LoansPage from '@/features/loans/LoansPage';
import LoanRequestPage from '@/features/loans/LoanRequestPage';
import LoanDetailPage from '@/features/loans/LoanDetailPage';
import LoanApprovalsPage from '@/features/approvals/LoanApprovalsPage';
import MainLayout from '@/components/layout/MainLayout';
import { useAuthStore } from '@/stores/auth.store';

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
      <Route path="/reports" element={<Navigate to="/app/reports" replace />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
