import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '@/i18n/I18nContext';
import { AuthProvider } from '@/features/auth/AuthContext';
import { RequireStaff } from '@/features/auth/RouteGuards';
import { MainLayout } from '@/layouts/MainLayout';
import { HomePage } from '@/pages/HomePage';
import { AuthPage } from '@/pages/AuthPage';
import { ChannelSupportPage } from '@/pages/ChannelSupportPage';
import { PlayQuizPage } from '@/pages/PlayQuizPage';
import { StudioPage } from '@/pages/StudioPage';

export function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/destek" element={<ChannelSupportPage />} />
              <Route path="/vip" element={<Navigate to="/destek" replace />} />
              <Route path="/play/level/:levelId" element={<PlayQuizPage />} />
              <Route path="/play/campaign/:slug" element={<PlayQuizPage />} />
              <Route
                path="/studio"
                element={
                  <RequireStaff>
                    <StudioPage />
                  </RequireStaff>
                }
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  );
}

export default App;
