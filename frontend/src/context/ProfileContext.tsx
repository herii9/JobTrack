import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { jobTrackService } from '../services';

export interface ProfileSummary {
  fullName: string;
  initials: string;
  headline: string;
  refreshProfile: () => Promise<void>;
}

export function getProfileInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'JT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const DEFAULT_SUMMARY: ProfileSummary = {
  fullName: 'Dimas Pratama',
  initials: 'DP',
  headline: 'Fresh graduate Informatika',
  refreshProfile: async () => {},
};

const ProfileContext = createContext<ProfileSummary>(DEFAULT_SUMMARY);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [summary, setSummary] = useState<Omit<ProfileSummary, 'refreshProfile'>>({
    fullName: DEFAULT_SUMMARY.fullName,
    initials: DEFAULT_SUMMARY.initials,
    headline: DEFAULT_SUMMARY.headline,
  });

  const refreshProfile = useCallback(async () => {
    try {
      const data = await jobTrackService.getProfile();
      const name = data.identity.fullName.trim() || 'Pengguna JobTrack';
      setSummary({
        fullName: name,
        initials: getProfileInitials(data.identity.fullName),
        headline: data.identity.headline.trim() || 'Fresh graduate Informatika',
      });
    } catch {
      // Pertahankan ringkasan sebelumnya bila gagal memuat profil
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  return (
    <ProfileContext.Provider value={{ ...summary, refreshProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfileSummary(): ProfileSummary {
  return useContext(ProfileContext);
}
