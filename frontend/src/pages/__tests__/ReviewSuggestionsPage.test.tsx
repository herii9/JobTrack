// Pengujian unit layar Tinjau Saran: Stepper email/portal, highlight sidebar asal, Setuju/Edit/Tolak, progres akurat, Buat Dokumen, dan NOT_FOUND.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
import { jobTrackService } from '../../services';
import { ReviewSuggestionsPage } from '../ReviewSuggestionsPage';

function renderReviewPage(initialEntry: string) {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProfileProvider>
        <Routes>
          <Route path="/lowongan/:jobId/saran" element={<ReviewSuggestionsPage />} />
          <Route path="/lowongan/:jobId/dokumen" element={<div>Halaman Dokumen</div>} />
          <Route path="/cari" element={<div>Halaman Cari</div>} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>
  );
}

describe('ReviewSuggestionsPage', () => {
  it('menampilkan Stepper langkah 2 aktif jalur email, skill cocok/kurang, dan daftar kartu saran', async () => {
    renderReviewPage('/lowongan/1/saran');

    expect(await screen.findByRole('heading', { name: 'Tinjau Saran' })).toBeInTheDocument();
    expect(screen.getByText('Draft Gmail')).toBeInTheDocument();
    expect(screen.getByText('2')).toHaveClass('bg-brand', 'text-white');

    // Skill cocok dan skill kurang tampil sesuai design.md.
    expect(screen.getByText('Skill cocok')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('Skill kurang')).toBeInTheDocument();
    expect(screen.getByText('Next.js')).toBeInTheDocument();
    expect(
      screen.getByText('Skill yang kurang tidak akan ditambahkan ke CV.')
    ).toBeInTheDocument();

    expect(screen.getByText('0 dari 4 perubahan diputuskan')).toBeInTheDocument();
    expect(screen.getByText('Ringkasan Profil')).toBeInTheDocument();
  });

  it('menampilkan langkah 4 "Lamar di Portal" untuk lowongan jalur PORTAL', async () => {
    renderReviewPage('/lowongan/2/saran');

    expect(await screen.findByRole('heading', { name: 'Tinjau Saran' })).toBeInTheDocument();
    expect(screen.getByText('Lamar di Portal')).toBeInTheDocument();
    expect(screen.queryByText('Draft Gmail')).not.toBeInTheDocument();
  });

  it('memperbarui pill status dan progres tanpa menghitung ganda saat keputusan diganti', async () => {
    const user = userEvent.setup();
    renderReviewPage('/lowongan/1/saran');

    const firstHeading = await screen.findByRole('heading', { name: 'Ringkasan Profil' });
    const firstCard = firstHeading.closest('article') as HTMLElement;

    await user.click(within(firstCard).getByRole('button', { name: 'Setuju' }));
    expect(await within(firstCard).findByText('Disetujui')).toBeInTheDocument();
    expect(screen.getByText('1 dari 4 perubahan diputuskan')).toBeInTheDocument();

    // Mengubah keputusan item yang sama tidak boleh menaikkan decidedCount menjadi 2.
    await user.click(within(firstCard).getByRole('button', { name: 'Tolak' }));
    expect(await within(firstCard).findByText('Ditolak')).toBeInTheDocument();
    expect(screen.getByText('1 dari 4 perubahan diputuskan')).toBeInTheDocument();
  });

  it('mendukung Edit inline (Batal tanpa memanggil service, Simpan Edit memperbarui teks SESUDAH)', async () => {
    const user = userEvent.setup();
    const decideSpy = vi.spyOn(jobTrackService, 'updateSuggestionDecision');
    renderReviewPage('/lowongan/1/saran');

    const firstHeading = await screen.findByRole('heading', { name: 'Ringkasan Profil' });
    const firstCard = firstHeading.closest('article') as HTMLElement;

    await user.click(within(firstCard).getByRole('button', { name: 'Edit' }));
    const textarea = within(firstCard).getByLabelText('Edit saran Ringkasan Profil');
    await user.clear(textarea);
    await user.type(textarea, 'Batal ini');
    await user.click(within(firstCard).getByRole('button', { name: 'Batal' }));
    expect(decideSpy).not.toHaveBeenCalled();

    await user.click(within(firstCard).getByRole('button', { name: 'Edit' }));
    const textareaAgain = within(firstCard).getByLabelText('Edit saran Ringkasan Profil');
    await user.clear(textareaAgain);
    await user.type(textareaAgain, 'Ringkasan hasil revisi manual kandidat');
    await user.click(within(firstCard).getByRole('button', { name: 'Simpan Edit' }));

    expect(await within(firstCard).findByText('Diedit')).toBeInTheDocument();
    expect(
      within(firstCard).getByText('Ringkasan hasil revisi manual kandidat')
    ).toBeInTheDocument();
    expect(decideSpy).toHaveBeenCalledWith(1, 1, {
      decision: 'EDITED',
      editedText: 'Ringkasan hasil revisi manual kandidat',
    });
    decideSpy.mockRestore();
  });

  it('menyorot menu "Tambah dari Screenshot" di sidebar untuk lowongan bersumber SCREENSHOT', async () => {
    const created = await jobTrackService.confirmScreenshotJob({
      uploadIds: [999],
      title: 'Frontend Intern Screenshot',
      company: 'PT Uji Screenshot',
      location: 'Bandung',
      workType: 'HYBRID',
      applyMethod: 'EMAIL',
      applyTarget: 'hr@ujiscreenshot.id',
      description: 'Deskripsi test screenshot',
      requirements: ['React'],
      saveToTracker: true,
    });

    renderReviewPage(`/lowongan/${created.job.id}/saran`);

    expect(await screen.findByRole('heading', { name: 'Tinjau Saran' })).toBeInTheDocument();
    const sidebar = screen.getByTestId('desktop-sidebar');
    const screenshotLink = within(sidebar).getByRole('link', {
      name: 'Tambah dari Screenshot',
    });
    expect(screenshotLink).toHaveClass('bg-brand-soft', 'text-brand');
  });

  it('memanggil generateDocument(1) dan menavigasi ke /lowongan/1/dokumen saat Buat Dokumen diklik', async () => {
    const user = userEvent.setup();
    const genSpy = vi.spyOn(jobTrackService, 'generateDocument');
    renderReviewPage('/lowongan/1/saran');

    await screen.findByRole('heading', { name: 'Tinjau Saran' });
    const buttons = screen.getAllByRole('button', { name: 'Buat Dokumen' });
    await user.click(buttons[0]);

    expect(genSpy).toHaveBeenCalledWith(1);
    expect(await screen.findByText('Halaman Dokumen')).toBeInTheDocument();
    genSpy.mockRestore();
  });

  it('menampilkan pesan galat dan tombol kembali saat lowongan tidak ditemukan (NOT_FOUND)', async () => {
    const user = userEvent.setup();
    renderReviewPage('/lowongan/99999/saran');

    expect(await screen.findByText('Lowongan tidak ditemukan')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Kembali ke Cari Lowongan' }));
    expect(await screen.findByText('Halaman Cari')).toBeInTheDocument();
  });
});
