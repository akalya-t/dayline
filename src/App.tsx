import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AutosaveProvider } from './context/AutosaveContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AppLayout } from './components/layout/AppLayout';
import { Loading } from './components/ui';

const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const DailyPlannerPage = lazy(() => import('./pages/DailyPlannerPage').then((m) => ({ default: m.DailyPlannerPage })));
const MonthlyReviewPage = lazy(() => import('./pages/MonthlyReviewPage').then((m) => ({ default: m.MonthlyReviewPage })));
const GoalTrackerPage = lazy(() => import('./pages/GoalTrackerPage').then((m) => ({ default: m.GoalTrackerPage })));
const SmartGoalsPage = lazy(() => import('./pages/SmartGoalsPage').then((m) => ({ default: m.SmartGoalsPage })));
const PromotionPlansPage = lazy(() => import('./pages/PromotionPlansPage').then((m) => ({ default: m.PromotionPlansPage })));
const ManagementSystemsPage = lazy(() => import('./pages/ManagementSystemsPage').then((m) => ({ default: m.ManagementSystemsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 1000 * 60 * 5 } },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading, isRecovering } = useAuth();
  const { t } = useLanguage();
  if (isLoading) return <Loading label={t.app.loading} />;
  if (!user || isRecovering) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

const Pages: React.FC = () => {
  const { language } = useLanguage();
  return (
    // Redrawn when the language changes, so every text and date follows
          <BrowserRouter key={language}>
            <Suspense fallback={<Loading label="" />}>
              <Routes>
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                  <Route index element={<DashboardPage />} />
                  <Route path="daily" element={<DailyPlannerPage />} />
                  <Route path="monthly" element={<MonthlyReviewPage />} />
                  <Route path="goals" element={<GoalTrackerPage />} />
                  <Route path="smart-goals" element={<SmartGoalsPage />} />
                  <Route path="promotion" element={<PromotionPlansPage />} />
                  <Route path="management" element={<ManagementSystemsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="admin" element={<AdminPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
  );
};

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <AuthProvider>
        <AutosaveProvider>
          <Pages />
        </AutosaveProvider>
      </AuthProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
