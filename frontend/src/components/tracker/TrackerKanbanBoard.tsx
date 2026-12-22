// Papan kanban 6 kolom status pipeline tetap dengan kartu ringkas dan scroll horizontal terkontrol di dalam pembungkus papan.

import {
  STATUS_META,
  STATUS_ORDER,
  getMatchScoreStyle,
} from '../../constants/status';
import type { ApplicationItem } from '../../types/jobtrack';
import { formatShortDate } from '../../utils/formatDate';

export interface TrackerKanbanBoardProps {
  items: ApplicationItem[];
  onSelect: (item: ApplicationItem) => void;
}

export function TrackerKanbanBoard({ items, onSelect }: TrackerKanbanBoardProps) {
  return (
    <div className="overflow-x-auto pb-2" data-testid="tracker-kanban-scroll">
      <div className="min-w-[1120px] grid grid-cols-6 gap-4 items-start">
        {STATUS_ORDER.map((status) => {
          const meta = STATUS_META[status];
          const columnItems = items.filter((item) => item.status === status);

          return (
            <section
              key={status}
              data-testid={`kanban-col-${status.toLowerCase()}`}
              aria-label={`Kolom ${meta.label}`}
              className="min-w-0"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`}
                    aria-hidden="true"
                  />
                  <h2 className="text-xs font-semibold text-slate-700 truncate">
                    {meta.label}
                  </h2>
                </div>
                <span
                  data-testid={`kanban-count-${status.toLowerCase()}`}
                  className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md shrink-0"
                >
                  {columnItems.length}
                </span>
              </div>

              <div className="space-y-2.5 mt-3">
                {columnItems.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6 border border-dashed border-slate-200 rounded-lg">
                    Belum ada
                  </p>
                ) : (
                  columnItems.map((item) => {
                    const scoreStyle = getMatchScoreStyle(item.job.matchScore);
                    const dateSource = item.appliedAt ?? item.statusUpdatedAt;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelect(item)}
                        className="w-full text-left bg-white border border-slate-200 rounded-lg p-3 hover:border-brand-line transition-colors focus:outline-none focus:ring-2 focus:ring-brand-line"
                      >
                        <p className="text-sm font-medium text-slate-900 line-clamp-2">
                          {item.job.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {item.job.company}
                        </p>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs">
                            {formatShortDate(dateSource)}
                          </span>
                          <span className={`text-xs font-semibold ${scoreStyle.textClass}`}>
                            {scoreStyle.clamped}%
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
