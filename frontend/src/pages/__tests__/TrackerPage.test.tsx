// Pengujian unit layar Tracker: 6 kolom Kanban, toggle Papan/Tabel dengan filter aktif, update status/catatan via Panel Detail, dan tautan Dokumen.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
import { jobTrackService } from '../../services';
import type { MockJobTrackService } from '../../services/mockJobTrackService';
import { TrackerPage } from '../TrackerPage';

function renderTrackerPage() {
  return render(
    <MemoryRouter
      initialEntries={['/tracker']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProfileProvider>
        <Routes>
          <Route path="/tracker" element={<TrackerPage />} />
          <Route path="/lowongan/:jobId/dokumen" element={<div>Halaman Dokumen</div>} />
          <Route path="/cari" element={<div>Halaman Cari</div>} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>
  );
}

describe('TrackerPage', () => {
  it('menampilkan 6 kolom Kanban dengan total 34 lamaran dan badge jumlah 12, 5, 9, 3, 1, 4', async () => {
    renderTrackerPage();

    expect(await screen.findByRole('heading', { name: 'Tracker' })).toBeInTheDocument();
    // Tunggu data lamaran selesai dimuat sebelum memeriksa jumlah total dan badge kolom.
    expect(await screen.findByText('34 lamaran dilacak')).toBeInTheDocument();

    expect(screen.getByTestId('kanban-count-disimpan')).toHaveTextContent('12');
    expect(screen.getByTestId('kanban-count-disiapkan')).toHaveTextContent('5');
    expect(screen.getByTestId('kanban-count-terkirim')).toHaveTextContent('9');
    expect(screen.getByTestId('kanban-count-interview')).toHaveTextContent('3');
    expect(screen.getByTestId('kanban-count-diterima')).toHaveTextContent('1');
    expect(screen.getByTestId('kanban-count-ditolak')).toHaveTextContent('4');
  });

  it('toggle Papan/Tabel berpindah tampilan tanpa reload dan mempertahankan filter pencarian', async () => {
    const user = userEvent.setup();
    renderTrackerPage();

    await screen.findByText('34 lamaran dilacak');

    const searchInput = screen.getByLabelText('Cari lamaran');
    await user.type(searchInput, 'Mitra Data');

    expect(screen.getByText('Frontend Developer (React)')).toBeInTheDocument();
    expect(screen.queryByText('Junior Software Engineer')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Tabel' }));
    const table = screen.getByRole('table');
    expect(table).toHaveClass('min-w-[960px]');
    expect(within(table).getByText('Frontend Developer (React)')).toBeInTheDocument();
    expect(within(table).queryByText('Junior Software Engineer')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Papan' }));
    expect(screen.getByTestId('tracker-kanban-scroll')).toBeInTheDocument();
  });

  it('memperbarui status dari Disimpan ke Interview dan menyimpan catatan lewat Panel Detail', async () => {
    const user = userEvent.setup();
    renderTrackerPage();

    await screen.findByText('34 lamaran dilacak');

    const simpanCol = screen.getByTestId('kanban-col-disimpan');
    await user.click(within(simpanCol).getByRole('button', { name: /Junior Data Analyst/ }));

    const dialog = screen.getByRole('dialog', { name: 'Junior Data Analyst (SQL, Python)' });
    expect(within(dialog).getByRole('link', { name: 'Buka Dokumen' })).toHaveAttribute(
      'href',
      '/lowongan/3/dokumen'
    );

    await user.selectOptions(within(dialog).getByLabelText('Status'), 'INTERVIEW');
    const notesInput = within(dialog).getByLabelText('Catatan');
    await user.clear(notesInput);
    await user.type(notesInput, 'Jadwal interview besok');
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('kanban-count-disimpan')).toHaveTextContent('11');
    expect(screen.getByTestId('kanban-count-interview')).toHaveTextContent('4');

    // Catatan tersimpan tampil pada tampilan Tabel.
    await user.click(screen.getByRole('tab', { name: 'Tabel' }));
    expect(screen.getByText('Jadwal interview besok')).toBeInTheDocument();
  });

  it('menampilkan EmptyState saat belum ada lamaran sama sekali', async () => {
    (jobTrackService as MockJobTrackService).setEmptyMode(true);
    renderTrackerPage();

    expect(await screen.findByText('Belum ada lamaran dilacak')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cari Lowongan' })).toBeInTheDocument();
    (jobTrackService as MockJobTrackService).setEmptyMode(false);
  });
});
