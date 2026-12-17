import type { ReactNode } from 'react';

export type BannerVariant = 'error' | 'warning' | 'info';

export interface BannerProps {
  variant: BannerVariant;
  title: string;
  description: string;
  actions?: ReactNode;
  iconClass?: string;
}

const BANNER_STYLES: Record<
  BannerVariant,
  {
    wrapper: string;
    title: string;
    description: string;
    defaultIcon: string;
  }
> = {
  error: {
    wrapper: 'bg-rose-50 border-rose-200',
    title: 'text-rose-800',
    description: 'text-rose-700',
    defaultIcon: 'fa-solid fa-circle-exclamation text-rose-600',
  },
  warning: {
    wrapper: 'bg-amber-50 border-amber-200',
    title: 'text-amber-900',
    description: 'text-amber-800',
    defaultIcon: 'fa-solid fa-triangle-exclamation text-amber-600',
  },
  info: {
    wrapper: 'bg-slate-50 border-slate-200',
    title: 'text-slate-900',
    description: 'text-slate-700',
    defaultIcon: 'fa-solid fa-circle-info text-brand',
  },
};

export function Banner({ variant, title, description, actions, iconClass }: BannerProps) {
  const style = BANNER_STYLES[variant];
  const resolvedIcon = iconClass ?? style.defaultIcon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${style.wrapper}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <i className={`${resolvedIcon} text-base mt-0.5 shrink-0`} aria-hidden="true" />
        <div className="min-w-0">
          <p className={`text-sm font-medium ${style.title}`}>{title}</p>
          <p className={`text-sm mt-0.5 ${style.description}`}>{description}</p>
        </div>
      </div>
      {actions ? <div className="flex items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  );
}
