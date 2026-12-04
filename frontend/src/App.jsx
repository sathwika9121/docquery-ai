import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import DashboardPage from './pages/DashboardPage';
import AIAssistantPage from './pages/AIAssistantPage';
import DocumentsPage from './pages/DocumentsPage';
import SettingsProfilePage from './pages/SettingsProfilePage';
import SharedChatPage from './pages/SharedChatPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useApp();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-10 w-10 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/shared/:id" element={<SharedChatPage />} />

          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/assistant" element={<AIAssistantPage />} />
            <Route path="/history" element={<AIAssistantPage />} />
            <Route path="/documents/my" element={<DocumentsPage section="my" />} />
            <Route path="/documents/shared-with-me" element={<DocumentsPage section="my" />} />
            <Route path="/documents/shared-by-me" element={<DocumentsPage section="my" />} />
            <Route path="/documents/favorites" element={<DocumentsPage section="my" />} />
            <Route path="/documents/archived" element={<DocumentsPage section="my" />} />
            <Route path="/notifications" element={<DashboardPage />} />
            <Route path="/settings" element={<SettingsProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
