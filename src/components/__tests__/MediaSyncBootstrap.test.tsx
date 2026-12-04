import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MediaSyncBootstrap from '@/components/MediaSyncBootstrap';
import { MEDIA_QUEUE_KEY } from '@/lib/mediaSyncQueue';

const requestSync = vi.hoisted(() => vi.fn());
vi.mock('@/lib/mediaSync', () => ({ requestBackgroundMediaSync: requestSync }));

const pending = JSON.stringify([{ id: 'media', key: 'local', matchId: 'match', ext: '.jpg', mime: 'image/jpeg' }]);
let storage: Map<string, string>;
let worker: EventTarget;

beforeEach(() => {
  requestSync.mockReset();
  storage = new Map();
  worker = new EventTarget();
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null });
  vi.spyOn(window, 'navigator', 'get').mockReturnValue({ onLine: true, serviceWorker: worker } as unknown as Navigator);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('MediaSyncBootstrap', () => {
  it('waits for queued items and retries when connectivity returns', async () => {
    render(<MediaSyncBootstrap />);
    await vi.dynamicImportSettled();
    expect(requestSync).not.toHaveBeenCalled();

    storage.set(MEDIA_QUEUE_KEY, pending);
    window.dispatchEvent(new Event('online'));
    await waitFor(() => expect(requestSync).toHaveBeenCalledTimes(1));
  });

  it('starts on mount for a pending queue and still accepts service worker messages', async () => {
    storage.set(MEDIA_QUEUE_KEY, pending);
    render(<MediaSyncBootstrap />);
    await waitFor(() => expect(requestSync).toHaveBeenCalledTimes(1));

    worker.dispatchEvent(new MessageEvent('message', { data: { type: 'MEDIA_SYNC' } }));
    await waitFor(() => expect(requestSync).toHaveBeenCalledTimes(2));
  });
});
