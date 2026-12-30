// Unit test helper redaksi identitas: redactText, redactProfileForAi, restoreIdentity, penanda tak dikenal, dan assertNoIdentityLeak.

import { describe, expect, it } from 'vitest';
import {
  assertNoIdentityLeak,
  buildIdentityMap,
  detectAndRedactCvText,
  redactProfileForAi,
  redactText,
  restoreIdentity,
} from '../lib/identityRedaction.js';

const SAMPLE_PROFILE = {
  fullName: 'Raka Mahendra',
  headline: 'Fresh Graduate Informatika',
  email: 'raka.mahendra@contoh.id',
  phone: '081299887766',
  location: 'Bandung, Jawa Barat',
  linkedinUrl: 'https://linkedin.com/in/rakamahendra',
  githubUrl: 'https://github.com/rakamahendra',
  portfolioUrl: 'https://rakamahendra.dev',
  summary:
    'Saya Raka Mahendra dari Bandung, Jawa Barat. Hubungi raka.mahendra@contoh.id atau 081299887766.',
  experiences: [
    {
      role: 'Frontend Intern',
      company: 'PT Contoh',
      period: '2024',
      description: 'Kode tersedia di https://github.com/rakamahendra.',
    },
  ],
  projects: [
    {
      name: 'SiPantau',
      techStack: 'React',
      description: 'Demo di https://rakamahendra.dev.',
      url: 'https://github.com/rakamahendra/sipantau',
    },
  ],
};

describe('identityRedaction', () => {
  const map = buildIdentityMap(SAMPLE_PROFILE);

  it('redactText mengganti seluruh nilai identitas di teks bebas dengan penanda', () => {
    const redacted = redactText(SAMPLE_PROFILE.summary, map);
    expect(redacted).not.toContain('Raka Mahendra');
    expect(redacted).not.toContain('Bandung, Jawa Barat');
    expect(redacted).not.toContain('raka.mahendra@contoh.id');
    expect(redacted).not.toContain('081299887766');
    expect(redacted).toContain('{{NAMA}}');
    expect(redacted).toContain('{{ALAMAT}}');
    expect(redacted).toContain('{{EMAIL}}');
    expect(redacted).toContain('{{TELEPON}}');
  });

  it('redactProfileForAi tidak menyertakan identitas dan meredaksi teks bebas proyek/pengalaman', () => {
    const safeProfile = redactProfileForAi(SAMPLE_PROFILE, map);
    const serialized = JSON.stringify(safeProfile);
    expect(() => assertNoIdentityLeak(serialized, map)).not.toThrow();
    expect(safeProfile.fullName).toBe('{{NAMA}}');
    expect(safeProfile.contact).toBe('{{KONTAK}}');
    expect(safeProfile.projects[0].url).toBe('{{TAUTAN}}');
  });

  it('restoreIdentity mengisi ulang semua penanda dikenal dan membuang penanda tak dikenal', () => {
    const restored = restoreIdentity(
      '# {{NAMA}}\n{{KONTAK}}\nEmail: {{EMAIL}}\nTel: {{TELEPON}}\nKota: {{ALAMAT}}\nX: {{ASDF}} {{',
      map
    );
    expect(restored).toContain('# Raka Mahendra');
    expect(restored).toContain(
      '081299887766 | raka.mahendra@contoh.id | Bandung, Jawa Barat | linkedin.com/in/rakamahendra | github.com/rakamahendra | rakamahendra.dev'
    );
    expect(restored).not.toContain('https://linkedin.com/in/rakamahendra');
    expect(restored).not.toContain('{{');
    expect(restored).not.toContain('}}');
    expect(restored).not.toContain('ASDF');
  });

  it('assertNoIdentityLeak melempar error jika payload masih memuat nilai identitas', () => {
    expect(() =>
      assertNoIdentityLeak({ prompt: 'Halo Raka Mahendra' }, map)
    ).toThrow(/identitas pribadi/i);
    expect(() =>
      assertNoIdentityLeak({ prompt: 'Email saya raka.mahendra@contoh.id' }, map)
    ).toThrow(/identitas pribadi/i);
    expect(() =>
      assertNoIdentityLeak({ prompt: 'Halo {{NAMA}}' }, map)
    ).not.toThrow();
  });
});

