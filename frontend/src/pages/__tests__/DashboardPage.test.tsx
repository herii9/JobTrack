// Pengujian unit layar Dashboard: kondisi normal, kondisi kosong, dan interaksi JobDetailPanel.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
import { jobTrackService } from '../../services';
import type { MockJobTrackService } from '../../services/mockJobTrackService';
import { DashboardPage } from '../DashboardPage';

function renderDashboard(initialEntry = '/') {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProfileProvider>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/cari" element={<div>Halaman Cari</div>} />
          <Route path="/screenshot" element={<div>Halaman Screenshot</div>} />
          <Route path="/lowongan/:jobId/saran" element={<div>Halaman Saran</div>} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>
  );
}

describe('DashboardPage', () => {
  it('menampilkan sapaan, 6 kartu statistik (12, 5, 9, 3, 1, 4), total 34 lamaran, rekomendasi, dan deadline', async () => {
    renderDashboard('/');

    expect(await screen.findByRole('heading', { name: 'Selamat pagi, Dimas' })).toBeInTheDocument();
    // Tunggu getDashboard() selesai sebelum memeriksa angka total dan kartu statistik.
    expect(await screen.findByText('34 lamaran')).toBeInTheDocument();

    const expectedStats: Array<[string, string]> = [
      ['Disimpan', '12'],
      ['Disiapkan', '5'],
      ['Terkirim', '9'],
      ['Interview', '3'],
      ['Diterima', '1'],
      ['Ditolak', '4'],
    ];

    for (const [label, count] of expectedStats) {
      const card = screen.getByTestId(`stat-card-${label.toLowerCase()}`);
      expect(within(card).getByText(label)).toBeInTheDocument();
      expect(within(card).getByText(count)).toBeInTheDocument();
    }

    expect(screen.getByText('Rekomendasi teratas')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Frontend Developer (React)' })
    ).toBeInTheDocument();
    expect(screen.getByText('Deadline terdekat')).toBeInTheDocument();
  });

  it('membuka JobDetailPanel saat kartu diklik, tetapi tidak membukanya saat tombol Lewati/Simpan diklik', async () => {
    const user = userEvent.setup();
    renderDashboard('/');

    const traineeHeading = await screen.findByRole('heading', {
      name: 'Frontend Engineer Trainee',
    });

    // Klik Simpan pada kartu tidak boleh membuka panel detail.
    const traineeCard = traineeHeading.closest('article') as HTMLElement;
    await user.click(within(traineeCard).getByRole('button', { name: 'Simpan' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Klik kartu membuka panel detail berisi deskripsi dan tombol Tinjau Saran.
    await user.click(screen.getByRole('heading', { name: 'Frontend Developer (React)' }));
    const dialog = screen.getByRole('dialog', { name: 'Frontend Developer (React)' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText('Deskripsi Pekerjaan')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Tinjau Saran' }));
    expect(await screen.findByText('Halaman Saran')).toBeInTheDocument();
  });

  it('menampilkan angka 0 berwarna slate-300 dan EmptyState pada kondisi Dashboard Kosong (?demo=empty)', async () => {
    renderDashboard('/?demo=empty');

    expect(await screen.findByText('Belum ada lowongan')).toBeInTheDocument();
    const zeroLabels = ['disimpan', 'disiapkan', 'terkirim', 'interview', 'diterima', 'ditolak'];
    for (const key of zeroLabels) {
      const card = screen.getByTestId(`stat-card-${key}`);
      const num = within(card).getByText('0');
      expect(num).toHaveClass('text-slate-300');
    }

    expect(
      screen.getAllByRole('button', { name: 'Cari Lowongan' }).length
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: 'Tambah dari Screenshot' })).toBeInTheDocument();

    // Pastikan tidak memengaruhi state normal setelah test selesai.
    (jobTrackService as MockJobTrackService).setEmptyMode(false);
  });
});
