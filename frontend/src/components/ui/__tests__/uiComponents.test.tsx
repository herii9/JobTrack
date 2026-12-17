import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { STATUS_META, STATUS_ORDER, getMatchScoreStyle } from '../../../constants/status';
import { Button } from '../Button';
import { StatusPill } from '../StatusPill';
import { MatchScoreBar } from '../MatchScoreBar';
import { Banner } from '../Banner';
import { EmptyState } from '../EmptyState';
import { SlideOverPanel } from '../SlideOverPanel';
import { Stepper } from '../Stepper';

describe('Komponen UI Dasar JobTrack', () => {
  describe('StatusPill & STATUS_META', () => {
    it('merender semua 6 status dengan label, warna pill, dan dot yang tepat', () => {
      expect(STATUS_ORDER).toEqual([
        'DISIMPAN',
        'DISIAPKAN',
        'TERKIRIM',
        'INTERVIEW',
        'DITERIMA',
        'DITOLAK',
      ]);

      for (const status of STATUS_ORDER) {
        const meta = STATUS_META[status];
        const { unmount } = render(<StatusPill status={status} />);
        const pill = screen.getByText(meta.label).closest('span');
        expect(pill).toBeInTheDocument();
        expect(pill).toHaveClass(meta.pillBg, meta.pillText);

        const dot = pill?.querySelector('[data-testid="status-dot"]');
        expect(dot).toBeInTheDocument();
        expect(dot).toHaveClass(meta.dotClass);
        unmount();
      }
    });
  });

  describe('MatchScoreBar & getMatchScoreStyle', () => {
    it('menerapkan warna emerald (80-100), amber (60-79), dan slate (0-59) pada batas tepi', () => {
      expect(getMatchScoreStyle(80)).toMatchObject({
        clamped: 80,
        textClass: 'text-emerald-700',
        barClass: 'bg-emerald-600',
      });
      expect(getMatchScoreStyle(100)).toMatchObject({
        clamped: 100,
        textClass: 'text-emerald-700',
        barClass: 'bg-emerald-600',
      });
      expect(getMatchScoreStyle(60)).toMatchObject({
        clamped: 60,
        textClass: 'text-amber-700',
        barClass: 'bg-amber-500',
      });
      expect(getMatchScoreStyle(79)).toMatchObject({
        clamped: 79,
        textClass: 'text-amber-700',
        barClass: 'bg-amber-500',
      });
      expect(getMatchScoreStyle(0)).toMatchObject({
        clamped: 0,
        textClass: 'text-slate-600',
        barClass: 'bg-slate-400',
      });
      expect(getMatchScoreStyle(59)).toMatchObject({
        clamped: 59,
        textClass: 'text-slate-600',
        barClass: 'bg-slate-400',
      });
    });

    it('melakukan clamp nilai di luar 0-100 ke rentang [0, 100]', () => {
      const { rerender } = render(<MatchScoreBar score={-5} showLabel />);
      expect(screen.getByText('0%')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');

      rerender(<MatchScoreBar score={120} showLabel />);
      expect(screen.getByText('100%')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    });
  });

  describe('Button', () => {
    it('mendukung varian primary, secondary, ghost, destructive, ukuran md/sm, ikon, dan disabled', () => {
      const { rerender } = render(
        <Button variant="primary" size="md" iconClass="fa-solid fa-plus">
          Tambah Lowongan
        </Button>
      );
      const btn = screen.getByRole('button', { name: 'Tambah Lowongan' });
      expect(btn).toHaveClass('bg-brand', 'text-white', 'h-10', 'rounded-lg');
      expect(btn.querySelector('i')).toHaveClass('fa-solid', 'fa-plus');

      rerender(
        <Button variant="secondary" size="sm">
          Simpan
        </Button>
      );
      expect(screen.getByRole('button', { name: 'Simpan' })).toHaveClass(
        'border-slate-300',
        'bg-white',
        'h-9',
        'rounded-md'
      );

      rerender(<Button variant="ghost">Batal</Button>);
      expect(screen.getByRole('button', { name: 'Batal' })).toHaveClass('text-slate-600');

      rerender(<Button variant="destructive">Tolak</Button>);
      expect(screen.getByRole('button', { name: 'Tolak' })).toHaveClass('text-rose-700');

      rerender(
        <Button variant="primary" disabled>
          Terkunci
        </Button>
      );
      const disabledBtn = screen.getByRole('button', { name: 'Terkunci' });
      expect(disabledBtn).toBeDisabled();
      expect(disabledBtn).toHaveClass('opacity-50', 'cursor-not-allowed');
    });
  });

  describe('Banner', () => {
    it('merender varian error, warning, dan info lengkap dengan judul, deskripsi, dan aksi', () => {
      const { rerender, container } = render(
        <Banner
          variant="error"
          title="Gambar tidak dapat dibaca"
          description="Teks terlalu kecil atau buram. Unggah ulang dengan resolusi minimal 1080 px."
          actions={<Button size="sm">Unggah ulang</Button>}
        />
      );
      expect(screen.getByText('Gambar tidak dapat dibaca')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Unggah ulang' })).toBeInTheDocument();
      expect(container.firstChild).toHaveClass('bg-rose-50', 'border-rose-200');

      rerender(
        <Banner
          variant="warning"
          title="Kuota habis"
          description="Kuota pencarian bulan ini sudah habis."
        />
      );
      expect(container.firstChild).toHaveClass('bg-amber-50', 'border-amber-200');

      rerender(
        <Banner
          variant="info"
          title="Informasi"
          description="Data diperbarui secara otomatis."
        />
      );
      expect(container.firstChild).toHaveClass('bg-slate-50', 'border-slate-200');
    });
  });

  describe('EmptyState', () => {
    it('merender ikon, judul, deskripsi, dan tombol aksi', () => {
      render(
        <EmptyState
          iconClass="fa-solid fa-briefcase"
          title="Belum ada lowongan"
          description="Mulai cari lowongan atau unggah screenshot poster loker."
          actions={<Button variant="primary">Cari Lowongan</Button>}
        />
      );
      expect(screen.getByText('Belum ada lowongan')).toBeInTheDocument();
      expect(
        screen.getByText('Mulai cari lowongan atau unggah screenshot poster loker.')
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cari Lowongan' })).toBeInTheDocument();
    });
  });

  describe('SlideOverPanel', () => {
    it('terbuka saat open=true dan menutup lewat tombol tutup, backdrop, serta tombol Escape', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      const { rerender } = render(
        <SlideOverPanel
          open={false}
          title="Detail Lowongan"
          onClose={onClose}
          footer={<Button>Tinjau Saran</Button>}
        >
          <p>Isi panel</p>
        </SlideOverPanel>
      );
      expect(screen.queryByText('Detail Lowongan')).not.toBeInTheDocument();

      rerender(
        <SlideOverPanel
          open={true}
          title="Detail Lowongan"
          subtitle="PT Mitra Data Nusantara"
          onClose={onClose}
          footer={<Button>Tinjau Saran</Button>}
        >
          <p>Isi panel</p>
        </SlideOverPanel>
      );

      expect(screen.getByRole('dialog', { name: 'Detail Lowongan' })).toBeInTheDocument();
      expect(screen.getByText('PT Mitra Data Nusantara')).toBeInTheDocument();
      expect(screen.getByText('Isi panel')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Tinjau Saran' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Tutup panel' }));
      expect(onClose).toHaveBeenCalledTimes(1);

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(2);

      await user.click(screen.getByTestId('slideover-backdrop'));
      expect(onClose).toHaveBeenCalledTimes(3);
    });

    it('memindahkan fokus ke dalam panel, mengunci scroll body, dan mengembalikannya saat ditutup', async () => {
      const user = userEvent.setup();

      function PanelHarness() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Buka Detail
            </button>
            <SlideOverPanel open={open} title="Detail Lowongan" onClose={() => setOpen(false)}>
              <p>Konten</p>
            </SlideOverPanel>
          </>
        );
      }

      render(<PanelHarness />);
      const trigger = screen.getByRole('button', { name: 'Buka Detail' });
      await user.click(trigger);

      expect(document.body.style.overflow).toBe('hidden');
      expect(screen.getByRole('button', { name: 'Tutup panel' })).toHaveFocus();

      await user.click(screen.getByRole('button', { name: 'Tutup panel' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(document.body.style.overflow).toBe('');
      expect(trigger).toHaveFocus();
    });
  });

  describe('Stepper', () => {
    it('menampilkan langkah 4 "Draft Gmail" pada jalur email dan "Lamar di Portal" pada jalur portal', () => {
      const { rerender, container } = render(<Stepper currentStep={2} channel="email" />);
      expect(screen.getByText('Lowongan masuk')).toBeInTheDocument();
      expect(screen.getByText('Tinjau Saran')).toBeInTheDocument();
      expect(screen.getByText('Dokumen')).toBeInTheDocument();
      expect(screen.getByText('Draft Gmail')).toBeInTheDocument();
      expect(screen.getByText('Tracker')).toBeInTheDocument();

      // Langkah 1 selesai (centang), langkah 2 aktif (bg-brand)
      expect(container.querySelector('.fa-check')).toBeInTheDocument();
      expect(screen.getByText('2')).toHaveClass('bg-brand', 'text-white');

      rerender(<Stepper currentStep={3} channel="portal" />);
      expect(screen.getByText('Lamar di Portal')).toBeInTheDocument();
      expect(screen.queryByText('Draft Gmail')).not.toBeInTheDocument();
      expect(screen.getByText('3')).toHaveClass('bg-brand', 'text-white');
    });
  });
});
