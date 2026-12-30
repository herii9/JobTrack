// Layanan Prisma untuk profil master single-user (id=1) beserta CRUD pendidikan, skill, pengalaman, dan proyek.

import type { ExperienceCategory, SkillLevel } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export interface ProfileIdentityInput {
  fullName: string;
  headline?: string;
  email: string;
  phone?: string;
  location?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  summary?: string;
}

export interface EducationPayload {
  institution: string;
  degree: string;
  major: string;
  startYear: number;
  graduationYear: number;
  gpa?: string;
}

export interface SkillPayload {
  name: string;
  level: SkillLevel;
}

export interface ExperiencePayload {
  role: string;
  company: string;
  period: string;
  description: string;
  category?: ExperienceCategory;
}

export interface ProjectPayload {
  name: string;
  techStack: string;
  description: string;
  url?: string;
  period?: string;
}

export interface CertificationPayload {
  name: string;
  issuer?: string;
  issuedAt?: string;
  sortOrder?: number;
}

const PROFILE_SINGLETON_ID = 1;

/** Memastikan baris profil singleton (id=1) selalu ada pada database kosong agar GET /api/profile tidak pernah 404. */
export async function ensureProfile() {
  return prisma.profile.upsert({
    where: { id: PROFILE_SINGLETON_ID },
    update: {},
    create: {
      id: PROFILE_SINGLETON_ID,
      fullName: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      linkedinUrl: '',
      githubUrl: '',
      portfolioUrl: '',
      summary: '',
    },
  });
}

function mapIdentity(row: {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  summary: string;
}) {
  return {
    fullName: row.fullName,
    headline: row.headline,
    email: row.email,
    phone: row.phone,
    location: row.location,
    linkedinUrl: row.linkedinUrl,
    githubUrl: row.githubUrl,
    portfolioUrl: row.portfolioUrl,
    summary: row.summary,
  };
}

export async function getFullProfile() {
  await ensureProfile();
  const profile = await prisma.profile.findUniqueOrThrow({
    where: { id: PROFILE_SINGLETON_ID },
    include: {
      educations: { orderBy: { id: 'asc' } },
      skills: { orderBy: { id: 'asc' } },
      experiences: { orderBy: { id: 'asc' } },
      projects: { orderBy: { id: 'asc' } },
      certifications: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
    },
  });

  return {
    identity: mapIdentity(profile),
    educations: profile.educations.map(({ profileId: _p, ...rest }) => rest),
    skills: profile.skills.map(({ profileId: _p, ...rest }) => rest),
    experiences: profile.experiences.map(({ profileId: _p, ...rest }) => rest),
    projects: profile.projects.map(({ profileId: _p, ...rest }) => rest),
    certifications: profile.certifications.map(({ profileId: _p, ...rest }) => rest),
  };
}

export async function updateProfileIdentity(input: ProfileIdentityInput) {
  await ensureProfile();
  const updated = await prisma.profile.update({
    where: { id: PROFILE_SINGLETON_ID },
    data: {
      fullName: input.fullName,
      headline: input.headline ?? '',
      email: input.email,
      phone: input.phone ?? '',
      location: input.location ?? '',
      linkedinUrl: input.linkedinUrl ?? '',
      githubUrl: input.githubUrl ?? '',
      portfolioUrl: input.portfolioUrl ?? '',
      summary: input.summary ?? '',
    },
  });
  return mapIdentity(updated);
}

// --- Educations ---
export async function createEducation(input: EducationPayload) {
  await ensureProfile();
  const created = await prisma.education.create({
    data: {
      profileId: PROFILE_SINGLETON_ID,
      institution: input.institution,
      degree: input.degree,
      major: input.major,
      startYear: input.startYear,
      graduationYear: input.graduationYear,
      gpa: input.gpa ?? '',
    },
  });
  const { profileId: _p, ...rest } = created;
  return rest;
}

export async function updateEducation(id: number, input: EducationPayload) {
  const updated = await prisma.education.update({
    where: { id },
    data: {
      institution: input.institution,
      degree: input.degree,
      major: input.major,
      startYear: input.startYear,
      graduationYear: input.graduationYear,
      gpa: input.gpa ?? '',
    },
  });
  const { profileId: _p, ...rest } = updated;
  return rest;
}

export async function deleteEducation(id: number) {
  await prisma.education.delete({ where: { id } });
}

// --- Skills ---
export async function createSkill(input: SkillPayload) {
  await ensureProfile();
  const created = await prisma.skill.create({
    data: {
      profileId: PROFILE_SINGLETON_ID,
      name: input.name,
      level: input.level,
    },
  });
  const { profileId: _p, ...rest } = created;
  return rest;
}

export async function updateSkill(id: number, input: SkillPayload) {
  const updated = await prisma.skill.update({
    where: { id },
    data: {
      name: input.name,
      level: input.level,
    },
  });
  const { profileId: _p, ...rest } = updated;
  return rest;
}

export async function deleteSkill(id: number) {
  await prisma.skill.delete({ where: { id } });
}

// --- Experiences ---
export async function createExperience(input: ExperiencePayload) {
  await ensureProfile();
  const created = await prisma.experience.create({
    data: {
      profileId: PROFILE_SINGLETON_ID,
      role: input.role,
      company: input.company,
      period: input.period,
      description: input.description,
      category: input.category ?? 'KERJA',
    },
  });
  const { profileId: _p, ...rest } = created;
  return rest;
}

export async function updateExperience(id: number, input: ExperiencePayload) {
  const updated = await prisma.experience.update({
    where: { id },
    data: {
      role: input.role,
      company: input.company,
      period: input.period,
      description: input.description,
      category: input.category ?? 'KERJA',
    },
  });
  const { profileId: _p, ...rest } = updated;
  return rest;
}

export async function deleteExperience(id: number) {
  await prisma.experience.delete({ where: { id } });
}

// --- Projects ---
export async function createProject(input: ProjectPayload) {
  await ensureProfile();
  const created = await prisma.project.create({
    data: {
      profileId: PROFILE_SINGLETON_ID,
      name: input.name,
      techStack: input.techStack,
      description: input.description,
      url: input.url ?? '',
      period: input.period ?? '',
    },
  });
  const { profileId: _p, ...rest } = created;
  return rest;
}

export async function updateProject(id: number, input: ProjectPayload) {
  const updated = await prisma.project.update({
    where: { id },
    data: {
      name: input.name,
      techStack: input.techStack,
      description: input.description,
      url: input.url ?? '',
      period: input.period ?? '',
    },
  });
  const { profileId: _p, ...rest } = updated;
  return rest;
}

export async function deleteProject(id: number) {
  await prisma.project.delete({ where: { id } });
}

// --- Certifications ---
export async function createCertification(input: CertificationPayload) {
  await ensureProfile();
  const created = await prisma.certification.create({
    data: {
      profileId: PROFILE_SINGLETON_ID,
      name: input.name,
      issuer: input.issuer ?? '',
      issuedAt: input.issuedAt ?? '',
      sortOrder: input.sortOrder ?? 0,
    },
  });
  const { profileId: _p, ...rest } = created;
  return rest;
}

export async function updateCertification(id: number, input: CertificationPayload) {
  const updated = await prisma.certification.update({
    where: { id },
    data: {
      name: input.name,
      issuer: input.issuer ?? '',
      issuedAt: input.issuedAt ?? '',
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });
  const { profileId: _p, ...rest } = updated;
  return rest;
}

export async function deleteCertification(id: number) {
  await prisma.certification.delete({ where: { id } });
}
