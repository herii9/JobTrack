// Tampilan tabel aplikasi Tracker responsif dengan StatusPill, kolom skor rata kanan tebal, dan scroll horizontal terkontrol.

import { getMatchScoreStyle } from '../../constants/status';
import type { ApplicationItem } from '../../types/jobtrack';
import { formatShortDate } from '../../utils/formatDate';
import { StatusPill } from '../ui/StatusPill';

export interface TrackerTableProps {
  items: ApplicationItem[];
  onSelect: (item: ApplicationItem) => void;
}

export function TrackerTable({ items, onSelect }: TrackerTableProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
      <table className="w-full min-w-[960px] text-left border-collapse">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
            <th className="px-5 py-3">Posisi</th>
            <th className="px-5 py-3">Perusahaan</th>
            <th className="px-5 py-3">Lokasi</th>
            <th className="px-5 py-3">Status</th>
            <th className="px-5 py-3">Tanggal</th>
            <th className="px-5 py-3">Catatan</th>
            <th className="px-5 py-3 text-right">Skor</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {items.map((item) => {
            const scoreStyle = getMatchScoreStyle(item.job.matchScore);
            const dateSource = item.appliedAt ?? item.statusUpdatedAt;
            return (
              <tr
                key={item.id}
                onClick={() => onSelect(item)}
                className="hover:bg-slate-50 cursor-pointer transition-colors"
              >
                <td className="px-5 py-3 font-medium text-slate-900">
                  <button
                    type="button"
                    onClick={(e) => {
                      // Hentikan propagasi agar klik tombol keyboard tidak memanggil onSelect dua kali.
                      e.stopPropagation();
                      onSelect(item);
                    }}
                    className="text-left hover:text-brand focus:outline-none focus:ring-2 focus:ring-brand-line rounded-sm"
                  >
                    {item.job.title}
                  </button>
                </td>
                <td className="px-5 py-3 text-slate-700">{item.job.company}</td>
                <td className="px-5 py-3 text-slate-600">{item.job.location}</td>
                <td className="px-5 py-3">
                  <StatusPill status={item.status} />
                </td>
                <td className="px-5 py-3 text-slate-600 whitespace-nowrap">
                  {formatShortDate(dateSource)}
                </td>
                <td className="px-5 py-3 text-slate-600 max-w-[260px] truncate">
                  {item.notes || '—'}
                </td>
                <td className={`px-5 py-3 text-right font-semibold ${scoreStyle.textClass}`}>
                  {scoreStyle.clamped}%
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
