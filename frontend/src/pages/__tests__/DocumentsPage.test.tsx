// Pengujian unit layar Dokumen: varian Email/Portal, checkbox lampiran, larangan tombol kirim, Gmail Belum Terhubung, fallback Salin Email, dan pratinjau real-time.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
import { jobTrackService } from '../../services';
import { ServiceError } from '../../types/jobtrack';
import { DocumentsPage } from '../DocumentsPage';

function renderDocumentsPage(initialEntry: string) {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProfileProvider>
        <Routes>
          <Route path="/lowongan/:jobId/dokumen" element={<DocumentsPage />} />
          <Route path="/pengaturan" element={<div>Halaman Pengaturan</div>} />
          <Route path="/cari" element={<div>Halaman Cari</div>} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>
  );
}

describe('DocumentsPage', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
      writable: true,
    });
  });

  it('jalur EMAIL menampilkan Stepper langkah 3, 3 tab, toolbar 5 tombol, checkbox lampiran default tercentang, dan TANPA tombol kirim', async () => {
    renderDocumentsPage('/lowongan/1/dokumen');

    expect(await screen.findByRole('heading', { name: 'Dokumen' })).toBeInTheDocument();
    expect(screen.getByText('Draft Gmail')).toBeInTheDocument();
    expect(screen.getByText('3')).toHaveClass('bg-brand', 'text-white');

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(['CV', 'Cover Letter', 'Email']);

    // Toolbar editor memiliki 5 aksi sintaks Markdown.
    expect(screen.getByRole('button', { name: 'Tebal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Miring' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Judul bagian' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Daftar poin' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tautan' })).toBeInTheDocument();

    expect(screen.getByLabelText('Lampirkan CV (PDF)')).toBeChecked();
    expect(screen.getByLabelText('Lampirkan Cover Letter (PDF)')).toBeChecked();
    expect(screen.getByRole('button', { name: 'Unduh PDF' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buat Draft Gmail' })).toBeInTheDocument();

    // Pastikan tidak ada tombol kirim email di seluruh layar Dokumen.
    expect(screen.queryByRole('button', { name: /^Kirim(\s|$)/i })).not.toBeInTheDocument();
  });

  it('melepas centang Cover Letter meneruskan nilai tepat ke createGmailDraft dan tidak mengubah status ke TERKIRIM', async () => {
    const user = userEvent.setup();
    const draftSpy = vi.spyOn(jobTrackService, 'createGmailDraft');
    renderDocumentsPage('/lowongan/1/dokumen');

    await screen.findByRole('heading', { name: 'Dokumen' });

    await user.click(screen.getByLabelText('Lampirkan Cover Letter (PDF)'));
    await user.click(screen.getByRole('button', { name: 'Buat Draft Gmail' }));

    expect(draftSpy).toHaveBeenCalledWith(1, {
      attachCv: true,
      attachCoverLetter: false,
    });
    expect(await screen.findByRole('link', { name: 'Buka Draft di Gmail' })).toBeInTheDocument();

    const apps = await jobTrackService.listApplications();
    const appJob1 = apps.find((a) => a.jobId === 1);
    expect(appJob1?.status).not.toBe('TERKIRIM');
    draftSpy.mockRestore();
  });

  it('jalur PORTAL menyembunyikan tab Email, menampilkan Buka Link Lamaran dan Tandai Terkirim', async () => {
    const user = userEvent.setup();
    const submitSpy = vi.spyOn(jobTrackService, 'markJobAsSubmitted');
    renderDocumentsPage('/lowongan/2/dokumen');

    await screen.findByRole('heading', { name: 'Dokumen' });
    expect(screen.getByText('Lamar di Portal')).toBeInTheDocument();

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(['CV', 'Cover Letter']);
    expect(screen.queryByLabelText('Lampirkan CV (PDF)')).not.toBeInTheDocument();

    const portalLink = screen.getByRole('link', { name: 'Buka Link Lamaran' });
    expect(portalLink).toHaveAttribute('target', '_blank');
    expect(portalLink).toHaveAttribute('rel', 'noopener noreferrer');

    await user.click(screen.getByRole('button', { name: 'Tandai Terkirim' }));
    expect(submitSpy).toHaveBeenCalledWith(2);
    expect(await screen.findByRole('button', { name: 'Sudah Terkirim' })).toBeDisabled();
    submitSpy.mockRestore();
  });

  it('kondisi Gmail Belum Terhubung menonaktifkan Buat Draft Gmail tetapi Unduh PDF tetap aktif', async () => {
    renderDocumentsPage('/lowongan/1/dokumen?demo=gmail-disconnected');

    const statusMatches = await screen.findAllByText('Gmail belum terhubung');
    expect(statusMatches.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: 'Hubungkan Gmail' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buat Draft Gmail' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Unduh PDF' })).toBeEnabled();
  });

  it('saat createGmailDraft gagal GMAIL_TOKEN_EXPIRED menampilkan banner galat dengan Salin Email dan Hubungkan Ulang Gmail', async () => {
    const user = userEvent.setup();
    const clipboardSpy = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);
    const draftSpy = vi
      .spyOn(jobTrackService, 'createGmailDraft')
      .mockRejectedValueOnce(
        new ServiceError(
          'GMAIL_TOKEN_EXPIRED',
          'Koneksi Gmail kedaluwarsa. Hubungkan ulang Gmail di Pengaturan, atau salin isi email di bawah.'
        )
      );

    renderDocumentsPage('/lowongan/1/dokumen');
    await screen.findByRole('heading', { name: 'Dokumen' });

    await user.click(screen.getByRole('button', { name: 'Buat Draft Gmail' }));

    const alertBanner = await screen.findByRole('alert');
    expect(within(alertBanner).getByText('Gagal membuat draft Gmail')).toBeInTheDocument();
    expect(
      within(alertBanner).getByRole('button', { name: 'Hubungkan Ulang Gmail' })
    ).toBeInTheDocument();

    const copyBtn = within(alertBanner).getByRole('button', { name: 'Salin Email' });
    await user.click(copyBtn);
    expect(clipboardSpy).toHaveBeenCalledTimes(1);
    expect(await within(alertBanner).findByText('Tersalin')).toBeInTheDocument();

    clipboardSpy.mockRestore();
    draftSpy.mockRestore();
  });

  it('memperbarui pratinjau kanan real-time saat editor diketik dan memanggil saveDocument saat Simpan diklik', async () => {
    const user = userEvent.setup();
    const saveSpy = vi.spyOn(jobTrackService, 'saveDocument');
    renderDocumentsPage('/lowongan/1/dokumen');

    const editor = await screen.findByLabelText('Editor Markdown CV');
    await user.type(editor, '\nTambahan Real-Time 2025');

    const preview = screen.getByTestId('document-preview-paper');
    expect(within(preview).getByText(/Tambahan Real-Time 2025/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(saveSpy).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        cvMarkdown: expect.stringContaining('Tambahan Real-Time 2025'),
      })
    );
    saveSpy.mockRestore();
  });
});
