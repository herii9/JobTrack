import { AppShell } from '../components/layout/AppShell';
import type { NavKey } from '../constants/status';

export interface PlaceholderPageProps {
  title: string;
  description: string;
  activeNavOverride?: NavKey;
}

export function PlaceholderPage({
  title,
  description,
  activeNavOverride,
}: PlaceholderPageProps) {
  return (
    <AppShell activeNavOverride={activeNavOverride}>
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500 max-w-prose">{description}</p>
      </div>
    </AppShell>
  );
}
