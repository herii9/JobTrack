import type { JobTrackService } from './jobTrackService';
import { MockJobTrackService } from './mockJobTrackService';

export const mockJobTrackService = new MockJobTrackService();
export const jobTrackService: JobTrackService = mockJobTrackService;
