/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { SheetSetuProvider, useSheetSetu } from './lib/mockApi';
import { AuthProvider, useAuth } from './lib/AuthContext';
import type { UserRole } from './lib/types';
import { Layout } from './components/Layout';
import { Button } from './components/ui/Button';
import { EmptyState, SkeletonDashboard } from './components/ui/StateViews';
import { ToastContainer } from './components/ui/Toast';
import { HomePage } from './pages/HomePage';
import { RequestChatPage } from './pages/RequestChatPage';
import { NgoDashboardPage } from './pages/NgoDashboardPage';
import { VolunteerBoardPage } from './pages/VolunteerBoardPage';
import { StatusTrackerPage } from './pages/StatusTrackerPage';
import { AdminPage } from './pages/AdminPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ProfilePage } from './pages/ProfilePage';

const ROLE_HOME_ROUTE: Record<UserRole, string> = {
  requester: '/request',
  ngo: '/ngo',
  volunteer: '/volunteer',
  admin: '/admin',
};

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { isConfigured, demoMode, isLoading, user, role } = useAuth();
  const { language } = useSheetSetu();

  // Keep public pages open only when Cognito is not configured; authenticated mode requires login.
  if (!isConfigured || demoMode) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <SkeletonDashboard />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(role)) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <EmptyState
          title={
            language === 'hi'
              ? 'आपके पास इस पेज की अनुमति नहीं है'
              : "You don't have access to this page"
          }
          description={
            language === 'hi'
              ? 'कृपया अपनी भूमिका के लिए निर्धारित पेज पर जाएं।'
              : 'Your account role does not have permission to view this section.'
          }
          action={
            <Link to={ROLE_HOME_ROUTE[role] ?? '/'}>
              <Button variant="primary">
                {language === 'hi' ? 'अपने पेज पर जाएं' : 'Go to my workspace'}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <SheetSetuProvider>
        <AuthProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute allowedRoles={['requester', 'ngo', 'volunteer', 'admin']}>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/request"
                element={
                  <ProtectedRoute allowedRoles={['requester']}>
                    <RequestChatPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ngo"
                element={
                  <ProtectedRoute allowedRoles={['ngo', 'admin']}>
                    <NgoDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/volunteer"
                element={
                  <ProtectedRoute allowedRoles={['volunteer', 'admin']}>
                    <VolunteerBoardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/status/:id"
                element={
                  <ProtectedRoute allowedRoles={['requester', 'ngo', 'volunteer', 'admin']}>
                    <StatusTrackerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/status"
                element={
                  <ProtectedRoute allowedRoles={['requester', 'ngo', 'volunteer', 'admin']}>
                    <StatusTrackerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
          <ToastContainer />
        </AuthProvider>
      </SheetSetuProvider>
    </BrowserRouter>
  );
}