describe('detectAndRedactCvText', () => {
  it('mendeteksi dan meredaksi nama, email, telepon, alamat, serta tautan tanpa menghapus kampus/perusahaan/proyek', () => {
    const rawCv = [
      'Nadia Kusuma',
      'Fresh Graduate Informatika',
      'Email: nadia.kusuma@contoh.id | +62 813-4567-8901',
      'Alamat: Jl. Merdeka No. 12, Bandung, Jawa Barat',
      'https://linkedin.com/in/nadiakusuma | https://github.com/nadiakusuma | https://nadiakusuma.dev',
      '',
      'PENDIDIKAN',
      'Institut Teknologi Bandung - S1 Informatika (2020 - 2024)',
      '',
      'PENGALAMAN',
      'Software Engineer Intern - PT Inovasi Digital',
      '',
      'PROYEK',
      'Sistem Antrean Klinik',
    ].join('\n');

    const result = detectAndRedactCvText(rawCv);

    expect(result.detectedIdentity.fullName).toBe('Nadia Kusuma');
    expect(result.detectedIdentity.email).toBe('nadia.kusuma@contoh.id');
    expect(result.detectedIdentity.phone).toBe('+62 813-4567-8901');
    expect(result.detectedIdentity.location).toContain('Bandung, Jawa Barat');
    expect(result.detectedIdentity.linkedinUrl).toBe('https://linkedin.com/in/nadiakusuma');
    expect(result.detectedIdentity.githubUrl).toBe('https://github.com/nadiakusuma');
    expect(result.detectedIdentity.portfolioUrl).toBe('https://nadiakusuma.dev');

    expect(result.redactedText).toContain('{{NAMA}}');
    expect(result.redactedText).toContain('{{EMAIL}}');
    expect(result.redactedText).toContain('{{TELEPON}}');
    expect(result.redactedText).toContain('{{ALAMAT}}');
    expect(result.redactedText).toContain('{{TAUTAN}}');

    expect(result.redactedText).not.toContain('Nadia Kusuma');
    expect(result.redactedText).not.toContain('nadia.kusuma@contoh.id');
    expect(result.redactedText).not.toContain('+62 813-4567-8901');
    expect(result.redactedText).not.toContain('Jl. Merdeka No. 12');
    expect(result.redactedText).not.toContain('https://linkedin.com/in/nadiakusuma');
    expect(result.redactedText).not.toContain('https://github.com/nadiakusuma');
    expect(result.redactedText).not.toContain('https://nadiakusuma.dev');

    // Nama kampus, perusahaan, dan proyek tetap utuh karena dibutuhkan AI.
    expect(result.redactedText).toContain('Institut Teknologi Bandung');
    expect(result.redactedText).toContain('PT Inovasi Digital');
    expect(result.redactedText).toContain('Sistem Antrean Klinik');
    expect(result.redactedCount).toBeGreaterThanOrEqual(5);
  });

  it('tidak salah mendeteksi heading CURRICULUM VITAE sebagai nama', () => {
    const rawCv = [
      'CURRICULUM VITAE',
      'Bima Saputra',
      'bima.saputra@contoh.id | 081211223344',
      'PENDIDIKAN',
      'Universitas Indonesia',
    ].join('\n');

    const result = detectAndRedactCvText(rawCv);
    expect(result.detectedIdentity.fullName).toBe('Bima Saputra');
    expect(result.redactedText).not.toContain('Bima Saputra');
    expect(result.redactedText).toContain('{{NAMA}}');
  });

  it('menggabungkan identitas existingProfile DB sehingga nilai identitas DB ikut teredaksi', () => {
    const rawCv = [
      'Nadia Kusuma',
      'nadia.alt@contoh.id',
      'Catatan: akun lama saya milik Raka Mahendra di raka.mahendra@contoh.id.',
    ].join('\n');

    const result = detectAndRedactCvText(rawCv, SAMPLE_PROFILE);
    expect(result.redactedText).not.toContain('Raka Mahendra');
    expect(result.redactedText).not.toContain('raka.mahendra@contoh.id');
    expect(() => assertNoIdentityLeak(result.redactedText, result.map)).not.toThrow();
  });
});
