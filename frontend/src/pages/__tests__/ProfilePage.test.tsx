// Pengujian unit layar Profil: tampil data Dimas Pratama, edit identitas + update Sidebar footer, tambah skill, dan hapus inline tanpa window.confirm.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
import { jobTrackService } from '../../services';
import { ServiceError } from '../../types/jobtrack';
import { ProfilePage } from '../ProfilePage';

function renderProfilePage() {
  return render(
    <MemoryRouter
      initialEntries={['/profil']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ProfileProvider>
        <Routes>
          <Route path="/profil" element={<ProfilePage />} />
        </Routes>
      </ProfileProvider>
    </MemoryRouter>
  );
}

describe('ProfilePage', () => {
  it('menampilkan identitas Dimas Pratama, pendidikan, pengalaman, 2 proyek, dan 7 skill', async () => {
    renderProfilePage();

    expect(await screen.findByRole('heading', { name: 'Dimas Pratama' })).toBeInTheDocument();
    expect(screen.getByText('Universitas Teknologi Nusantara')).toBeInTheDocument();
    expect(screen.getByText(/3\.68/)).toBeInTheDocument();
    expect(screen.getByText(/PT Arkadia Software/)).toBeInTheDocument();
    expect(screen.getByText('SiPantau')).toBeInTheDocument();
    expect(screen.getByText('Sistem Rekomendasi Katalog Buku')).toBeInTheDocument();

    for (const skill of [
      'React',
      'Tailwind CSS',
      'TypeScript',
      'Node.js',
      'Git',
      'PostgreSQL',
      'Python',
    ]) {
      expect(screen.getByText(skill)).toBeInTheDocument();
    }
  });

  it('mengubah nama identitas menjadi Budi Santoso langsung memperbarui kartu dan footer Sidebar', async () => {
    const user = userEvent.setup();
    renderProfilePage();

    await screen.findByRole('heading', { name: 'Dimas Pratama' });

    await user.click(screen.getByRole('button', { name: 'Edit Identitas' }));
    const nameInput = screen.getByLabelText(/Nama Lengkap/);
    await user.clear(nameInput);
    await user.type(nameInput, 'Budi Santoso');
    await user.click(screen.getByRole('button', { name: 'Simpan Identitas' }));

    expect(await screen.findByRole('heading', { name: 'Budi Santoso' })).toBeInTheDocument();

    const sidebar = screen.getByTestId('desktop-sidebar');
    expect(await within(sidebar).findByText('Budi Santoso')).toBeInTheDocument();
    expect(within(sidebar).getByText('BS')).toBeInTheDocument();
  });

  it('menambahkan skill baru Docker tingkat Menengah ke daftar skill', async () => {
    const user = userEvent.setup();
    renderProfilePage();

    await screen.findByRole('heading', { name: 'Dimas Pratama' });

    await user.click(screen.getByRole('button', { name: 'Tambah Skill' }));
    await user.type(screen.getByLabelText('Nama Skill'), 'Docker');
    await user.selectOptions(screen.getByLabelText('Tingkat Skill'), 'MENENGAH');
    await user.click(screen.getByRole('button', { name: 'Simpan Skill' }));

    expect(await screen.findByText('Docker')).toBeInTheDocument();
  });

  it('menghapus item skill dengan konfirmasi inline tanpa memanggil window.confirm', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm');
    renderProfilePage();

    await screen.findByText('Python');
    const pythonRow = screen.getByText('Python').closest('[data-testid^="skill-item-"]') as HTMLElement;

    await user.click(within(pythonRow).getByRole('button', { name: 'Hapus' }));
    await user.click(within(pythonRow).getByRole('button', { name: 'Ya, Hapus' }));

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(screen.queryByText('Python')).not.toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it('menjalankan alur Impor CV 3 langkah: tidak memanggil AI sebelum konfirmasi, menampilkan tahun 0 kosong, dan menyimpan aditif', async () => {
    const user = userEvent.setup();
    const parseSpy = vi.spyOn(jobTrackService, 'parseCvImport');
    const applySpy = vi.spyOn(jobTrackService, 'applyCvImport');
    renderProfilePage();

    await screen.findByRole('heading', { name: 'Dimas Pratama' });
    await user.click(screen.getByRole('button', { name: 'Impor CV' }));

    const fileInput = screen.getByLabelText('Pilih file PDF CV');
    const pdfFile = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
    await user.upload(fileInput, pdfFile);

    // Langkah 2: banner peringatan privasi dan textarea teredaksi tampil; AI belum dipanggil.
    expect(await screen.findByText('Teks ini akan dikirim ke layanan AI')).toBeInTheDocument();
    expect(parseSpy).not.toHaveBeenCalled();

    const textarea = screen.getByLabelText('Teks CV teredaksi');
    await user.type(textarea, '\nBaris disunting');
    await user.click(screen.getByRole('button', { name: 'Kirim ke AI' }));

    // AI dipanggil dengan teks hasil suntingan pengguna.
    expect(parseSpy).toHaveBeenCalledTimes(1);
    expect(parseSpy.mock.calls[0][0].redactedText).toContain('Baris disunting');

    // Langkah 3: tahun pendidikan 0 harus tampil kosong (bukan "0"), bagian Sertifikasi, kategori pengalaman & periode proyek tampil.
    expect(await screen.findByLabelText('Pendidikan 1 Tahun Masuk')).toHaveValue(null);
    expect(screen.getByLabelText('Pendidikan 1 Tahun Lulus')).toHaveValue(null);
    expect(screen.getByLabelText('Sertifikasi 1 Nama')).toHaveValue('BNSP Junior Web Developer');
    expect(screen.getByLabelText('Pengalaman 1 Kategori')).toHaveValue('KERJA');
    expect(screen.getByLabelText('Proyek 1 Periode')).toHaveValue('');
    await user.selectOptions(screen.getByLabelText('Pengalaman 1 Kategori'), 'PELATIHAN');
    await user.type(screen.getByLabelText('Proyek 1 Periode'), '2025');

    await user.click(screen.getByRole('button', { name: 'Simpan ke Profil' }));
    expect(applySpy).toHaveBeenCalledTimes(1);

    // Nama identitas lama tidak tertimpa, item baru muncul (termasuk sertifikasi), dan tidak tampil "0–0".
    expect(await screen.findByText('Politeknik Negeri Bandung')).toBeInTheDocument();
    expect(screen.getByText('BNSP Junior Web Developer')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dimas Pratama' })).toBeInTheDocument();
    expect(screen.getByText('D3 Teknik Komputer')).toBeInTheDocument();
    expect(screen.queryByText(/0–0/)).not.toBeInTheDocument();
    expect(await screen.findByText('Impor CV berhasil')).toBeInTheDocument();

    parseSpy.mockRestore();
    applySpy.mockRestore();
  });

  it('menambah, mengedit (termasuk tanggal kosong), dan menghapus inline sertifikasi di layar Profil', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm');
    renderProfilePage();

    expect(await screen.findByText('Belum ada data sertifikasi.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tambah Sertifikasi' }));
    await user.type(screen.getByLabelText('Nama Sertifikasi'), 'Bangkit Academy');
    await user.type(screen.getByLabelText('Penerbit Sertifikasi'), 'Google, GoTo, Traveloka');
    await user.type(screen.getByLabelText('Tanggal Sertifikasi'), 'Jan 2025');
    await user.click(screen.getByRole('button', { name: 'Simpan Sertifikasi' }));

    expect(await screen.findByText('Bangkit Academy')).toBeInTheDocument();
    expect(screen.getByText('Google, GoTo, Traveloka · Jan 2025')).toBeInTheDocument();

    const certRow = screen
      .getByText('Bangkit Academy')
      .closest('[data-testid^="certification-item-"]') as HTMLElement;

    // Edit: kosongkan tanggal agar tidak menyisakan pemisah menggantung atau "0".
    await user.click(within(certRow).getByRole('button', { name: 'Edit' }));
    await user.clear(screen.getByLabelText('Tanggal Sertifikasi'));
    await user.click(screen.getByRole('button', { name: 'Simpan Sertifikasi' }));

    expect(await screen.findByText('Google, GoTo, Traveloka')).toBeInTheDocument();
    expect(screen.queryByText(/Google, GoTo, Traveloka ·/)).not.toBeInTheDocument();

    await user.click(within(certRow).getByRole('button', { name: 'Hapus' }));
    await user.click(within(certRow).getByRole('button', { name: 'Ya, Hapus' }));

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(screen.queryByText('Bangkit Academy')).not.toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it('menampilkan galat PDF_NO_TEXT dan tidak lanjut ke tahap AI untuk PDF hasil scan', async () => {
    const user = userEvent.setup();
    const previewSpy = vi
      .spyOn(jobTrackService, 'previewCvImport')
      .mockRejectedValueOnce(
        new ServiceError(
          'PDF_NO_TEXT',
          'PDF tidak berisi teks. Gunakan PDF yang dibuat dari dokumen digital, bukan hasil scan.'
        )
      );
    const parseSpy = vi.spyOn(jobTrackService, 'parseCvImport');
    renderProfilePage();

    await screen.findByRole('heading', { name: 'Dimas Pratama' });
    await user.click(screen.getByRole('button', { name: 'Impor CV' }));

    const fileInput = screen.getByLabelText('Pilih file PDF CV');
    await user.upload(fileInput, new File(['%PDF-1.4'], 'scan.pdf', { type: 'application/pdf' }));

    expect(
      await screen.findByText(
        'PDF tidak berisi teks. Gunakan PDF yang dibuat dari dokumen digital, bukan hasil scan.'
      )
    ).toBeInTheDocument();
    expect(screen.queryByText('Teks ini akan dikirim ke layanan AI')).not.toBeInTheDocument();
    expect(parseSpy).not.toHaveBeenCalled();

    previewSpy.mockRestore();
    parseSpy.mockRestore();
  });

  it('menambah pengalaman kategori Organisasi, mengubah ke Pelatihan, serta menambah proyek dengan dan tanpa periode', async () => {
    const user = userEvent.setup();
    renderProfilePage();

    await screen.findByRole('heading', { name: 'Dimas Pratama' });

    // Pengalaman kategori Organisasi -> ubah ke Pelatihan
    await user.click(screen.getByRole('button', { name: 'Tambah Pengalaman' }));
    await user.type(screen.getByLabelText('Peran'), 'Staf Kominfo');
    await user.type(screen.getByLabelText('Perusahaan'), 'HIMATRO');
    await user.type(screen.getByLabelText('Periode'), 'Apr 2024 – Nov 2024');
    await user.selectOptions(screen.getByLabelText('Kategori Pengalaman'), 'ORGANISASI');
    await user.type(screen.getByLabelText('Deskripsi Pengalaman'), 'Mengelola informasi akademik.');
    await user.click(screen.getByRole('button', { name: 'Simpan Pengalaman' }));

    const expRow = (await screen.findByText(/Staf Kominfo · HIMATRO/)).closest(
      '[data-testid^="experience-item-"]'
    ) as HTMLElement;
    expect(within(expRow).getByText('Organisasi')).toBeInTheDocument();

    await user.click(within(expRow).getByRole('button', { name: 'Edit' }));
    await user.selectOptions(screen.getByLabelText('Kategori Pengalaman'), 'PELATIHAN');
    await user.click(screen.getByRole('button', { name: 'Simpan Pengalaman' }));
    expect(await within(expRow).findByText('Pelatihan')).toBeInTheDocument();

    // Proyek dengan periode terisi
    await user.click(screen.getByRole('button', { name: 'Tambah Proyek' }));
    await user.type(screen.getByLabelText('Nama Proyek'), 'SPK ISPO');
    await user.type(screen.getByLabelText('Periode Proyek'), 'Agu 2025 – Jun 2026');
    await user.type(screen.getByLabelText('Tech Stack'), 'Laravel, PHP, MySQL');
    await user.type(screen.getByLabelText('Deskripsi Proyek'), 'Sistem pendukung keputusan.');
    await user.click(screen.getByRole('button', { name: 'Simpan Proyek' }));

    const projRow = (await screen.findByText('SPK ISPO')).closest(
      '[data-testid^="project-item-"]'
    ) as HTMLElement;
    expect(within(projRow).getByText('Agu 2025 – Jun 2026 · Laravel, PHP, MySQL')).toBeInTheDocument();

    // Proyek tanpa periode tidak menampilkan pemisah menggantung
    await user.click(screen.getByRole('button', { name: 'Tambah Proyek' }));
    await user.type(screen.getByLabelText('Nama Proyek'), 'Proyek Polos');
    await user.type(screen.getByLabelText('Tech Stack'), 'TypeScript');
    await user.type(screen.getByLabelText('Deskripsi Proyek'), 'Tanpa periode.');
    await user.click(screen.getByRole('button', { name: 'Simpan Proyek' }));

    const projPlainRow = (await screen.findByText('Proyek Polos')).closest(
      '[data-testid^="project-item-"]'
    ) as HTMLElement;
    expect(within(projPlainRow).getByText('TypeScript')).toBeInTheDocument();
    expect(within(projPlainRow).queryByText(/· TypeScript/)).not.toBeInTheDocument();
  });
});
