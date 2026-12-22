// Unit test helper redaksi identitas: redactText, redactProfileForAi, restoreIdentity, penanda tak dikenal, dan assertNoIdentityLeak.

import { describe, expect, it } from 'vitest';
import {
  assertNoIdentityLeak,
  buildIdentityMap,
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
    expect(restored).toContain('raka.mahendra@contoh.id | 081299887766 | Bandung, Jawa Barat');
    expect(restored).toContain('https://linkedin.com/in/rakamahendra');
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
