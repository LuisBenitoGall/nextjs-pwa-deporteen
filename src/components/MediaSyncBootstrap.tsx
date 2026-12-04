'use client';

import { useEffect } from 'react';
import { readMediaQueue } from '@/lib/mediaSyncQueue';

export default function MediaSyncBootstrap() {
  useEffect(() => {
    const run = () => {
      if (!readMediaQueue().length) return;
      void import('@/lib/mediaSync')
        .then(({ requestBackgroundMediaSync }) => requestBackgroundMediaSync())
        .catch(() => {});
    };
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'MEDIA_SYNC') run();
    };
    const worker = navigator.serviceWorker;

    window.addEventListener('online', run);
    worker?.addEventListener('message', onMessage);
    if (navigator.onLine) run();

    return () => {
      window.removeEventListener('online', run);
      worker?.removeEventListener('message', onMessage);
    };
  }, []);
  return null;
}
