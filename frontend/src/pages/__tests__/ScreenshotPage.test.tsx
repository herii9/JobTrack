// Pengujian unit layar Tambah dari Screenshot: validasi file, ekstraksi normal + keyakinan AI, mode email/portal, Memproses, Gagal Baca, dan simpan.

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
import { jobTrackService } from '../../services';
import { ScreenshotPage } from '../ScreenshotPage';

function renderScreenshotPage(initialEntry = '/screenshot') {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProfileProvider>
        <Routes>
          <Route path="/screenshot" element={<ScreenshotPage />} />
          <Route path="/tracker" element={<div>Halaman Tracker</div>} />
          <Route path="/lowongan/:jobId/saran" element={<div>Halaman Saran</div>} />
          <Route path="/" element={<div>Halaman Dashboard</div>} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>
  );
}

describe('ScreenshotPage', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview-url');
    URL.revokeObjectURL = vi.fn();
  });

  it('menolak file non-gambar (.pdf) dengan banner galat tanpa memanggil extractScreenshots', async () => {
    const spy = vi.spyOn(jobTrackService, 'extractScreenshots');
    renderScreenshotPage();

    const input = screen.getByLabelText('Pilih file screenshot');
    const pdfFile = new File(['dummy'], 'lowongan.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [pdfFile] } });

    expect(await screen.findByText('File tidak didukung')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('menampilkan hasil ekstraksi, keyakinan AI 96%, dan pill Perlu dicek untuk file gambar normal', async () => {
    renderScreenshotPage();

    const input = screen.getByLabelText('Pilih file screenshot');
    const pngFile = new File(['img-bytes'], 'loker.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [pngFile] } });

    expect(await screen.findByDisplayValue('Frontend Developer (React)')).toBeInTheDocument();
    expect(screen.getByText('AI 96%')).toBeInTheDocument();
    expect(screen.getAllByText('Perlu dicek').length).toBeGreaterThanOrEqual(1);
    // Catatan privasi pl12 & PRD Bagian 10 selalu tampil di bawah dropzone.
    expect(
      screen.getByText(
        'Unggah hanya tangkapan layar lowongan. Jangan sertakan data pribadi (CV, KTP, nomor telepon).'
      )
    ).toBeInTheDocument();
  });

  it('mengganti label kontak menjadi Link Portal Lamaran saat Cara Melamar diubah ke PORTAL', async () => {
    const user = userEvent.setup();
    renderScreenshotPage();

    const input = screen.getByLabelText('Pilih file screenshot');
    const pngFile = new File(['img-bytes'], 'loker.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [pngFile] } });

    const methodSelect = await screen.findByLabelText('Cara Melamar');
    expect(screen.getByLabelText(/Alamat Email Lamaran/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Format Subjek Email/)).toBeInTheDocument();

    await user.selectOptions(methodSelect, 'PORTAL');
    expect(screen.getByLabelText(/Link Portal Lamaran/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Format Subjek Email/)).not.toBeInTheDocument();
  });

  it('menampilkan kondisi Memproses pada /screenshot?demo=processing', async () => {
    renderScreenshotPage('/screenshot?demo=processing');

    expect(await screen.findByText('AI sedang membaca screenshot')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
    expect(screen.getByText('Mengunggah gambar')).toBeInTheDocument();
    expect(screen.getByText('Membaca teks dan detail lowongan')).toBeInTheDocument();
    expect(screen.getByText('Menilai kecocokan awal')).toBeInTheDocument();
  });

  it('menampilkan kondisi Gagal Baca (blur-[2px], banner galat, Unggah ulang, Isi manual) untuk file gagal dan ?demo=ocr-error', async () => {
    const user = userEvent.setup();
    renderScreenshotPage();

    const input = screen.getByLabelText('Pilih file screenshot');
    const badFile = new File(['blur'], 'loker-gagal.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [badFile] } });

    expect(await screen.findByText('Gambar tidak dapat dibaca')).toBeInTheDocument();
    const previewImg = screen.getByAltText('Pratinjau loker-gagal.png');
    expect(previewImg).toHaveClass('blur-[2px]');
    expect(screen.getByRole('button', { name: 'Unggah ulang' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Isi manual' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Posisi/)).toHaveClass('border-rose-400');

    // Transisi Isi manual membuka form kosong siap isi.
    await user.click(screen.getByRole('button', { name: 'Isi manual' }));
    expect(screen.getByLabelText(/Posisi/)).toBeEnabled();
  });

  it('memvalidasi field wajib kosong (Posisi dan Alamat Email) lalu berhasil setelah diisi manual', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(jobTrackService, 'confirmScreenshotJob');
    renderScreenshotPage('/screenshot?demo=ocr-error');

    await user.click(await screen.findByRole('button', { name: 'Isi manual' }));
    await user.click(screen.getByRole('button', { name: 'Simpan & Tinjau Saran' }));

    expect(screen.getAllByText('Wajib diisi').length).toBeGreaterThanOrEqual(2);
    expect(spy).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Posisi/), 'Junior Backend Developer');
    await user.type(screen.getByLabelText(/Perusahaan/), 'PT Maju Teknologi');
    await user.type(screen.getByLabelText(/Alamat Email Lamaran/), 'hr@majutek.id');
    await user.click(screen.getByRole('button', { name: 'Simpan & Tinjau Saran' }));

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Junior Backend Developer',
        company: 'PT Maju Teknologi',
        applyTarget: 'hr@majutek.id',
        saveToTracker: true,
      })
    );
    expect(await screen.findByText('Halaman Saran')).toBeInTheDocument();
    spy.mockRestore();
  });

  it('menyimpan hasil ekstraksi normal dan navigasi ke Tinjau Saran', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(jobTrackService, 'confirmScreenshotJob');
    renderScreenshotPage();

    const input = screen.getByLabelText('Pilih file screenshot');
    const pngFile = new File(['img-bytes'], 'loker.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [pngFile] } });

    await screen.findByDisplayValue('Frontend Developer (React)');
    await user.click(screen.getByRole('button', { name: 'Simpan & Tinjau Saran' }));

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Frontend Developer (React)',
        saveToTracker: true,
      })
    );
    expect(await screen.findByText('Halaman Saran')).toBeInTheDocument();
    spy.mockRestore();
  });
});
