// Pengujian unit layar Profil: tampil data Dimas Pratama, edit identitas + update Sidebar footer, tambah skill, dan hapus inline tanpa window.confirm.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '../../context/ProfileContext';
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
});
