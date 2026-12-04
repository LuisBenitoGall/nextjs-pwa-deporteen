import { notFound, redirect } from 'next/navigation';
import { createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { tServer } from '@/i18n/server';
import { intlLocaleTag } from '@/i18n/config';
import PageBackLink from '@/components/PageBackLink';
import MatchListItem from '@/components/MatchListItem';

type PageParams = { id: string; seasonId: string };

export default async function PlayerSeasonMatchesPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { id: playerId, seasonId } = await params;
  const supabase = await createSupabaseServerClientReadOnly();

  const { user } = await getServerUser();
  if (!user) redirect('/login');

  const { data: me } = await supabase.from('users').select('locale').eq('id', user.id).maybeSingle();
  const { t, locale } = await tServer(me?.locale || undefined);

  const { data: player } = await supabase
    .from('players')
    .select('id, full_name')
    .eq('id', playerId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!player) notFound();

  const { data: season } = await supabase
    .from('seasons')
    .select('id, year_start, year_end')
    .eq('id', seasonId)
    .maybeSingle();

  if (!season) notFound();

  const { data: matches, error: matchesError } = await supabase
    .from('matches')
    .select('id, date_at, rival_team_name, my_score, rival_score, is_home, competitions(name), sports(name, slug)')
    .eq('player_id', playerId)
    .eq('season_id', seasonId)
    .order('date_at', { ascending: false });

  const seasonLabel = `${season.year_start} – ${season.year_end}`;
  const dateLocale = intlLocaleTag(locale);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageBackLink href={`/players/${playerId}`}>{t('perfil_ver')}</PageBackLink>
      <header className="space-y-1 rounded-3xl bg-green-950 p-5 text-white sm:p-6">
        <p className="text-sm font-semibold text-green-100">{t('temporada')} {seasonLabel}</p>
        <h1 className="text-2xl font-extrabold">{t('historial')}</h1>
        <p className="break-words text-sm text-green-100">{player.full_name}</p>
      </header>

      {matchesError ? (
        <p className="deporteen-surface text-sm text-red-800" role="alert">{t('error_generico')}</p>
      ) : !matches?.length ? (
        <p className="deporteen-surface text-sm text-gray-600">{t('sin_partidos')}</p>
      ) : (
        <ul className="space-y-2">
          {matches.map((m) => (
            <li key={m.id}>
              <MatchListItem
                href={'/matches/' + m.id}
                title={m.rival_team_name || t('equipo_rival')}
                details={[m.date_at ? new Date(m.date_at).toLocaleString(dateLocale, { dateStyle: 'medium', timeStyle: 'short' }) : '', m.competitions?.name || '', m.is_home ? t('local') : t('visitante')]}
                home={m.is_home}
                scores={[m.my_score, m.rival_score]}
                sport={m.sports}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
