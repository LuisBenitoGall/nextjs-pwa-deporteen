// src/app/players/[id]/competitions/new/page.tsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { tServer } from '@/i18n/server';
import TitleH1 from '@/components/TitleH1';
import PageBackLink from '@/components/PageBackLink';
import CompetitionNewForm from './CompetitionNewForm';
import { assertCanCreateCompetition } from '@/lib/competitions/limits';
import { ensureCurrentSeasonId } from '@/lib/seasons.server';
import { isSubscriptionActive } from '@/lib/subscriptions/shared';

type PageParams = { id: string };
type Search = { season?: string };

export default async function NewCompetitionPage({
    params,
    searchParams,
}: {
    params: Promise<PageParams>;            // Next 15: Promise
    searchParams: Promise<Search>;         // Next 15: Promise
}) {
    const { id } = await params;
    const sp = await searchParams;

  const supabase = await createSupabaseServerClient();

  // Auth
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // i18n
  const { data: me } = await supabase
    .from('users')
    .select('locale')
    .eq('id', user.id)
    .maybeSingle();

  const { t } = await tServer(me?.locale || undefined);

  // Jugador (para mostrar nombre y validar pertenencia)
  const { data: player, error } = await supabase
    .from('players')
    .select('id, full_name, user_id')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    return (
      <div className="max-w-xl mx-auto">
        <TitleH1>{t('competicion_nueva') || 'Nueva competición'}</TitleH1>
        <div className="mt-4 rounded-xl border p-4 bg-red-50 text-red-800">
          {t('player_error_cargar') ?? 'No se pudo cargar el deportista.'}
        </div>
        <div className="mt-4">
          <Link href="/dashboard" className="text-green-700 underline">{t('volver_panel')}</Link>
        </div>
      </div>
    );
  }
  if (!player) {
    redirect('/dashboard');
  }

  const seasonIdFromQuery = sp?.season ? String(sp.season) : null;
  const seasonId = seasonIdFromQuery || (await ensureCurrentSeasonId());

  const { data: subs } = await supabase
    .from('subscriptions')
    .select('current_period_end, status')
    .eq('user_id', user.id)
    .order('current_period_end', { ascending: false });

  if (!isSubscriptionActive(subs?.[0])) {
    redirect(`/players/${player.id}?error=subscription_required`);
  }

  const gate = await assertCanCreateCompetition(supabase, user.id, player.id, seasonId);
  if (!gate.ok && gate.reason === 'limit_reached') {
    redirect(`/players/${player.id}?error=competition_limit`);
  }

    return (
        <div className="mx-auto max-w-2xl space-y-4">
            <PageBackLink href={`/players/${player.id}`}>{t('perfil_ver')}</PageBackLink>
            <header className="space-y-1 rounded-3xl bg-green-950 p-5 text-white sm:p-6">
                <p className="break-words text-sm font-semibold text-green-100">{player.full_name}</p>
                <h1 className="break-words text-2xl font-extrabold">{t('competicion_nueva')}</h1>
            </header>
            <section className="deporteen-surface">
                <CompetitionNewForm playerId={player.id} seasonIdFromQuery={seasonIdFromQuery} />
            </section>
        </div>
    );
}
