import { STATUS_META, type ApplicationStatus } from '../../constants/status';

export interface StatusPillProps {
  status: ApplicationStatus;
}

export function StatusPill({ status }: StatusPillProps) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-md text-xs font-medium ${meta.pillBg} ${meta.pillText}`}
    >
      <span
        data-testid="status-dot"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}
