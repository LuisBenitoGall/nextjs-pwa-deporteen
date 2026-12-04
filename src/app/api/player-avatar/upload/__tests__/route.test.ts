import { File as NodeFile } from 'node:buffer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_AVATAR_UPLOAD_BYTES } from '@/lib/avatarLimits';

const mocks = vi.hoisted(() => ({
  getServerUser: vi.fn(),
  from: vi.fn(),
  storageFrom: vi.fn(),
  upload: vi.fn(),
  createSignedUrl: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({ getServerUser: mocks.getServerUser }));
vi.mock('@/lib/supabase/admin', () => ({
  getSupabaseAdmin: () => ({ from: mocks.from, storage: { from: mocks.storageFrom } }),
}));

import { POST } from '../route';

const user = { id: 'user-id' };
const playerId = 'player-id';
const seasonId = 'season-id';
const signedUrl = 'https://storage.example/avatar';
const storagePath = `${user.id}/avatars/${playerId}/${seasonId}`;

function buildRequest(file = new NodeFile(['image'], 'avatar.png', { type: 'image/png' })) {
  const fields = new Map<string, NodeFile | string>([['file', file], ['playerId', playerId], ['seasonId', seasonId]]);
  const request = new Request('http://localhost/api/player-avatar/upload', { method: 'POST' });
  vi.spyOn(request, 'formData').mockImplementation(async () => fields as unknown as FormData);
  return request;
}

function trackLookup(result: { id: string } | null) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: result, error: null }),
  };
}

describe('POST /api/player-avatar/upload', () => {
  const playerLookup = trackLookup({ id: playerId });
  const seasonLookup = trackLookup({ id: seasonId });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('File', NodeFile);
    mocks.getServerUser.mockResolvedValue({ user });
    playerLookup.maybeSingle.mockResolvedValue({ data: { id: playerId }, error: null });
    seasonLookup.maybeSingle.mockResolvedValue({ data: { id: seasonId }, error: null });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'players') return playerLookup;
      if (table === 'seasons') return seasonLookup;
      throw new Error(`Unexpected avatar lookup: ${table}`);
    });
    mocks.storageFrom.mockReturnValue({ upload: mocks.upload, createSignedUrl: mocks.createSignedUrl });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.createSignedUrl.mockResolvedValue({ data: { signedUrl }, error: null });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stores an owned avatar without reading a remote storage plan or quota', async () => {
    const response = await POST(buildRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ signedUrl, path: storagePath });
    expect(mocks.from.mock.calls).toEqual([['players'], ['seasons']]);
    expect(playerLookup.eq).toHaveBeenCalledWith('user_id', user.id);
    expect(seasonLookup.eq).toHaveBeenCalledWith('id', seasonId);
    expect(mocks.storageFrom).toHaveBeenCalledWith('match-media');
    expect(mocks.upload).toHaveBeenCalledWith(storagePath, expect.any(Buffer), { upsert: true, contentType: 'image/png' });
  });

  it('replaces the same season avatar even when the file format changes', async () => {
    await POST(buildRequest());
    const response = await POST(buildRequest(new NodeFile(['image'], 'avatar.jpg', { type: 'image/jpeg' })));

    expect(response.status).toBe(200);
    expect(mocks.upload.mock.calls.map(([path]) => path)).toEqual([storagePath, storagePath]);
  });

  it('rejects uploads without a session', async () => {
    mocks.getServerUser.mockResolvedValue({ user: null });

    expect((await POST(buildRequest())).status).toBe(401);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('rejects a player owned by another user', async () => {
    playerLookup.maybeSingle.mockResolvedValue({ data: null, error: null });

    expect((await POST(buildRequest())).status).toBe(403);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('rejects an unknown season', async () => {
    seasonLookup.maybeSingle.mockResolvedValue({ data: null, error: null });

    expect((await POST(buildRequest())).status).toBe(404);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('keeps the existing image format and upload size checks', async () => {
    const oversized = new NodeFile([new Uint8Array(MAX_AVATAR_UPLOAD_BYTES + 1)], 'avatar.png', { type: 'image/png' });
    const text = new NodeFile(['not an image'], 'document.txt', { type: 'text/plain' });

    expect((await POST(buildRequest(oversized))).status).toBe(422);
    expect((await POST(buildRequest(text))).status).toBe(422);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});
