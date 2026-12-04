export const MEDIA_QUEUE_KEY = 'media_pending_queue_v1';

type PendingItem = {
  id: string;
  key: string;
  matchId: string;
  ext: string;
  mime: string;
  userId?: string;
  playerId?: string | null;
};

export function readMediaQueue(): PendingItem[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(MEDIA_QUEUE_KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export type { PendingItem };
