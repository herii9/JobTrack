import type { ReactNode } from 'react';

export interface EmptyStateProps {
  iconClass: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function EmptyState({ iconClass, title, description, actions }: EmptyStateProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 text-center">
      <div className="w-12 h-12 rounded-full bg-brand-soft text-brand mx-auto flex items-center justify-center">
        <i className={`${iconClass} text-xl`} aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">{description}</p>
      {actions ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{actions}</div>
      ) : null}
    </div>
  );
}
