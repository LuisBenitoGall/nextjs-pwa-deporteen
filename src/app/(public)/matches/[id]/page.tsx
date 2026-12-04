import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowDownRight, ArrowUpRight, Equal } from 'lucide-react';
import PageLoadError from '@/components/PageLoadError';
import { intlLocaleTag } from '@/i18n/config';
import { tServer } from '@/i18n/server';
import { loadLiveMatchInitialData } from '@/lib/matches/loadLiveMatchInitialData';
import { getSportIconPath } from '@/lib/sports';
import { resolveSportStatFieldLabel } from '@/lib/sports/statFieldLabel';
import { createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';

const outcomeStyles = {
    win: { label: 'partido_victoria', Icon: ArrowUpRight, color: 'bg-green-100 text-green-950' },
    loss: { label: 'partido_derrota', Icon: ArrowDownRight, color: 'bg-rose-100 text-rose-950' },
    draw: { label: 'partido_empate', Icon: Equal, color: 'bg-amber-100 text-amber-950' },
};

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const matchHref = '/matches/' + id;
    const { user } = await getServerUser();
    if (!user) redirect('/login?next=' + encodeURIComponent(matchHref));

    const supabase = await createSupabaseServerClientReadOnly();
    const [loaded, { data: profile }] = await Promise.all([
        loadLiveMatchInitialData(supabase, user.id, id),
        supabase.from('users').select('locale').eq('id', user.id).maybeSingle(),
    ]);
    if (!loaded.ok) {
        if (loaded.reason === 'forbidden') redirect('/dashboard');
        return <PageLoadError titleKey={loaded.reason === 'not_found' ? 'no_encontrado' : undefined} message={loaded.message} backHref="/dashboard" backLabelKey="mi_panel_volver" />;
    }

    const { t, locale } = await tServer(profile?.locale || undefined);
    const { match, competition, sport, myTeam } = loaded.data;
    const icon = getSportIconPath(sport?.name || undefined);
    const ownTeam = myTeam?.name || t('equipo');
    const rival = match.rival_team_name || t('equipo_rival');
    const [localTeam, visitingTeam] = match.is_home ? [ownTeam, rival] : [rival, ownTeam];
    const [localScore, visitingScore] = match.is_home ? [match.my_score, match.rival_score] : [match.rival_score, match.my_score];
    const { my_score: ownScore, rival_score: rivalScore } = match;
    const outcome = ownScore === null || rivalScore === null
        ? null
        : outcomeStyles[ownScore > rivalScore ? 'win' : ownScore < rivalScore ? 'loss' : 'draw'];
    const statistics = Object.entries(match.stats ?? {}).filter(([, value]) =>
        typeof value === 'number' || typeof value === 'string',
    );
    const context = [
        competition?.name,
        new Intl.DateTimeFormat(intlLocaleTag(locale), { dateStyle: 'medium' }).format(new Date(match.date_at)),
        match.place,
    ].filter(Boolean).join(' · ');
    const history = match.competition_id
        ? '/players/' + match.player_id + '/competitions/' + match.competition_id + '/matches'
        : '/dashboard#partidos-recientes';

    return (
        <article className="space-y-5">
            <Link href={history} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 font-semibold text-green-950">
                <span aria-hidden="true">‹</span> {t(match.competition_id ? 'competicion_volver' : 'mi_panel_volver')}
            </Link>
            <header className="rounded-3xl bg-green-950 p-5 text-white sm:p-7">
                <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-sm text-green-100">{context}</p>
                        <h1 className="mt-1 break-words text-2xl font-extrabold">{localTeam} – {visitingTeam}</h1>
                    </div>
                    {icon && <Image src={icon} width={52} height={52} alt={sport?.name || ''} className="size-13 shrink-0 rounded-xl bg-white p-1 object-contain" />}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-5">
                    <p className="text-4xl font-extrabold tabular-nums" aria-label={t('marcador') + ': ' + (localScore ?? '—') + ' – ' + (visitingScore ?? '—')}>
                        {localScore ?? '—'} <span aria-hidden="true">–</span> {visitingScore ?? '—'}
                    </p>
                    {outcome && (
                        <span className={'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ' + outcome.color}>
                            <outcome.Icon aria-hidden="true" className="size-4" />
                            {t(outcome.label)}
                        </span>
                    )}
                </div>
            </header>
            {statistics.length > 0 && (
                <section className="rounded-2xl border border-green-950/10 bg-white p-4">
                    <h2 className="mb-3 text-lg font-bold text-green-950">{t('estadisticas_individuales')}</h2>
                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {statistics.map(([key, value]) => (
                            <div key={key} className="min-w-0 rounded-xl bg-green-50 p-3">
                                <dt className="break-words text-sm text-green-950">{resolveSportStatFieldLabel(key, undefined, t)}</dt>
                                <dd className="break-words text-xl font-bold text-green-950">{String(value)}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            )}
            {match.notes && (
                <section className="rounded-2xl border border-green-950/10 bg-white p-4">
                    <h2 className="mb-2 text-lg font-bold text-green-950">{t('observaciones')}</h2>
                    <p className="whitespace-pre-wrap break-words text-gray-800">{match.notes}</p>
                </section>
            )}
            <div className="grid grid-cols-2 gap-3">
                <Link href={matchHref + '/gallery'} className="flex min-h-12 items-center justify-center rounded-xl border border-green-800/30 bg-white px-3 text-center font-semibold text-green-950">{t('galeria')}</Link>
                <Link href={matchHref + '/live'} className="flex min-h-12 items-center justify-center rounded-xl bg-green-800 px-3 text-center font-semibold text-white">{t('editar')}</Link>
            </div>
        </article>
    );
}
