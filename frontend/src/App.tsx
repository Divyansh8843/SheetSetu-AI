/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SheetSetuProvider } from './lib/mockApi';
import { Layout } from './components/Layout';
import { ToastContainer } from './components/ui/Toast';
import { HomePage } from './pages/HomePage';
import { RequestChatPage } from './pages/RequestChatPage';
import { NgoDashboardPage } from './pages/NgoDashboardPage';
import { VolunteerBoardPage } from './pages/VolunteerBoardPage';
import { StatusTrackerPage } from './pages/StatusTrackerPage';
import { AdminPage } from './pages/AdminPage';

export default function App() {
  return (
    <BrowserRouter>
      <SheetSetuProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/request" element={<RequestChatPage />} />
            <Route path="/ngo" element={<NgoDashboardPage />} />
            <Route path="/volunteer" element={<VolunteerBoardPage />} />
            <Route path="/status/:id" element={<StatusTrackerPage />} />
            <Route path="/status" element={<Navigate to="/status/REQ-104" replace />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
        <ToastContainer />
      </SheetSetuProvider>
    </BrowserRouter>
  );
}
