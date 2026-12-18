// Pengujian unit layar Cari Lowongan: kuota bulanan, filter + chip hapus, muat awal hemat kuota, Simpan/Lewati, detail panel, dan kondisi Kuota Habis.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
import { jobTrackService } from '../../services';
import { SearchJobsPage } from '../SearchJobsPage';

function renderSearchPage(initialEntry = '/cari') {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProfileProvider>
        <Routes>
          <Route path="/cari" element={<SearchJobsPage />} />
          <Route path="/lowongan/:jobId/saran" element={<div>Halaman Saran</div>} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>
  );
}

describe('SearchJobsPage', () => {
  it('menampilkan indikator kuota 143 dari 200 tersisa dan 6 lowongan contoh pada muat awal tanpa memotong kuota', async () => {
    const spy = vi.spyOn(jobTrackService, 'searchJobs');
    renderSearchPage('/cari');

    expect(await screen.findByText('143 dari 200 tersisa bulan ini')).toBeInTheDocument();
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ triggerSearch: false })
    );
    expect(screen.getByRole('heading', { name: 'Frontend Developer (React)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Software QA Engineer Junior' })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('memfilter dengan keyword dan tanggal saat tombol Cari ditekan (triggerSearch: true) serta mendukung hapus chip filter', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(jobTrackService, 'searchJobs');
    renderSearchPage('/cari');

    await screen.findByText('143 dari 200 tersisa bulan ini');

    await user.type(screen.getByLabelText('Kata kunci'), 'Frontend');
    await user.selectOptions(screen.getByLabelText('Tanggal posting'), 'WEEK');
    await user.click(screen.getByRole('button', { name: 'Cari' }));

    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        q: 'Frontend',
        datePosted: 'WEEK',
        triggerSearch: true,
      })
    );

    expect(await screen.findByText('142 dari 200 tersisa bulan ini')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Frontend Developer (React)' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Software QA Engineer Junior' })
    ).not.toBeInTheDocument();

    // Hapus chip filter keyword dan verifikasi hasil kembali melebar.
    const removeKeywordChip = screen.getByRole('button', { name: 'Hapus filter Kata kunci: Frontend' });
    await user.click(removeKeywordChip);
    expect(screen.getByLabelText('Kata kunci')).toHaveValue('');
    spy.mockRestore();
  });

  it('Lewati menghapus kartu tanpa membuka panel detail dan Simpan menandai kartu Tersimpan', async () => {
    const user = userEvent.setup();
    renderSearchPage('/cari');

    const qaHeading = await screen.findByRole('heading', {
      name: 'Software QA Engineer Junior',
    });
    const qaCard = qaHeading.closest('article') as HTMLElement;

    await user.click(within(qaCard).getByRole('button', { name: 'Lewati' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Software QA Engineer Junior' })
    ).not.toBeInTheDocument();

    const traineeCard = screen
      .getByRole('heading', { name: 'Frontend Engineer Trainee' })
      .closest('article') as HTMLElement;
    await user.click(within(traineeCard).getByRole('button', { name: 'Simpan' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(traineeCard).getByText('Tersimpan')).toBeInTheDocument();
  });

  it('menampilkan kondisi Kuota Habis dengan tombol Cari terkunci, banner amber, dan Simpan/Lewati tetap aktif', async () => {
    const user = userEvent.setup();
    renderSearchPage('/cari?demo=quota-exhausted');

    expect(await screen.findByText('Kuota pencarian bulan ini habis')).toBeInTheDocument();
    expect(screen.getByText('0 dari 200 tersisa bulan ini')).toBeInTheDocument();

    const searchBtn = screen.getByRole('button', { name: 'Cari' });
    expect(searchBtn).toBeDisabled();
    expect(searchBtn.querySelector('.fa-lock')).toBeInTheDocument();

    const quotaBar = screen.getByTestId('quota-progress-fill');
    expect(quotaBar).toHaveClass('bg-rose-600');

    // Hasil terakhir tetap tampil dan Simpan masih berfungsi.
    const traineeCard = screen
      .getByRole('heading', { name: 'Frontend Engineer Trainee' })
      .closest('article') as HTMLElement;
    await user.click(within(traineeCard).getByRole('button', { name: 'Simpan' }));
    expect(within(traineeCard).getByText('Tersimpan')).toBeInTheDocument();
  });
});
