import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from './context/ProfileContext';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReviewSuggestionsPage } from './pages/ReviewSuggestionsPage';
import { ScreenshotPage } from './pages/ScreenshotPage';
import { SearchJobsPage } from './pages/SearchJobsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TrackerPage } from './pages/TrackerPage';

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProfileProvider>
        <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/cari" element={<SearchJobsPage />} />
        <Route path="/screenshot" element={<ScreenshotPage />} />
        <Route path="/lowongan/:jobId/saran" element={<ReviewSuggestionsPage />} />
        <Route path="/lowongan/:jobId/dokumen" element={<DocumentsPage />} />
        <Route path="/tracker" element={<TrackerPage />} />
        <Route path="/profil" element={<ProfilePage />} />
        <Route path="/pengaturan" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ProfileProvider>
    </BrowserRouter>
  );
}

export default App;
