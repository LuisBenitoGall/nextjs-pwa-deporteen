// src/lib/subscriptions.ts
import 'server-only';
import { cache } from 'react';
import { isSubscriptionActive } from '@/lib/subscriptions/shared';

export { isSubscriptionActive, type SubscriptionForActiveCheck } from '@/lib/subscriptions/shared';

/** Estado de suscripción por usuario (dedupe por request). */
export const getSubscriptionState = cache(async (userId: string) => {
  const { createSupabaseServerClientReadOnly } = await import('@/lib/supabase/server');
  const supabase = await createSupabaseServerClientReadOnly();

  const { data: subs } = await supabase
    .from('subscriptions')
    .select('current_period_end, status')
    .eq('user_id', userId)
    .order('current_period_end', { ascending: false })
    .limit(1);

  const hasAny = !!subs?.length;
  const latest = subs?.[0] || null;
  const active = isSubscriptionActive(latest);

  return { hasAnySubscription: hasAny, isActiveSubscription: active };
});
