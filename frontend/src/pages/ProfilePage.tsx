// Layar Profil master sebagai satu-satunya sumber fakta CV & Cover Letter, terhubung dengan ProfileContext untuk menyinkronkan Sidebar footer.

import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { CvImportModal } from '../components/profile/CvImportModal';
import { IdentityCard } from '../components/profile/IdentityCard';
import { ProfileSections } from '../components/profile/ProfileSections';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { useProfileSummary } from '../context/ProfileContext';
import { jobTrackService } from '../services';
import {
  ServiceError,
  type CvImportApplyResponse,
  type ProfileData,
  type ProfileIdentity,
} from '../types/jobtrack';

export function ProfilePage() {
  const { refreshProfile } = useProfileSummary();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importSummaryText, setImportSummaryText] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await jobTrackService.getProfile();
      setProfile(data);
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError
          ? err.message
          : 'Gagal memuat profil. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSaveIdentity(input: ProfileIdentity) {
    setSavingIdentity(true);
    setErrorMessage(null);
    try {
      const updated = await jobTrackService.updateIdentity(input);
      setProfile((prev) => (prev ? { ...prev, identity: updated } : prev));
      // Sinkronkan nama dan inisial di footer Sidebar setelah identitas berubah.
      await refreshProfile();
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError ? err.message : 'Gagal menyimpan identitas profil.'
      );
    } finally {
      setSavingIdentity(false);
    }
  }

  async function handleCvImportApplied(result: CvImportApplyResponse) {
    setProfile(result.profile);
    await refreshProfile();
    const totalAdded =
      result.summary.added.educations +
      result.summary.added.experiences +
      result.summary.added.projects +
      result.summary.added.skills +
      result.summary.added.certifications;
    const totalSkipped =
      result.summary.skippedDuplicates.educations +
      result.summary.skippedDuplicates.experiences +
      result.summary.skippedDuplicates.projects +
      result.summary.skippedDuplicates.skills +
      result.summary.skippedDuplicates.certifications;
    setImportSummaryText(
      `Impor CV selesai: ${totalAdded} item ditambahkan, ${totalSkipped} duplikat dilewati, ${result.summary.updatedIdentityFields.length} field identitas kosong diisi.`
    );
  }

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Profil</h1>
          <p className="text-sm text-slate-500 mt-1">
            Satu-satunya sumber fakta untuk saran dan pembuatan CV serta Cover Letter.
          </p>
        </div>
        <Button
          variant="secondary"
          iconClass="fa-solid fa-file-arrow-up"
          onClick={() => setImportModalOpen(true)}
        >
          Impor CV
        </Button>
      </div>

      {importSummaryText ? (
        <div className="mt-6">
          <Banner variant="info" title="Impor CV berhasil" description={importSummaryText} />
        </div>
      ) : null}

      {errorMessage ? (
        <div className="mt-6">
          <Banner
            variant="error"
            title="Terjadi kendala"
            description={errorMessage}
            actions={
              <Button variant="secondary" size="sm" onClick={() => void loadProfile()}>
                Coba Lagi
              </Button>
            }
          />
        </div>
      ) : null}

      {loading ? (
        <div className="mt-6 space-y-4" aria-label="Memuat profil">
          <div className="h-40 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-32 bg-slate-200 rounded-lg animate-pulse" />
        </div>
      ) : profile ? (
        <div className="mt-6 space-y-6">
          {!profile.identity.fullName.trim() ? (
            <Banner
              variant="info"
              title="Lengkapi profil master kamu"
              description="Isi identitas, pendidikan, skill, pengalaman, dan proyek agar rekomendasi dan dokumen lebih akurat."
            />
          ) : null}

          <IdentityCard
            identity={profile.identity}
            saving={savingIdentity}
            onSave={handleSaveIdentity}
          />

          <ProfileSections
            educations={profile.educations}
            skills={profile.skills}
            experiences={profile.experiences}
            projects={profile.projects}
            certifications={profile.certifications ?? []}
            onCreateEducation={async (input) => {
              const item = await jobTrackService.createEducation(input);
              setProfile((prev) =>
                prev ? { ...prev, educations: [...prev.educations, item] } : prev
              );
            }}
            onUpdateEducation={async (id, input) => {
              const item = await jobTrackService.updateEducation(id, input);
              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      educations: prev.educations.map((e) => (e.id === id ? item : e)),
                    }
                  : prev
              );
            }}
            onDeleteEducation={async (id) => {
              await jobTrackService.deleteEducation(id);
              setProfile((prev) =>
                prev
                  ? { ...prev, educations: prev.educations.filter((e) => e.id !== id) }
                  : prev
              );
            }}
            onCreateSkill={async (input) => {
              const item = await jobTrackService.createSkill(input);
              setProfile((prev) =>
                prev ? { ...prev, skills: [...prev.skills, item] } : prev
              );
            }}
            onUpdateSkill={async (id, input) => {
              const item = await jobTrackService.updateSkill(id, input);
              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      skills: prev.skills.map((s) => (s.id === id ? item : s)),
                    }
                  : prev
              );
            }}
            onDeleteSkill={async (id) => {
              await jobTrackService.deleteSkill(id);
              setProfile((prev) =>
                prev ? { ...prev, skills: prev.skills.filter((s) => s.id !== id) } : prev
              );
            }}
            onCreateExperience={async (input) => {
              const item = await jobTrackService.createExperience(input);
              setProfile((prev) =>
                prev ? { ...prev, experiences: [...prev.experiences, item] } : prev
              );
            }}
            onUpdateExperience={async (id, input) => {
              const item = await jobTrackService.updateExperience(id, input);
              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      experiences: prev.experiences.map((e) => (e.id === id ? item : e)),
                    }
                  : prev
              );
            }}
            onDeleteExperience={async (id) => {
              await jobTrackService.deleteExperience(id);
              setProfile((prev) =>
                prev
                  ? { ...prev, experiences: prev.experiences.filter((e) => e.id !== id) }
                  : prev
              );
            }}
            onCreateProject={async (input) => {
              const item = await jobTrackService.createProject(input);
              setProfile((prev) =>
                prev ? { ...prev, projects: [...prev.projects, item] } : prev
              );
            }}
            onUpdateProject={async (id, input) => {
              const item = await jobTrackService.updateProject(id, input);
              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      projects: prev.projects.map((p) => (p.id === id ? item : p)),
                    }
                  : prev
              );
            }}
            onDeleteProject={async (id) => {
              await jobTrackService.deleteProject(id);
              setProfile((prev) =>
                prev ? { ...prev, projects: prev.projects.filter((p) => p.id !== id) } : prev
              );
            }}
            onCreateCertification={async (input) => {
              const item = await jobTrackService.createCertification(input);
              setProfile((prev) =>
                prev
                  ? { ...prev, certifications: [...(prev.certifications ?? []), item] }
                  : prev
              );
            }}
            onUpdateCertification={async (id, input) => {
              const item = await jobTrackService.updateCertification(id, input);
              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      certifications: (prev.certifications ?? []).map((c) =>
                        c.id === id ? item : c
                      ),
                    }
                  : prev
              );
            }}
            onDeleteCertification={async (id) => {
              await jobTrackService.deleteCertification(id);
              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      certifications: (prev.certifications ?? []).filter((c) => c.id !== id),
                    }
                  : prev
              );
            }}
          />
        </div>
      ) : null}

      <CvImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onApplied={handleCvImportApplied}
      />
    </AppShell>
  );
}
