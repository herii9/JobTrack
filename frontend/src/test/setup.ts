import '@testing-library/jest-dom';
import { beforeEach, vi } from 'vitest';

import type { MockJobTrackService } from '../services/mockJobTrackService';

vi.mock('../services/index', async () => {
  const { MockJobTrackService } = await import('../services/mockJobTrackService');
  const mock = new MockJobTrackService();
  return {
    jobTrackService: mock,
  };
});

beforeEach(async () => {
  const { jobTrackService } = await import('../services/index');
  (jobTrackService as MockJobTrackService).reset();
});
