import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { tServer } from '@/i18n/server';
import TitleH1 from '@/components/TitleH1';
import MatchListItem from '@/components/MatchListItem';

type PageParams = { id: string; seasonId: string };

export default async function PlayerSeasonMatchesPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { id: playerId, seasonId } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: me } = await supabase.from('users').select('locale').eq('id', user.id).maybeSingle();
  const { t } = await tServer(me?.locale || undefined);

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

  const { data: matches } = await supabase
    .from('matches')
    .select('id, date_at, rival_team_name, my_score, rival_score, is_home, competitions(name)')
    .eq('player_id', playerId)
    .eq('season_id', seasonId)
    .order('date_at', { ascending: false });

  const seasonLabel = `${season.year_start}-${season.year_end}`;

  return (
    <div className="max-w-3xl mx-auto">
      <TitleH1>
        {t('partidos') || 'Partidos'} — {player.full_name} ({seasonLabel})
      </TitleH1>

      <div className="mb-4">
        <Link href={`/players/${playerId}`} className="text-sm text-green-700 underline">
          {t('perfil_ver') || 'Ver perfil'}
        </Link>
      </div>

      {!matches?.length ? (
        <p className="text-sm text-gray-500">{t('sin_partidos') || 'No hay partidos en esta temporada.'}</p>
      ) : (
        <ul className="space-y-2">
          {matches.map((m) => (
            <li key={m.id}>
              <MatchListItem
                href={'/matches/' + m.id}
                title={m.rival_team_name || t('equipo_rival')}
                details={[new Date(m.date_at).toLocaleString(), m.competitions?.name || '', m.is_home ? t('local') : t('visitante')]}
                home={m.is_home}
                scores={[m.my_score, m.rival_score]}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
