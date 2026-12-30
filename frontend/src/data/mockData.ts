import type { ApplicationStatus } from '../constants/status';
import type {
  AiSuggestionItem,
  ApplicationItem,
  JobDetail,
  JobDocumentData,
  ProfileData,
  SettingsData,
} from '../types/jobtrack';

export interface MockStoreState {
  todayDate: string;
  emptyMode: boolean;
  profile: ProfileData;
  settings: SettingsData;
  jobs: JobDetail[];
  applications: ApplicationItem[];
  suggestionsByJobId: Record<number, AiSuggestionItem[]>;
  documentsByJobId: Record<number, JobDocumentData>;
  nextId: number;
}

const PRIMARY_JOBS: JobDetail[] = [
  {
    id: 1,
    title: 'Frontend Developer (React)',
    company: 'PT Mitra Data Nusantara',
    location: 'Jakarta Selatan',
    workType: 'HYBRID',
    description:
      'Membangun antarmuka aplikasi web modern menggunakan React, TypeScript, dan Tailwind CSS bersama tim produk dan backend.',
    requirements: ['React', 'Tailwind CSS', 'TypeScript', 'REST API', 'Git'],
    salaryRange: 'Rp 8.000.000 – Rp 12.000.000 / bulan',
    applyMethod: 'EMAIL',
    applyTarget: 'rekrutmen@mitradata.co.id',
    subjectFormat: 'Lamaran_Frontend_NamaLengkap',
    deadline: '2025-07-14',
    postedAt: '2025-07-08',
    source: 'SEARCH',
    matchScore: 92,
    matchReason: 'Cocok kuat dengan pengalaman magang React dan proyek Tailwind CSS kamu.',
    matchedSkills: ['React', 'Tailwind CSS', 'TypeScript', 'Git'],
    missingSkills: ['Next.js'],
    cardState: 'SAVED',
  },
  {
    id: 2,
    title: 'Junior Software Engineer',
    company: 'Halohealth Indonesia',
    location: 'Bandung',
    workType: 'HYBRID',
    description:
      'Mengembangkan fitur layanan kesehatan digital lintas frontend dan API Node.js dengan standar pengujian otomatis.',
    requirements: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Git'],
    salaryRange: 'Rp 7.500.000 – Rp 10.500.000 / bulan',
    applyMethod: 'PORTAL',
    applyTarget: 'https://karir.halohealth.id/jobs/jse-2025',
    subjectFormat: null,
    deadline: '2025-07-21',
    postedAt: '2025-07-09',
    source: 'SEARCH',
    matchScore: 86,
    matchReason: 'Lokasi Bandung sesuai domisili dan stack React + Node.js cocok dengan proyek SiPantau.',
    matchedSkills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Git'],
    missingSkills: ['Docker'],
    cardState: 'SAVED',
  },
  {
    id: 3,
    title: 'Junior Data Analyst (SQL, Python)',
    company: 'Rumah Kreasi Digital',
    location: 'Surabaya',
    workType: 'ONSITE',
    description:
      'Mengolah data kampanye dan perilaku pengguna menggunakan SQL dan Python untuk mendukung keputusan tim bisnis.',
    requirements: ['Python', 'PostgreSQL', 'Visualisasi Data', 'Statistik Dasar'],
    salaryRange: 'Rp 6.500.000 – Rp 9.000.000 / bulan',
    applyMethod: 'EMAIL',
    applyTarget: 'hr@rumahkreasi.id',
    subjectFormat: '[Data Analyst] Nama Lengkap',
    deadline: '2025-07-15',
    postedAt: '2025-07-06',
    source: 'SEARCH',
    matchScore: 81,
    matchReason: 'Didukung tugas akhir Python dan dasar PostgreSQL yang sudah kamu kuasai.',
    matchedSkills: ['Python', 'PostgreSQL'],
    missingSkills: ['Tableau'],
    cardState: 'SAVED',
  },
  {
    id: 4,
    title: 'Frontend Engineer Trainee',
    company: 'Kedai Digital Teknologi',
    location: 'Yogyakarta',
    workType: 'ONSITE',
    description:
      'Program pelatihan intensif 3 bulan lalu penempatan penuh waktu pada tim frontend aplikasi kasir dan inventori.',
    requirements: ['React', 'Tailwind CSS', 'HTML/CSS', 'Git'],
    salaryRange: 'Rp 5.500.000 – Rp 7.500.000 / bulan',
    applyMethod: 'PORTAL',
    applyTarget: 'https://kedaidigital.id/karir/frontend-trainee',
    subjectFormat: null,
    deadline: '2025-07-25',
    postedAt: '2025-07-07',
    source: 'SEARCH',
    matchScore: 78,
    matchReason: 'Sangat ramah fresh graduate dengan fokus React dan Tailwind CSS.',
    matchedSkills: ['React', 'Tailwind CSS', 'Git'],
    missingSkills: ['Redux'],
    cardState: 'ACTIVE',
  },
  {
    id: 5,
    title: 'Junior Full Stack Developer (Laravel + React)',
    company: 'Sinergi Cloud Indonesia',
    location: 'Remote Indonesia',
    workType: 'REMOTE',
    description:
      'Membangun modul SaaS menggunakan frontend React dan backend Laravel secara kolaboratif dalam tim remote.',
    requirements: ['React', 'TypeScript', 'Laravel', 'SQL', 'Git'],
    salaryRange: 'Rp 7.000.000 – Rp 11.000.000 / bulan',
    applyMethod: 'EMAIL',
    applyTarget: 'talent@sinergicloud.id',
    subjectFormat: 'Full Stack Remote - Nama Lengkap',
    deadline: '2025-07-28',
    postedAt: '2025-07-04',
    source: 'SEARCH',
    matchScore: 74,
    matchReason: 'Skor frontend kuat dan format kerja remote, namun perlu penyesuaian di Laravel.',
    matchedSkills: ['React', 'TypeScript', 'Git'],
    missingSkills: ['Laravel', 'PHP'],
    cardState: 'SAVED',
  },
  {
    id: 6,
    title: 'Software QA Engineer Junior',
    company: 'Lumen Fintech',
    location: 'Jakarta Pusat',
    workType: 'ONSITE',
    description:
      'Menyusun skenario pengujian manual dan otomasi aplikasi pembayaran serta melaporkan bug kepada tim developer.',
    requirements: ['Manual Testing', 'Postman', 'Git', 'SQL Dasar'],
    salaryRange: 'Rp 6.000.000 – Rp 8.500.000 / bulan',
    applyMethod: 'PORTAL',
    applyTarget: 'https://careers.lumenfintech.id/qa-junior',
    subjectFormat: null,
    deadline: '2025-07-18',
    postedAt: '2025-07-02',
    source: 'SEARCH',
    matchScore: 58,
    matchReason: 'Sesuai untuk entry-level teknologi, tetapi fokus utamanya QA bukan pengembangan frontend.',
    matchedSkills: ['Git', 'PostgreSQL'],
    missingSkills: ['Cypress', 'Test Plan'],
    cardState: 'ACTIVE',
  },
];

