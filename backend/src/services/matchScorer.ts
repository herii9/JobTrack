// Penilai skor kecocokan awal (0–100) berdasarkan skill profil dan preferensi pencarian pengguna (100% lokal tanpa AI).

import type { SkillLevel, WorkType } from '@prisma/client';

export interface ScoreJobInput {
  title: string;
  location: string;
  workType: WorkType;
  description: string;
  requirements: string[];
}

export interface ScoreProfileInput {
  skills: Array<{ name: string; level: SkillLevel }>;
}

export interface ScoreSettingsInput {
  targetRoles: string[];
  preferredLocations: string[];
  workTypes: WorkType[];
}

const LEVEL_WEIGHT: Record<SkillLevel, number> = {
  MAHIR: 3,
  MENENGAH: 2,
  DASAR: 1,
};

/** Menghitung skor kecocokan 0–100, skill cocok/kurang, dan 1 kalimat alasan singkat Bahasa Indonesia. */
export function scoreJobAgainstProfile(
  job: ScoreJobInput,
  profile: ScoreProfileInput,
  settings: ScoreSettingsInput
): {
  matchScore: number;
  matchReason: string;
  matchedSkills: string[];
  missingSkills: string[];
} {
  const haystack = `${job.title} ${job.description} ${job.requirements.join(' ')}`.toLowerCase();

  let skillScore = 0;
  let maxSkillScore = 0;
  const matchedSkills: string[] = [];

  for (const skill of profile.skills) {
    const clean = skill.name.trim();
    if (!clean) continue;
    const weight = LEVEL_WEIGHT[skill.level] ?? 1;
    maxSkillScore += weight;
    if (haystack.includes(clean.toLowerCase())) {
      skillScore += weight;
      matchedSkills.push(clean);
    }
  }

  const ownedLower = new Set(profile.skills.map((s) => s.name.trim().toLowerCase()));
  const missingSkills = job.requirements
    .map((req) => req.trim())
    .filter((req) => req.length > 0 && req.length <= 32 && !ownedLower.has(req.toLowerCase()));

  // Porsi skor: 60% skill, 20% kesesuaian target posisi, 10% lokasi, 10% tipe kerja.
  const skillPoints = maxSkillScore > 0 ? Math.round((skillScore / maxSkillScore) * 60) : 20;

  const titleLower = job.title.toLowerCase();
  const roleMatched =
    settings.targetRoles.length === 0 ||
    settings.targetRoles.some((role) => titleLower.includes(role.trim().toLowerCase()));
  const rolePoints = roleMatched ? 20 : 5;

  const locLower = job.location.toLowerCase();
  const locMatched =
    settings.preferredLocations.length === 0 ||
    job.workType === 'REMOTE' ||
    settings.preferredLocations.some((loc) => locLower.includes(loc.trim().toLowerCase()));
  const locPoints = locMatched ? 10 : 0;

  const workTypeMatched =
    settings.workTypes.length === 0 || settings.workTypes.includes(job.workType);
  const workTypePoints = workTypeMatched ? 10 : 0;

  const matchScore = Math.max(0, Math.min(100, skillPoints + rolePoints + locPoints + workTypePoints));

  const reasons: string[] = [];
  if (matchedSkills.length > 0) {
    reasons.push(`Cocok dengan keahlian ${matchedSkills.slice(0, 3).join(', ')}.`);
  }
  if (roleMatched && settings.targetRoles.length > 0) {
    reasons.push('Sesuai target posisi Anda.');
  }
  if (locMatched && job.workType === 'REMOTE') {
    reasons.push('Mendukung kerja remote.');
  }
  const matchReason =
    reasons.length > 0
      ? reasons.join(' ')
      : 'Kecocokan awal dihitung berdasarkan preferensi pencarian Anda.';

  return {
    matchScore,
    matchReason,
    matchedSkills,
    missingSkills: [...new Set(missingSkills)].slice(0, 8),
  };
}
