export interface StepperProps {
  currentStep: 1 | 2 | 3 | 4 | 5;
  channel: 'email' | 'portal';
}

export function Stepper({ currentStep, channel }: StepperProps) {
  const steps = [
    { number: 1, label: 'Lowongan masuk' },
    { number: 2, label: 'Tinjau Saran' },
    { number: 3, label: 'Dokumen' },
    { number: 4, label: channel === 'portal' ? 'Lamar di Portal' : 'Draft Gmail' },
    { number: 5, label: 'Tracker' },
  ];

  return (
    <nav
      aria-label="Tahapan lamaran"
      className="bg-white border border-slate-200 rounded-lg px-5 py-3 overflow-x-auto"
    >
      <ol className="flex items-center gap-3 min-w-max">
        {steps.map((step, index) => {
          const isDone = step.number < currentStep;
          const isActive = step.number === currentStep;

          return (
            <li key={step.number} className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                {isDone ? (
                  <span
                    className="w-6 h-6 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-xs shrink-0"
                    aria-hidden="true"
                  >
                    <i className="fa-solid fa-check text-[11px]" />
                  </span>
                ) : isActive ? (
                  <span
                    aria-current="step"
                    className="w-6 h-6 rounded-full bg-brand text-white inline-flex items-center justify-center text-xs font-semibold shrink-0"
                  >
                    {step.number}
                  </span>
                ) : (
                  <span className="w-6 h-6 rounded-full border border-slate-300 text-slate-500 inline-flex items-center justify-center text-xs font-medium shrink-0">
                    {step.number}
                  </span>
                )}
                <span
                  className={
                    isDone
                      ? 'text-xs font-medium text-emerald-700 whitespace-nowrap'
                      : isActive
                        ? 'text-xs font-semibold text-brand whitespace-nowrap'
                        : 'text-xs text-slate-500 whitespace-nowrap'
                  }
                >
                  {step.label}
                </span>
              </div>
              {index < steps.length - 1 ? (
                <span className="w-8 h-px bg-slate-300 shrink-0" aria-hidden="true" />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
