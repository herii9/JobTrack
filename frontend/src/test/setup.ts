import '@testing-library/jest-dom';
import { beforeEach, vi } from 'vitest';

vi.mock('../services/index', async () => {
  const { MockJobTrackService } = await import('../services/mockJobTrackService');
  const mock = new MockJobTrackService();
  return {
    mockJobTrackService: mock,
    jobTrackService: mock,
  };
});

beforeEach(async () => {
  const { mockJobTrackService } = await import('../services/index');
  mockJobTrackService.reset();
});
