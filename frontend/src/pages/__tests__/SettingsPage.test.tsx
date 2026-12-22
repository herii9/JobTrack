// Pengujian unit layar Pengaturan: 4 kartu utama, tanpa input API key/toggle/gaya bahasa, simpan vs batal, dan putuskan Gmail.

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
import { jobTrackService } from '../../services';
import { SettingsPage } from '../SettingsPage';

function renderSettingsPage(initialPath = '/pengaturan') {
  return render(
    <MemoryRouter
      initialEntries={[initialPath]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProfileProvider>
        <Routes>
          <Route path="/pengaturan" element={<SettingsPage />} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>
  );
}

describe('SettingsPage', () => {
  it('menampilkan 4 kartu utama: Preferensi, Koneksi Gmail, Status Sumber Lowongan & AI, dan Bahasa Dokumen', async () => {
    renderSettingsPage();

    expect(await screen.findByRole('heading', { name: 'Preferensi' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Koneksi Gmail' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Status Sumber Lowongan & AI' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bahasa Dokumen' })).toBeInTheDocument();

    // Chip awal dari mockData
    expect(screen.getByText('Frontend Developer')).toBeInTheDocument();
    expect(screen.getByText('Bandung')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
    expect(screen.getByText(/tersisa bulan ini/i)).toBeInTheDocument();
  });

  it('tidak merender input API key/secret, toggle sumber lowongan, maupun pilihan gaya bahasa', async () => {
    renderSettingsPage();

    await screen.findByRole('heading', { name: 'Pengaturan' });

    expect(screen.queryByLabelText(/api key|secret|token/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/gaya bahasa/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/aktif(kan)? sumber/i)).not.toBeInTheDocument();
    expect(document.querySelectorAll('input[type="password"]').length).toBe(0);
  });

  it('mengubah slider skor minimum ke 75 dan bahasa ke EN lalu Simpan Perubahan memanggil updateSettings', async () => {
    const user = userEvent.setup();
    const updateSpy = vi.spyOn(jobTrackService, 'updateSettings');
    renderSettingsPage();

    const slider = await screen.findByLabelText(/Skor Kecocokan Minimum/i);
    fireEvent.change(slider, { target: { value: '75' } });
    expect(screen.getByText('75%')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Bahasa Inggris \(EN\)/i }));
    await user.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));

    expect(await screen.findByText(/Pengaturan berhasil disimpan/i)).toBeInTheDocument();
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        documentLanguage: 'EN',
        preferences: expect.objectContaining({
          minMatchScore: 75,
        }),
      })
    );
  });

  it('klik Batal mengembalikan form ke nilai semula tanpa memanggil updateSettings', async () => {
    const user = userEvent.setup();
    const updateSpy = vi.spyOn(jobTrackService, 'updateSettings');
    renderSettingsPage();

    const slider = await screen.findByLabelText(/Skor Kecocokan Minimum/i);
    fireEvent.change(slider, { target: { value: '85' } });
    expect(screen.getByText('85%')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Bahasa Inggris \(EN\)/i }));
    await user.click(screen.getByRole('button', { name: 'Batal' }));

    expect(screen.getByText('65%')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Bahasa Indonesia \(ID\)/i })).toBeChecked();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('klik Putuskan pada kartu Gmail memanggil disconnectGmail dan mengubah status menjadi Belum terhubung', async () => {
    const user = userEvent.setup();
    const disconnectSpy = vi.spyOn(jobTrackService, 'disconnectGmail');
    renderSettingsPage();

    const disconnectBtn = await screen.findByRole('button', { name: 'Putuskan' });
    await user.click(disconnectBtn);

    expect(await screen.findByText('Belum terhubung')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hubungkan Gmail' })).toBeInTheDocument();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });
});
