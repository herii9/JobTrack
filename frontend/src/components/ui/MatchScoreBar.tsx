import { getMatchScoreStyle } from '../../constants/status';

export interface MatchScoreBarProps {
  score: number;
  showLabel?: boolean;
  barWidthClass?: string;
}

export function MatchScoreBar({
  score,
  showLabel = true,
  barWidthClass = 'w-28',
}: MatchScoreBarProps) {
  const { clamped, textClass, barClass } = getMatchScoreStyle(score);

  return (
    <div className="inline-flex flex-col gap-1">
      {showLabel ? (
        <span className={`text-sm font-semibold ${textClass}`}>{clamped}%</span>
      ) : null}
      <div
        role="progressbar"
        aria-label="Skor kecocokan"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className={`h-1.5 rounded-full bg-slate-100 overflow-hidden ${barWidthClass}`}
      >
        <div
          className={`h-full rounded-full transition-all ${barClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
