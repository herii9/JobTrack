import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from './context/ProfileContext';
import { PlaceholderPage } from './pages/PlaceholderPage';

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProfileProvider>
        <Routes>
        <Route
          path="/"
          element={
            <PlaceholderPage
              title="Dashboard"
              description="Ringkasan pipeline, rekomendasi teratas, dan deadline terdekat akan dibangun pada tahap berikutnya."
            />
          }
        />
        <Route
          path="/cari"
          element={
            <PlaceholderPage
              title="Cari Lowongan"
              description="Pencarian, filter, dan kuota bulanan lowongan akan dibangun pada tahap berikutnya."
            />
          }
        />
        <Route
          path="/screenshot"
          element={
            <PlaceholderPage
              title="Tambah dari Screenshot"
              description="Unggah tangkapan layar dan form ekstraksi AI akan dibangun pada tahap berikutnya."
            />
          }
        />
        <Route
          path="/lowongan/:jobId/saran"
          element={
            <PlaceholderPage
              title="Tinjau Saran"
              description="Peninjauan skill cocok, skill kurang, dan saran perubahan CV serta Cover Letter akan dibangun pada tahap berikutnya."
              activeNavOverride="cari"
            />
          }
        />
        <Route
          path="/lowongan/:jobId/dokumen"
          element={
            <PlaceholderPage
              title="Dokumen"
              description="Editor dan pratinjau CV, Cover Letter, serta Draft Gmail akan dibangun pada tahap berikutnya."
              activeNavOverride="cari"
            />
          }
        />
        <Route
          path="/tracker"
          element={
            <PlaceholderPage
              title="Tracker"
              description="Papan kanban 6 status dan tampilan tabel lamaran akan dibangun pada tahap berikutnya."
            />
          }
        />
        <Route
          path="/profil"
          element={
            <PlaceholderPage
              title="Profil"
              description="Pengelolaan identitas, pendidikan, skill, pengalaman, dan proyek akan dibangun pada tahap berikutnya."
            />
          }
        />
        <Route
          path="/pengaturan"
          element={
            <PlaceholderPage
              title="Pengaturan"
              description="Preferensi pencarian, status koneksi Gmail, status sumber lowongan dan AI, serta bahasa dokumen akan dibangun pada tahap berikutnya."
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ProfileProvider>
    </BrowserRouter>
  );
}

export default App;
