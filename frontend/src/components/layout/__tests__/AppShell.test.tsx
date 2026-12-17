import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from '../AppShell';

describe('AppShell', () => {
  it('menampilkan logo JobTrack dan 6 menu dengan urutan tetap serta footer pengguna', () => {
    render(
      <MemoryRouter
        initialEntries={['/']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppShell>
          <h1>Konten Uji</h1>
        </AppShell>
      </MemoryRouter>
    );

    const sidebar = screen.getByTestId('desktop-sidebar');
    expect(within(sidebar).getByText('JobTrack')).toBeInTheDocument();

    const navLinks = within(sidebar).getAllByRole('link');
    expect(navLinks.map((link) => link.textContent?.trim())).toEqual([
      'Dashboard',
      'Cari Lowongan',
      'Tambah dari Screenshot',
      'Tracker',
      'Profil',
      'Pengaturan',
    ]);

    expect(navLinks[0]).toHaveClass('bg-brand-soft', 'text-brand');
    expect(within(sidebar).getByText('DP')).toBeInTheDocument();
    expect(within(sidebar).getByText('Dimas Pratama')).toBeInTheDocument();
    expect(within(sidebar).getByText('Fresh graduate Informatika')).toBeInTheDocument();
    expect(screen.getByText('Konten Uji')).toBeInTheDocument();
  });

  it('menyorot menu asal menggunakan activeNavOverride pada rute Tinjau Saran atau Dokumen', () => {
    render(
      <MemoryRouter
        initialEntries={['/lowongan/1/saran']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppShell activeNavOverride="screenshot">
          <p>Tinjau Saran</p>
        </AppShell>
      </MemoryRouter>
    );

    const sidebar = screen.getByTestId('desktop-sidebar');
    const screenshotLink = within(sidebar).getByRole('link', {
      name: 'Tambah dari Screenshot',
    });
    const dashboardLink = within(sidebar).getByRole('link', { name: 'Dashboard' });

    expect(screenshotLink).toHaveClass('bg-brand-soft', 'text-brand');
    expect(dashboardLink).not.toHaveClass('bg-brand-soft');
  });

  it('membuka drawer mobile saat tombol menu diklik dan menutup dengan Escape atau backdrop', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter
        initialEntries={['/cari']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppShell
          userInitials="AR"
          userName="Aris Rahman"
          userHeadline="Fresh graduate TI"
        >
          <p>Cari Lowongan</p>
        </AppShell>
      </MemoryRouter>
    );

    expect(screen.queryByRole('dialog', { name: 'Menu navigasi' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Buka menu navigasi' }));
    const drawer = screen.getByRole('dialog', { name: 'Menu navigasi' });
    expect(drawer).toBeInTheDocument();
    expect(within(drawer).getByText('AR')).toBeInTheDocument();
    expect(within(drawer).getByText('Aris Rahman')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Menu navigasi' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Buka menu navigasi' }));
    expect(screen.getByRole('dialog', { name: 'Menu navigasi' })).toBeInTheDocument();

    await user.click(screen.getByTestId('mobile-drawer-backdrop'));
    expect(screen.queryByRole('dialog', { name: 'Menu navigasi' })).not.toBeInTheDocument();
  });

  it('menutup drawer mobile saat link aktif diklik serta mengelola fokus dan scroll lock', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter
        initialEntries={['/cari']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppShell>
          <p>Cari Lowongan</p>
        </AppShell>
      </MemoryRouter>
    );

    const trigger = screen.getByRole('button', { name: 'Buka menu navigasi' });
    await user.click(trigger);

    const drawer = screen.getByRole('dialog', { name: 'Menu navigasi' });
    expect(document.body.style.overflow).toBe('hidden');
    expect(within(drawer).getByRole('button', { name: 'Tutup menu navigasi' })).toHaveFocus();

    await user.click(within(drawer).getByRole('link', { name: 'Cari Lowongan' }));
    expect(screen.queryByRole('dialog', { name: 'Menu navigasi' })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(trigger).toHaveFocus();
  });
});
