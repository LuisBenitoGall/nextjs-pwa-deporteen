import { redirect } from 'next/navigation';
import { createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { loadLiveMatchInitialData } from '@/lib/matches/loadLiveMatchInitialData';
import { tServer } from '@/i18n/server';
import PageLoadError from '@/components/PageLoadError';
import LiveMatchView from './LiveMatchView';

type PageParams = { id: string };

export default async function LiveMatchPage({
  params,
  searchParams,
}: {
  params: Promise<PageParams>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id: matchId } = await params;
  const { edit } = await searchParams;

  const supabase = await createSupabaseServerClientReadOnly();
  const { user } = await getServerUser();

  if (!user) {
    const next = `/matches/${matchId}/live${edit === 'details' ? '?edit=details' : ''}`;
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const loaded = await loadLiveMatchInitialData(supabase, user.id, matchId);

  if (!loaded.ok) {
    if (loaded.reason === 'forbidden') {
      redirect('/dashboard');
    }
    if (loaded.reason === 'not_found') {
      return (
        <PageLoadError
          titleKey="no_encontrado"
          backHref="/dashboard"
          backLabelKey="mi_panel_volver"
        />
      );
    }
    const { data: me } = await supabase.from('users').select('locale').eq('id', user.id).maybeSingle();
    const { t } = await tServer(me?.locale || undefined);
    return (
      <PageLoadError
        message={loaded.message || t('error_carga_generica') || 'No se pudo cargar el partido.'}
        backHref="/dashboard"
        backLabelKey="mi_panel_volver"
      />
    );
  }

  return <LiveMatchView matchId={matchId} initial={loaded.data} openDetails={edit === 'details'} />;
}
