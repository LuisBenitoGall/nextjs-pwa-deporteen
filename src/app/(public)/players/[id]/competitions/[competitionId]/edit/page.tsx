import { notFound, redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { tServer } from '@/i18n/server';
import PageBackLink from '@/components/PageBackLink';
import SportLabel from '@/components/SportLabel';
import CompetitionEditForm from './CompetitionEditForm';

type PageParams = { id: string; competitionId: string };

export default async function EditCompetitionPage({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { id: playerId, competitionId } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: me } = await supabase.from('users').select('locale').eq('id', user.id).maybeSingle();
  const { t } = await tServer(me?.locale || undefined);

  const { data: competition } = await supabase
    .from('competitions')
    .select('id, name, sport_id, season_id, club_id, team_id, player_id, sports(name, slug)')
    .eq('id', competitionId)
    .eq('player_id', playerId)
    .maybeSingle();

  if (!competition) notFound();

  const { data: player } = await supabase
    .from('players')
    .select('id, full_name, user_id')
    .eq('id', playerId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!player) notFound();

  const [{ data: club }, { data: team }] = await Promise.all([
    competition.club_id
      ? supabase.from('clubs').select('id, name').eq('id', competition.club_id).maybeSingle()
      : Promise.resolve({ data: null }),
    competition.team_id
      ? supabase.from('teams').select('id, name').eq('id', competition.team_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageBackLink href={`/players/${playerId}`}>{t('perfil_ver')}</PageBackLink>
      <header className="flex items-center justify-between gap-3 rounded-3xl bg-green-950 p-5 text-white sm:p-6">
        <div className="min-w-0 space-y-1">
          <p className="break-words text-sm font-semibold text-green-100">{player.full_name}</p>
          <h1 className="break-words text-2xl font-extrabold">{t('competicion_editar')}</h1>
        </div>
        <SportLabel sport={competition.sports} />
      </header>
      <section className="deporteen-surface">
        <CompetitionEditForm
          playerId={playerId}
          competitionId={competitionId}
          initial={{
            name: competition.name,
            sportId: competition.sport_id,
            clubName: club?.name ?? '',
            teamName: team?.name ?? '',
          }}
        />
      </section>
    </div>
  );
}
