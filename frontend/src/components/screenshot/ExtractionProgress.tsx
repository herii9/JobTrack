// Komponen status loading saat AI membaca screenshot, menampilkan bar progres, 3 langkah proses, dan skeleton form.

export function ExtractionProgress() {
  const steps = [
    {
      label: 'Mengunggah gambar',
      status: 'done' as const,
      iconClass: 'fa-solid fa-circle-check text-emerald-600',
    },
    {
      label: 'Membaca teks dan detail lowongan',
      status: 'active' as const,
      iconClass: 'fa-solid fa-circle-notch fa-spin text-brand',
    },
    {
      label: 'Menilai kecocokan awal',
      status: 'pending' as const,
      iconClass: 'fa-regular fa-clock text-slate-400',
    },
  ];

  return (
    <div className="space-y-4" aria-label="AI sedang membaca screenshot">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            AI sedang membaca screenshot
          </h2>
          <span className="text-sm font-semibold text-brand">65%</span>
        </div>

        <div
          className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden"
          role="progressbar"
          aria-label="Progres ekstraksi AI"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={65}
        >
          <div className="h-full rounded-full bg-brand w-[65%]" />
        </div>

        <ul className="mt-4 space-y-2.5">
          {steps.map((step) => (
            <li key={step.label} className="flex items-center gap-2.5 text-sm">
              <i className={`${step.iconClass} w-4 text-center shrink-0`} aria-hidden="true" />
              <span
                className={
                  step.status === 'done'
                    ? 'text-slate-700'
                    : step.status === 'active'
                      ? 'text-slate-900 font-medium'
                      : 'text-slate-500'
                }
              >
                {step.label}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-xs text-slate-500">Estimasi 5–10 detik</p>
      </div>

      {/* Skeleton form agar tinggi panel stabil saat hasil ekstraksi selesai dimuat. */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-10 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-10 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-10 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-10 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-10 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-10 bg-slate-200 rounded-lg animate-pulse" />
        </div>
        <div className="h-24 bg-slate-200 rounded-lg animate-pulse" />
      </div>
    </div>
  );
}