const HISTORY_SPECS: Array<{
  status: ApplicationStatus;
  title: string;
  company: string;
  location: string;
  score: number;
  date: string;
  notes: string;
}> = [
  // 10 tambahan DISIMPAN (total 12 bersama jobId 3 & 5)
  { status: 'DISIMPAN', title: 'Junior Web Developer', company: 'PT Karya Digital Mandiri', location: 'Jakarta Selatan', score: 82, date: '2025-07-09', notes: 'Perlu sesuaikan ringkasan CV.' },
  { status: 'DISIMPAN', title: 'Frontend Developer Junior', company: 'Nusantara Pay', location: 'Jakarta Pusat', score: 85, date: '2025-07-08', notes: '' },
  { status: 'DISIMPAN', title: 'React Developer Entry Level', company: 'Aksara Edukasi', location: 'Bandung', score: 88, date: '2025-07-08', notes: 'Lokasi dekat kampus.' },
  { status: 'DISIMPAN', title: 'Associate Software Engineer', company: 'Bintang Logistik Tech', location: 'Tangerang', score: 76, date: '2025-07-07', notes: '' },
  { status: 'DISIMPAN', title: 'UI Engineer Junior', company: 'Ruang Karya Studio', location: 'Yogyakarta', score: 84, date: '2025-07-06', notes: 'Portofolio SiPantau cocok.' },
  { status: 'DISIMPAN', title: 'Junior JavaScript Developer', company: 'Cipta Solusi Web', location: 'Remote Indonesia', score: 80, date: '2025-07-05', notes: '' },
  { status: 'DISIMPAN', title: 'Web Frontend Intern', company: 'Sentosa Commerce', location: 'Jakarta Barat', score: 79, date: '2025-07-05', notes: '' },
  { status: 'DISIMPAN', title: 'Product Engineer Trainee', company: 'Tumbuh Bersama App', location: 'Bandung', score: 77, date: '2025-07-04', notes: '' },
  { status: 'DISIMPAN', title: 'Junior Backend Node.js', company: 'Awan Data Teknologi', location: 'Jakarta Selatan', score: 72, date: '2025-07-03', notes: '' },
  { status: 'DISIMPAN', title: 'Frontend React Intern', company: 'Loka Media Digital', location: 'Surabaya', score: 75, date: '2025-07-02', notes: '' },
  // 3 tambahan DISIAPKAN (total 5 bersama jobId 1 & 2)
  { status: 'DISIAPKAN', title: 'Frontend Developer (TypeScript)', company: 'PT Sinar Teknologi', location: 'Jakarta Selatan', score: 87, date: '2025-07-09', notes: 'CV sudah diedit, tinggal cek cover letter.' },
  { status: 'DISIAPKAN', title: 'Junior Fullstack JS', company: 'Koneksi Pintar', location: 'Bandung', score: 83, date: '2025-07-07', notes: 'Draft Gmail siap ditinjau.' },
  { status: 'DISIAPKAN', title: 'React Web Developer', company: 'Vektor Sistem', location: 'Remote Indonesia', score: 81, date: '2025-07-06', notes: 'Unduh PDF selesai.' },
  // 9 TERKIRIM
  { status: 'TERKIRIM', title: 'Junior Frontend Engineer', company: 'PT Global Karsa', location: 'Jakarta Selatan', score: 89, date: '2025-07-08', notes: 'Lamaran dikirim lewat Gmail.' },
  { status: 'TERKIRIM', title: 'Software Engineer Fresh Graduate', company: 'Bank Digital Nusantara', location: 'Jakarta Pusat', score: 84, date: '2025-07-07', notes: 'Submit via portal karir.' },
  { status: 'TERKIRIM', title: 'Frontend React Developer', company: 'Klinik Cepat ID', location: 'Bandung', score: 86, date: '2025-07-06', notes: 'Follow up rencananya Senin.' },
  { status: 'TERKIRIM', title: 'Web Developer Junior', company: 'PT Prima Infotech', location: 'Jakarta Barat', score: 78, date: '2025-07-05', notes: '' },
  { status: 'TERKIRIM', title: 'Junior Software Developer', company: 'Sagara Apps', location: 'Yogyakarta', score: 80, date: '2025-07-04', notes: '' },
  { status: 'TERKIRIM', title: 'Associate Frontend Developer', company: 'Teras Properti Tech', location: 'Tangerang', score: 82, date: '2025-07-03', notes: 'Sudah terima email konfirmasi.' },
  { status: 'TERKIRIM', title: 'Junior Full Stack Engineer', company: 'Pilar Cloud', location: 'Remote Indonesia', score: 75, date: '2025-07-02', notes: '' },
  { status: 'TERKIRIM', title: 'Graduate Software Engineer', company: 'Mandiri Inovasi Digital', location: 'Jakarta Selatan', score: 83, date: '2025-07-01', notes: '' },
  { status: 'TERKIRIM', title: 'Frontend Developer Junior', company: 'Karya Kreasi Tech', location: 'Bandung', score: 79, date: '2025-06-30', notes: '' },
  // 3 INTERVIEW
  { status: 'INTERVIEW', title: 'Junior React Developer', company: 'PT Langit Biru Digital', location: 'Bandung', score: 91, date: '2025-07-04', notes: 'Interview user jadwal 12 Juli 2025 pukul 10.00 WIB.' },
  { status: 'INTERVIEW', title: 'Frontend Engineer Entry Level', company: 'Medika Solusi Tech', location: 'Jakarta Selatan', score: 88, date: '2025-07-02', notes: 'Lolos tes teknis React, lanjut interview HR.' },
  { status: 'INTERVIEW', title: 'Junior Software Engineer', company: 'Peta Logistik Indonesia', location: 'Remote Indonesia', score: 85, date: '2025-06-29', notes: 'Live coding dijadwalkan pekan depan.' },
  // 1 DITERIMA
  { status: 'DITERIMA', title: 'Frontend Developer Intern (Batch 2)', company: 'Studio Karsa Digital', location: 'Bandung', score: 90, date: '2025-06-25', notes: 'Offering diterima, masih mempertimbangkan posisi full-time.' },
  // 4 DITOLAK
  { status: 'DITOLAK', title: 'Software Engineer Backend', company: 'FinPay Indonesia', location: 'Jakarta Pusat', score: 64, date: '2025-06-24', notes: 'Kandidat lain lebih berpengalaman di Go.' },
  { status: 'DITOLAK', title: 'Mobile Developer (Flutter)', company: 'Gerak Cepat App', location: 'Jakarta Selatan', score: 55, date: '2025-06-22', notes: 'Belum punya proyek Flutter.' },
  { status: 'DITOLAK', title: 'Data Engineer Junior', company: 'Analitika Nusantara', location: 'Surabaya', score: 61, date: '2025-06-20', notes: '' },
  { status: 'DITOLAK', title: 'DevOps Engineer Trainee', company: 'Infra Cloud ID', location: 'Jakarta Barat', score: 59, date: '2025-06-18', notes: '' },
];

