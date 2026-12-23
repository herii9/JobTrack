// Titik masuk layanan produksi JobTrack: 100% terhubung ke backend API melalui HttpJobTrackService.

import { HttpJobTrackService } from './httpJobTrackService';
import type { JobTrackService } from './jobTrackService';

export const jobTrackService: JobTrackService = new HttpJobTrackService();
