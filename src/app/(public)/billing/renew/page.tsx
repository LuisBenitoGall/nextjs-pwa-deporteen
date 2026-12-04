// app/billing/renew/page.tsx
import { redirect } from 'next/navigation';
import { createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { tServer } from '@/i18n/server';
import BillingPageHeader from '@/components/subscription/BillingPageHeader';
import {
  applyI18nToPlans,
  normalizeSubscriptionPlansFromDb,
  type SubscriptionPlanDbRow,
} from '@/lib/subscription-plans';
import { isSubscriptionActive } from '@/lib/subscriptions/shared';
import { RenewMultiCheckoutForm, RenewSinglePlanCard } from '@/components/subscription/RenewCheckoutForms';

export const runtime = 'nodejs';

export default async function RenewPage() {
  const supabase = await createSupabaseServerClientReadOnly();
  const { user } = await getServerUser();
  if (!user) redirect('/login');

  const { t } = await tServer();

  type RawSub = {
    id: string;
    status: boolean | string | null;
    current_period_end: string | null;
    seats?: number | null;
  };

  const { data: subsRaw } = (await supabase
    .from('subscriptions')
    .select('id, status, current_period_end, seats')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })) as unknown as { data: RawSub[] | null };

  const now = new Date();
  const WINDOW_DAYS = 15;
  const horizon = new Date(now.getTime() + WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const renewableSeats = (subsRaw || []).reduce((acc, s) => {
    const end = s.current_period_end ? new Date(s.current_period_end) : null;
    const isActive = isSubscriptionActive(s);
    const isRenewable = !isActive || (end ? end <= horizon : false);
    if (isRenewable) {
      const seats = Number(s.seats ?? 1);
      return acc + (Number.isFinite(seats) ? seats : 1);
    }
    return acc;
  }, 0);

  if (!renewableSeats) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 pb-8">
        <BillingPageHeader title={t('renovar_suscripcion')} backLabel={t('cuenta_mi_volver')} />
        <section className="deporteen-surface space-y-2" role="status">
          <p className="font-semibold text-green-950">{t('no_hay_deportistas_renovables')}</p>
          <p className="text-sm text-gray-700">{t('renovar_ventana_aviso', { dias: WINDOW_DAYS.toString() })}</p>
        </section>
      </div>
    );
  }

  type RawPlayer = { id: string; full_name: string | null };
  const { data: playersRaw } = (await supabase
    .from('players')
    .select('id, full_name')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })) as unknown as { data: RawPlayer[] | null };

  const players = (playersRaw || []).map((p) => ({
    id: p.id,
    display: p.full_name?.trim() || t('sin_nombre'),
  }));

  const { data: plansData, error: plansErr } = await supabase
    .from('subscription_plans')
    .select('id, name, days, amount_cents, currency, active, free, metadata, stripe_price_id')
    .eq('active', true)
    .eq('free', false)
    .order('days', { ascending: true });

  if (plansErr || !plansData?.length) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 pb-8">
        <BillingPageHeader title={t('suscripcion_renovar')} backLabel={t('cuenta_mi_volver')} />
        <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">{t('no_planes_activos')}</p>
      </div>
    );
  }

  const plans = applyI18nToPlans(
    normalizeSubscriptionPlansFromDb((plansData || []) as SubscriptionPlanDbRow[]),
    t,
  );
  const singleSeat = renewableSeats === 1;

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-8">
      <BillingPageHeader
        title={t('suscripcion_renovar')}
        backLabel={t('cuenta_mi_volver')}
        description={singleSeat ? t('suscripcion_renovar_texto') : t('elige_deportistas_a_renovar')}
      />

      {singleSeat ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <RenewSinglePlanCard
              key={p.id}
              plan={{ id: p.id, name: p.name, days: p.days, amount_cents: p.amount_cents }}
              labels={{
                continue: t('continuar'),
                sending: t('enviando') ?? t('continuar'),
                player: t('jugador'),
              }}
            />
          ))}
        </div>
      ) : (
        <RenewMultiCheckoutForm
          plans={plans.map((p) => ({
            id: p.id,
            name: p.name,
            days: p.days,
            amount_cents: p.amount_cents,
          }))}
          players={players}
          maxSeats={renewableSeats}
          labels={{
            choosePlan: t('elige_plan_para_seleccion'),
            players: t('deportistas'),
            continue: t('continuar'),
            sending: t('enviando') ?? t('continuar'),
            player: t('jugador'),
            lifetime: t('acceso_vida'),
            duration: t('duracion'),
            days: t('dias'),
            years: t('años'),
            perYear: t('any'),
          }}
        />
      )}
    </div>
  );
}