export function createInitialMockState(): MockStoreState {
  const jobs: JobDetail[] = PRIMARY_JOBS.map((job) => ({
    ...job,
    requirements: [...job.requirements],
    matchedSkills: [...job.matchedSkills],
    missingSkills: [...job.missingSkills],
  }));

  const applications: ApplicationItem[] = [
    {
      id: 1,
      jobId: 1,
      status: 'DISIAPKAN',
      appliedAt: null,
      notes: 'Menunggu review akhir saran CV dan draft Gmail.',
      statusUpdatedAt: '2025-07-10T08:30:00.000Z',
      hasDocument: true,
      job: jobs[0],
    },
    {
      id: 2,
      jobId: 2,
      status: 'DISIAPKAN',
      appliedAt: null,
      notes: 'CV dan Cover Letter siap diunduh untuk portal Halohealth.',
      statusUpdatedAt: '2025-07-10T08:45:00.000Z',
      hasDocument: true,
      job: jobs[1],
    },
    {
      id: 3,
      jobId: 3,
      status: 'DISIMPAN',
      appliedAt: null,
      notes: 'Deadline dekat, prioritaskan minggu ini.',
      statusUpdatedAt: '2025-07-09T14:00:00.000Z',
      hasDocument: false,
      job: jobs[2],
    },
    {
      id: 4,
      jobId: 5,
      status: 'DISIMPAN',
      appliedAt: null,
      notes: 'Posisi remote, cek kecocokan bagian Laravel.',
      statusUpdatedAt: '2025-07-09T16:15:00.000Z',
      hasDocument: false,
      job: jobs[4],
    },
  ];

  let nextJobId = 101;
  let nextAppId = 5;
  for (const item of HISTORY_SPECS) {
    const job: JobDetail = {
      id: nextJobId++,
      title: item.title,
      company: item.company,
      location: item.location,
      workType: item.location.includes('Remote') ? 'REMOTE' : 'HYBRID',
      description: `Posisi ${item.title} di ${item.company} (${item.location}).`,
      requirements: ['React', 'TypeScript', 'Git'],
      salaryRange: 'Rp 7.000.000 – Rp 10.000.000 / bulan',
      applyMethod: 'EMAIL',
      applyTarget: `karir@${item.company.toLowerCase().replace(/[^a-z0-9]/g, '')}.co.id`,
      subjectFormat: null,
      deadline: null,
      postedAt: item.date,
      source: 'MANUAL',
      matchScore: item.score,
      matchReason: 'Sesuai dengan latar belakang Informatika dan proyek web.',
      matchedSkills: ['React', 'Git'],
      missingSkills: [],
      cardState: 'SAVED',
    };
    jobs.push(job);
    applications.push({
      id: nextAppId++,
      jobId: job.id,
      status: item.status,
      appliedAt: item.status === 'DISIMPAN' || item.status === 'DISIAPKAN' ? null : item.date,
      notes: item.notes,
      statusUpdatedAt: `${item.date}T09:00:00.000Z`,
      hasDocument: item.status !== 'DISIMPAN',
      job,
    });
  }

  const profile: ProfileData = {
    identity: {
      fullName: 'Dimas Pratama',
      headline: 'Fresh graduate Informatika',
      email: 'dimas.pratama@email.com',
      phone: '0812-3456-7890',
      location: 'Bandung, Jawa Barat',
      linkedinUrl: 'https://linkedin.com/in/dimaspratama',
      githubUrl: 'https://github.com/dimaspratama',
      portfolioUrl: 'https://dimaspratama.dev',
      summary:
        'Fresh graduate S1 Informatika dengan fokus pengembangan antarmuka web menggunakan React, Tailwind CSS, dan TypeScript.',
    },
    educations: [
      {
        id: 1,
        institution: 'Universitas Teknologi Nusantara',
        degree: 'S1',
        major: 'Informatika',
        startYear: 2021,
        graduationYear: 2025,
        gpa: '3.68',
      },
    ],
    skills: [
      { id: 1, name: 'React', level: 'MAHIR' },
      { id: 2, name: 'Tailwind CSS', level: 'MAHIR' },
      { id: 3, name: 'TypeScript', level: 'MENENGAH' },
      { id: 4, name: 'Node.js', level: 'MENENGAH' },
      { id: 5, name: 'Git', level: 'MENENGAH' },
      { id: 6, name: 'PostgreSQL', level: 'DASAR' },
      { id: 7, name: 'Python', level: 'DASAR' },
    ],
    experiences: [
      {
        id: 1,
        role: 'Frontend Developer Intern',
        company: 'PT Arkadia Software',
        period: 'Jun–Des 2024',
        description:
          'Membangun komponen antarmuka dashboard internal menggunakan React dan Tailwind CSS serta mengintegrasikan REST API.',
        category: 'KERJA',
      },
    ],
    projects: [
      {
        id: 1,
        name: 'SiPantau',
        techStack: 'React, Node.js, JWT',
        description:
          'Aplikasi pencatatan kas RT dengan rekap transaksi bulanan dan autentikasi pengurus.',
        url: 'https://github.com/dimaspratama/sipantau',
        period: '2024',
      },
      {
        id: 2,
        name: 'Sistem Rekomendasi Katalog Buku',
        techStack: 'Python, Flask, scikit-learn',
        description:
          'Proyek tugas akhir rekomendasi katalog buku perpustakaan berbasis kemiripan konten.',
        url: 'https://github.com/dimaspratama/rekomendasi-buku',
        period: '2025',
      },
    ],
    certifications: [],
  };

  const settings: SettingsData = {
    preferences: {
      targetRoles: ['Frontend Developer', 'Junior Software Engineer'],
      preferredLocations: ['Bandung', 'Jakarta Selatan', 'Remote'],
      workTypes: ['HYBRID', 'REMOTE', 'ONSITE'],
      minMatchScore: 65,
    },
    documentLanguage: 'ID',
    gmail: {
      configured: true,
      connected: true,
      email: 'dimas.pratama@email.com',
      connectedAt: '2025-07-01T08:00:00.000Z',
    },
    integrations: {
      jobSearchConfigured: true,
      jobSearchProviderName: 'JSearch (RapidAPI)',
      aiConfigured: true,
      aiModelName: 'model-terkonfigurasi',
    },
    quota: {
      limit: 200,
      used: 57,
      remaining: 143,
      resetDate: '2025-08-01',
      exhausted: false,
      configured: true,
    },
  };

  const suggestionsByJobId: Record<number, AiSuggestionItem[]> = {
    1: [
      {
        id: 1,
        jobId: 1,
        targetDoc: 'CV',
        section: 'Ringkasan Profil',
        beforeText:
          'Fresh graduate S1 Informatika dengan fokus pengembangan antarmuka web menggunakan React, Tailwind CSS, dan TypeScript.',
        afterText:
          'Fresh graduate S1 Informatika (IPK 3.68) berpengalaman magang 6 bulan membangun antarmuka React, TypeScript, dan Tailwind CSS terintegrasi REST API.',
        reason: 'Menonjolkan durasi magang dan kesesuaian langsung dengan kebutuhan React + TypeScript.',
        decision: 'PENDING',
        editedText: null,
      },
      {
        id: 2,
        jobId: 1,
        targetDoc: 'CV',
        section: 'Pengalaman — PT Arkadia Software',
        beforeText:
          'Membangun komponen antarmuka dashboard internal menggunakan React dan Tailwind CSS serta mengintegrasikan REST API.',
        afterText:
          'Mengembangkan komponen antarmuka responsif berbasis React dan Tailwind CSS, mengintegrasikan endpoint REST API, dan menjaga kerapian kode lewat Git.',
        reason: 'Menyebutkan kolaborasi Git dan integrasi REST API yang diminta di syarat lowongan.',
        decision: 'PENDING',
        editedText: null,
      },
      {
        id: 3,
        jobId: 1,
        targetDoc: 'COVER_LETTER',
        section: 'Paragraf Pembuka',
        beforeText: 'Saya melamar posisi Frontend Developer di perusahaan Bapak/Ibu.',
        afterText:
          'Saya Dimas Pratama, lulusan S1 Informatika Universitas Teknologi Nusantara, mengajukan lamaran untuk posisi Frontend Developer (React) di PT Mitra Data Nusantara.',
        reason: 'Menyebutkan nama posisi dan perusahaan secara spesifik sejak kalimat pertama.',
        decision: 'PENDING',
        editedText: null,
      },
      {
        id: 4,
        jobId: 1,
        targetDoc: 'COVER_LETTER',
        section: 'Relevansi Proyek',
        beforeText: 'Saya memiliki beberapa proyek web selama kuliah.',
        afterText:
          'Melalui magang di PT Arkadia Software dan proyek aplikasi kas RT SiPantau (React, Node.js), saya terbiasa membangun UI bersih dan terstruktur.',
        reason: 'Menghubungkan proyek nyata dari profil master ke kebutuhan peran.',
        decision: 'PENDING',
        editedText: null,
      },
    ],
    2: [
      {
        id: 5,
        jobId: 2,
        targetDoc: 'CV',
        section: 'Ringkasan Profil',
        beforeText:
          'Fresh graduate S1 Informatika dengan fokus pengembangan antarmuka web menggunakan React, Tailwind CSS, dan TypeScript.',
        afterText:
          'Fresh graduate S1 Informatika berdomisili di Bandung dengan pengalaman membangun aplikasi React, Node.js, dan PostgreSQL.',
        reason: 'Menekankan kecocokan lokasi Bandung dan stack fullstack ringan.',
        decision: 'PENDING',
        editedText: null,
      },
      {
        id: 6,
        jobId: 2,
        targetDoc: 'CV',
        section: 'Proyek — SiPantau',
        beforeText:
          'Aplikasi pencatatan kas RT dengan rekap transaksi bulanan dan autentikasi pengurus.',
        afterText:
          'Merancang aplikasi kas RT SiPantau menggunakan React dan Node.js lengkap dengan autentikasi JWT serta rekap transaksi bulanan.',
        reason: 'Memperjelas kontribusi sisi frontend dan backend Node.js.',
        decision: 'PENDING',
        editedText: null,
      },
      {
        id: 7,
        jobId: 2,
        targetDoc: 'COVER_LETTER',
        section: 'Paragraf Pembuka',
        beforeText: 'Saya tertarik bergabung sebagai Junior Software Engineer.',
        afterText:
          'Saya mengajukan lamaran untuk posisi Junior Software Engineer di Halohealth Indonesia karena selaras dengan minat saya di pengembangan web React dan Node.js.',
        reason: 'Membuka surat lamaran secara personal dan langsung ke inti.',
        decision: 'PENDING',
        editedText: null,
      },
      {
        id: 8,
        jobId: 2,
        targetDoc: 'COVER_LETTER',
        section: 'Penutup',
        beforeText: 'Terima kasih atas perhatiannya.',
        afterText:
          'Saya siap mengikuti tahapan seleksi maupun diskusi teknis di Bandung. Terima kasih atas waktu dan pertimbangan Bapak/Ibu.',
        reason: 'Menegaskan kesiapan seleksi untuk skema hybrid Bandung.',
        decision: 'PENDING',
        editedText: null,
      },
    ],
  };

  const documentsByJobId: Record<number, JobDocumentData> = {
    1: {
      jobId: 1,
      applyMethod: 'EMAIL',
      applyTarget: 'rekrutmen@mitradata.co.id',
      cvMarkdown: [
        '# DIMAS PRATAMA',
        '0812-3456-7890 | dimas.pratama@email.com | Bandung, Jawa Barat | github.com/dimaspratama',
        '',
        '## RINGKASAN PROFIL',
        'Fresh graduate S1 Informatika (IPK 3.68) dengan pengalaman magang Frontend Developer menggunakan React, Tailwind CSS, dan TypeScript.',
        '',
        '## KEAHLIAN TEKNIS',
        '- **Web:** React, Tailwind CSS, TypeScript, Node.js, PostgreSQL',
        '- **Tools:** Git, Python',
        '',
        '## PENGALAMAN',
        '### Frontend Developer Intern || Jun – Des 2024',
        '*PT Arkadia Software*',
        '- Membangun komponen dashboard internal dengan React dan Tailwind CSS.',
        '- Mengintegrasikan endpoint REST API bersama tim backend menggunakan Git.',
        '',
        '## PROYEK',
        '### SiPantau',
        '*2024 | React, Node.js, JWT*',
        '- Aplikasi pencatatan kas RT dengan rekap transaksi bulanan.',
        '### Sistem Rekomendasi Katalog Buku',
        '*2025 | Python, Flask, scikit-learn*',
        '- Tugas akhir rekomendasi katalog buku berbasis konten.',
        '',
        '## PENDIDIKAN',
        '### Universitas Teknologi Nusantara | S1 Informatika',
        '*2021 – 2025 | IPK 3.68 dari 4.00*',
      ].join('\n'),
      coverLetterMarkdown: [
        'Bandung, 10 Juli 2025',
        '',
        'Yth. Tim Rekrutmen PT Mitra Data Nusantara,',
        '',
        'Saya Dimas Pratama, lulusan S1 Informatika Universitas Teknologi Nusantara (IPK 3.68), mengajukan lamaran untuk posisi **Frontend Developer (React)**.',
        '',
        'Selama magang di PT Arkadia Software dan pengerjaan proyek SiPantau, saya terbiasa membangun antarmuka React dan Tailwind CSS yang rapi serta terintegrasi dengan REST API.',
        '',
        'Besar harapan saya untuk dapat berdiskusi lebih lanjut pada tahap wawancara. Terima kasih atas waktu dan pertimbangan Bapak/Ibu.',
        '',
        'Hormat saya,',
        'Dimas Pratama',
      ].join('\n'),
      emailTo: 'rekrutmen@mitradata.co.id',
      emailSubject: 'Lamaran_Frontend_DimasPratama',
      emailBody: [
        'Yth. Tim Rekrutmen PT Mitra Data Nusantara,',
        '',
        'Perkenalkan, saya Dimas Pratama (fresh graduate S1 Informatika, Universitas Teknologi Nusantara). Bersama email ini saya melampirkan CV dan surat lamaran untuk posisi Frontend Developer (React).',
        '',
        'Terima kasih atas perhatian dan kesempatannya.',
        '',
        'Hormat saya,',
        'Dimas Pratama',
        '0812-3456-7890',
      ].join('\n'),
      updatedAt: '2025-07-10T09:12:00.000Z',
      gmailDraftId: null,
      gmailDraftCreatedAt: null,
      applicationStatus: 'DISIAPKAN',
    },
    2: {
      jobId: 2,
      applyMethod: 'PORTAL',
      applyTarget: 'https://karir.halohealth.id/jobs/jse-2025',
      cvMarkdown: [
        '# DIMAS PRATAMA',
        '0812-3456-7890 | dimas.pratama@email.com | Bandung, Jawa Barat',
        '',
        '## RINGKASAN PROFIL',
        'Fresh graduate S1 Informatika berdomisili di Bandung dengan pengalaman React, Node.js, TypeScript, dan PostgreSQL.',
        '',
        '## KEAHLIAN TEKNIS',
        '- **Web:** React, Tailwind CSS, TypeScript, Node.js, PostgreSQL',
        '- **Tools:** Git, Python',
        '',
        '## PENGALAMAN',
        '### Frontend Developer Intern || Jun – Des 2024',
        '*PT Arkadia Software*',
        '- Mengembangkan antarmuka web React dan integrasi REST API.',
        '',
        '## PROYEK',
        '### SiPantau',
        '*2024 | React, Node.js, JWT*',
        '- Aplikasi kas RT dengan rekap transaksi bulanan.',
        '### Sistem Rekomendasi Katalog Buku',
        '*2025 | Python, Flask, scikit-learn*',
        '- Tugas akhir rekomendasi katalog buku.',
        '',
        '## PENDIDIKAN',
        '### Universitas Teknologi Nusantara | S1 Informatika',
        '*2021 – 2025 | IPK 3.68 dari 4.00*',
      ].join('\n'),
      coverLetterMarkdown: [
        'Bandung, 10 Juli 2025',
        '',
        'Yth. Tim Rekrutmen Halohealth Indonesia,',
        '',
        'Saya Dimas Pratama mengajukan lamaran untuk posisi **Junior Software Engineer** di Bandung.',
        '',
        'Saya terbiasa menggunakan React, Node.js, dan PostgreSQL melalui magang di PT Arkadia Software serta proyek SiPantau.',
        '',
        'Hormat saya,',
        'Dimas Pratama',
      ].join('\n'),
      emailTo: '',
      emailSubject: '',
      emailBody: '',
      updatedAt: '2025-07-10T09:15:00.000Z',
      gmailDraftId: null,
      gmailDraftCreatedAt: null,
      applicationStatus: 'DISIAPKAN',
    },
  };

  return {
    todayDate: '2025-07-10',
    emptyMode: false,
    profile,
    settings,
    jobs,
    applications,
    suggestionsByJobId,
    documentsByJobId,
    nextId: 500,
  };
}
