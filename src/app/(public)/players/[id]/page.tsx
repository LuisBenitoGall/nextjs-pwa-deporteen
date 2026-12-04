// src/app/players/[id]/page.tsx
import Image from 'next/image';
import { CalendarRange, ChevronLeft, ChevronRight, Images, Plus, UserRound } from 'lucide-react';
import SportLabel from '@/components/SportLabel';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { createSupabaseServerClient, createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { intlLocaleTag } from '@/i18n/config';
import { tServer } from '@/i18n/server';
import { LIMITS } from '@/config/constants';
import { isSubscriptionActive } from '@/lib/subscriptions/shared';

//Components
import ConfirmDeleteButton from '@/components/ConfirmDeleteButton';
import EditPlayerNameModal from '@/components/EditPlayerNameModal';
import TitleH1 from '@/components/TitleH1';
import ActionResultBanner from '@/components/ActionResultBanner';

type PageParams = { id: string };

export default async function PlayerDetailPage({
    params,
}: {
    params: Promise<PageParams>; // ← en Next 15, params es Promise
}) {
    const { id } = await params;
    const supabase = await createSupabaseServerClientReadOnly();

    // Sesión segura en servidor
    const { user } = await getServerUser();
    if (!user) redirect('/login');

    const now = new Date();
    const y = now.getFullYear();
    const aug1 = new Date(y, 7, 1); // 1 agosto
    const startYear = now >= aug1 ? y : y - 1;
    const endYear = startYear + 1;

    const [meResult, playerResult, seasonResult] = await Promise.all([
        supabase.from('users').select('locale, status').eq('id', user.id).maybeSingle(),
        supabase
            .from('players')
            .select('id, full_name, created_at, user_id')
            .eq('id', id)
            .eq('user_id', user.id)
            .maybeSingle(),
        supabase
            .from('seasons')
            .select('id, year_start, year_end')
            .eq('year_start', startYear)
            .eq('year_end', endYear)
            .maybeSingle(),
    ]);

    const me = meResult.data;
    const { t, locale: appLocale } = await tServer(me?.locale || undefined);
    const intlLocale = intlLocaleTag(appLocale);

    const player = playerResult.data;
    const pErr = playerResult.error;

    const canUseNextImage = (u: string | null | undefined) =>
    !!u && (/^https?:\/\//i.test(u) || u.startsWith('/'));

    if (pErr) {
        // Estado de error amable
        return (
            <div className="max-w-xl mx-auto">
                <TitleH1>{t('deportista')}</TitleH1>
                <div className="mt-4 rounded-xl border p-4 bg-red-50 text-red-800">
                    {t('player_error_cargar') ?? 'No se pudo cargar el deportista.'}
                </div>
                <div className="mt-4">
                    <Link href="/dashboard" className="text-green-700 underline">{t('volver_panel')}</Link>
                </div>
            </div>
        );
    }
    if (!player) notFound();

    const currentSeason = seasonResult.data;
    const currentSeasonId = currentSeason?.id ?? null;

    //Límite competiciones
    const MAX_COMP = LIMITS.COMPETITION_NUM_MAX_BY_SEASON;

    const competitionsQuery = currentSeasonId
        ? supabase
            .from('competitions')
            .select(`
            id, name, created_at,
            sport:sports(name, slug),
            club:clubs(name),
            team:teams(name)
          `)
            .eq('player_id', player.id)
            .eq('season_id', currentSeasonId)
            .order('created_at', { ascending: false })
            .limit(MAX_COMP)
        : Promise.resolve({ data: [] as any[] });

    const psCurrentQuery = currentSeasonId
        ? supabase
            .from('player_seasons')
            .select('avatar, season_id')
            .eq('player_id', player.id)
            .eq('season_id', currentSeasonId)
            .maybeSingle()
        : Promise.resolve({ data: null as any });

    const seasonsAllQuery = supabase
        .from('player_seasons')
        .select(`
      season_id,
      created_at,
      s:seasons(year_start, year_end)
    `)
        .eq('player_id', player.id)
        .order('created_at', { ascending: false });

    const [psCurrentResult, competitionsResult, seasonsAllResult] = await Promise.all([
        psCurrentQuery,
        competitionsQuery,
        seasonsAllQuery,
    ]);

    const avatarUrl = psCurrentResult.data?.avatar || null;
    const competitions = competitionsResult.data ?? [];
    
    const compCount = competitions.length;
    const reachedMax = compCount >= MAX_COMP;

    const seasonsAll = seasonsAllResult.data;

    // Temporadas anteriores = todas menos la vigente
    const previousSeasons = (seasonsAll || []).filter(s => s.season_id !== currentSeasonId);

    // Utils
    function formatDate(d: string | Date | null | undefined, locale: string) {
        if (!d) return '—';
        const date = typeof d === 'string' ? new Date(d) : d;
        return new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
    }
    const seasonLabel = (row: any) =>
    row?.s ? `${row.s.year_start}-${row.s.year_end}` : String(row?.season_id ?? '—');

    // Conteo de partidos por competición en la temporada vigente
    const matchesCountByComp = new Map<string, number>();

    if (currentSeasonId && competitions.length > 0) {
        const compIds = competitions.map((c: any) => c.id);

        const { data: matchesData, error: matchesErr } = await supabase
        .from('matches') // ajusta si tu tabla se llama distinto
        .select('competition_id')        .eq('player_id', player.id)
        .eq('season_id', currentSeasonId)
        .in('competition_id', compIds);

        if (!matchesErr && Array.isArray(matchesData)) {
            for (const m of matchesData as Array<{ competition_id: string }>) {
                const k = m.competition_id;
                matchesCountByComp.set(k, (matchesCountByComp.get(k) || 0) + 1);
            }
        }
    }

    // --- Server Action: borrar competición de esta temporada ---
    async function deleteCompetitionAction(bound: { compId: string; playerId: string; seasonId: string | null }) {
        'use server';
        const { compId, playerId } = bound || {};
        if (!compId || !playerId) {
            redirect(playerId ? `/players/${playerId}?actionError=delete_competition` : '/dashboard?actionError=delete_competition');
        }

        const supabase = await createSupabaseServerClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) redirect('/login');

        // 0) Verificación: la competición es del usuario actual
        const { data: owns, error: ownsErr } = await supabase
            .from('competitions')
            .select('id, player_id, p:players(user_id)')
            .eq('id', compId)
            .maybeSingle();

        if (ownsErr || !owns || (owns as any)?.p?.user_id !== user.id || owns.player_id !== playerId) {
            console.error('deleteCompetitionAction: ownership check failed', ownsErr, owns);
            redirect(`/players/${playerId}?actionError=delete_competition`);
        }

        // 1) Admin client (service role) para bypass RLS
        const { getSupabaseAdmin } = await import('@/lib/supabase/admin');
        const { deleteMatchMediaForMatches } = await import('@/lib/matchMedia/cleanup');
        const admin = getSupabaseAdmin();

        const { data: matchRows } = await admin
            .from('matches')
            .select('id')
            .eq('competition_id', compId);
        const matchIds = (matchRows ?? []).map((m) => m.id as string);
        if (matchIds.length) {
            await deleteMatchMediaForMatches(admin, user.id, matchIds);
        }

        // 2) Borrar dependientes primero (matches)
        const { error: delMatchesErr } = await admin
            .from('matches')
            .delete()
            .eq('competition_id', compId);
            // .eq('player_id', playerId) // opcional si tu esquema lo tiene siempre

        if (delMatchesErr) {
            console.error('deleteCompetitionAction: matches delete', delMatchesErr);
            // seguimos; puede no haber partidos
        }

        // 3) Borrar la competición
        const { data: deleted, error: delCompErr } = await admin
            .from('competitions')
            .delete()
            .eq('id', compId)
            .select('id')
            .maybeSingle();

        if (delCompErr || !deleted?.id) {
            console.error('deleteCompetitionAction: competition delete', delCompErr);
            redirect(`/players/${playerId}?actionError=delete_competition`);
        }

        redirect(`/players/${playerId}?actionOk=delete_competition`);
    }

    // --- Estado de suscripción del usuario ---
    const { data: subs } = await supabase
    .from('subscriptions')
    .select('current_period_end, status')
    .eq('user_id', user.id)
    .order('current_period_end', { ascending: false });

    const latestSub = subs?.[0];
    const isActiveSubscription = isSubscriptionActive(latestSub);

    const sports = [...new Set<string>(competitions.flatMap(c => c.sport?.name ? [c.sport.name] : []))];
    const singleSport = sports.length === 1 ? competitions.find(c => c.sport?.name === sports[0])?.sport : null;

    return (
        <div className="space-y-5">
            <ActionResultBanner />
            <nav className="flex flex-wrap items-center justify-between gap-x-4 text-sm font-bold text-green-950">
                <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 hover:bg-green-50">
                    <ChevronLeft size={18} aria-hidden="true" />
                    {t('mi_panel_volver')}
                </Link>
                <Link href="/account" className="inline-flex min-h-11 items-center rounded-lg px-2 hover:bg-green-50">
                    {t('cuenta_mi_volver')}
                </Link>
            </nav>

            <header className="flex items-center gap-4">
                <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-green-100 text-green-900 sm:size-16">
                    {canUseNextImage(avatarUrl) ? (
                        <Image src={avatarUrl!} alt="" width={64} height={64} unoptimized className="size-full object-cover" />
                    ) : (
                        <UserRound size={26} aria-hidden="true" />
                    )}
                </div>
                <div className="min-w-0">
                    <h1 className="break-words text-3xl font-extrabold tracking-tight text-green-950 sm:text-4xl">{player.full_name}</h1>
                    {sports.length > 1 && <p className="break-words text-sm text-green-950/75">{sports.join(' · ')}</p>}
                </div>
            </header>

            <section className="flex items-center justify-between gap-4 rounded-3xl bg-green-950 p-5 text-white sm:p-6">
                <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-green-100">{t('temporada_actual')}</p>
                    <h2 className="break-words text-2xl font-extrabold tabular-nums">
                        {currentSeason ? `${currentSeason.year_start} – ${currentSeason.year_end}` : t('temporada_no_definida')}
                    </h2>
                    <p className="text-sm text-green-100">
                        {t('fecha_alta')}: {formatDate(player.created_at, intlLocale)}
                    </p>
                </div>
                <SportLabel sport={singleSport} />
            </section>

            {isActiveSubscription && (
                <Link href={`/players/${player.id}/matches/new`} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-800 px-5 font-bold text-white hover:bg-green-950">
                    <Plus size={19} aria-hidden="true" />
                    {t('partido_nuevo')}
                </Link>
            )}

            <div className="flex flex-wrap gap-2">
                <EditPlayerNameModal playerId={player.id} currentName={player.full_name} buttonLabel={t('editar')} />
                <Link href={`/players/${player.id}/media`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-green-950/15 bg-white px-3 text-sm font-semibold text-green-950 hover:bg-green-50">
                    <Images size={18} aria-hidden="true" />
                    {t('multimedia')}
                </Link>
            </div>

            {/* Competiciones actuales */}
            <section className="mt-8 deporteen-surface">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="text-lg font-semibold">
                        {t('competiciones')}.{' '}
                        <span className="text-gray-500 ml-3 align-baseline">
                            {t('temporada')}{' '}
                            <b>{currentSeason ? `${currentSeason.year_start}-${currentSeason.year_end}` : `${startYear}-${endYear}`}</b>
                        </span>

                        {/* Contador competiciones */}
                        <span className="ml-3 inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                            {compCount}/{MAX_COMP}
                        </span>
                    </h2>

                    {/* CTA: Nueva competición (bloquear si no hay suscripción activa) */}
                    {currentSeasonId ? (
                        isActiveSubscription ? (
                            !reachedMax ? (
                            <Link
                                href={`/players/${player.id}/competitions/new?season=${currentSeasonId}`}
                                className="self-start sm:self-auto inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                                </svg>
                                <span className="whitespace-nowrap">{t('competicion_nueva') || 'Nueva competición'}</span>
                            </Link>
                            ) : (
                            <button
                                type="button"
                                disabled
                                aria-disabled="true"
                                title={t('limite_competiciones_alcanzado') || 'Has alcanzado el límite de competiciones para esta temporada'}
                                className="self-start sm:self-auto inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-100 px-3 py-2 text-sm font-medium text-gray-400 cursor-not-allowed"
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                                </svg>
                                <span className="whitespace-nowrap">{t('competicion_nueva') || 'Nueva competición'}</span>
                            </button>
                            )
                        ) : (
                            <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            title={t('suscripcion_necesaria_para_crear') || 'Necesitas una suscripción activa para crear competiciones'}
                            className="self-start sm:self-auto inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-100 px-3 py-2 text-sm font-medium text-gray-400 cursor-not-allowed"
                            >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                            </svg>
                            <span className="whitespace-nowrap">{t('competicion_nueva') || 'Nueva competición'}</span>
                            </button>
                        )
                    ) : null}
                </div>

                {currentSeasonId && !isActiveSubscription && (
                    <div
                        className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                        role="status"
                    >
                        <p>
                            {t('competicion_aviso_suscripcion_inactiva') ||
                                t('suscripcion_necesaria_para_crear') ||
                                'Necesitas una suscripción activa para crear competiciones.'}
                        </p>
                        <Link
                            href="/billing/renew"
                            className="mt-2 inline-block font-semibold text-green-700 underline hover:text-green-800"
                        >
                            {t('renovar') || 'Renovar'}
                        </Link>
                    </div>
                )}

                {currentSeasonId && isActiveSubscription && reachedMax && (
                    <div
                        className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                        role="status"
                    >
                        {t('competicion_aviso_limite_alcanzado', { max: String(MAX_COMP) }) ||
                            t('limite_competiciones_alcanzado') ||
                            'Has alcanzado el límite de competiciones para esta temporada.'}
                    </div>
                )}

                {competitions.length === 0 ? (
                    <p className="mt-4 text-sm text-gray-600">{t('sin_competiciones_actuales')}</p>
                ) : (
                    <ul className="mt-4 grid gap-3 lg:grid-cols-2">
                        {competitions.map(c => {
                            const competitionUrl = `/players/${player.id}/competitions/${c.id}`;
                            const context = [c.club?.name, c.team?.name].filter(Boolean).join(' · ');
                            return (
                                <li key={c.id} className="min-w-0 rounded-2xl border border-green-950/10 bg-white">
                                    <Link href={`${competitionUrl}/matches`} className="flex min-h-16 items-center gap-3 rounded-t-2xl p-3 hover:bg-green-50">
                                        <div className="min-w-0 flex-1">
                                            <p className="break-words font-bold text-green-950">{c.name || t('no_definida')}</p>
                                            {context && <p className="break-words text-sm text-gray-600">{context}</p>}
                                            <p className="text-xs font-medium text-green-900">{t('partidos')} · {matchesCountByComp.get(c.id) ?? 0}</p>
                                        </div>
                                        <SportLabel sport={c.sport} size={44} />
                                        <ChevronRight className="shrink-0 text-green-900" size={18} aria-hidden="true" />
                                    </Link>
                                    <div className="flex flex-wrap items-center gap-2 border-t border-green-950/10 px-3 py-2">
                                        {isActiveSubscription && (
                                            <Link href={`/players/${player.id}/matches/new?competition=${c.id}`} className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-green-50 px-3 text-sm font-semibold text-green-950 hover:bg-green-100">
                                                <Plus size={16} aria-hidden="true" />
                                                {t('partido')}
                                            </Link>
                                        )}
                                        {!c.team?.name && (
                                            <Link href={`${competitionUrl}/edit`} className="inline-flex min-h-11 items-center rounded-xl bg-amber-50 px-3 text-sm font-semibold text-amber-900 hover:bg-amber-100">
                                                {t('editar')}
                                            </Link>
                                        )}
                                        <ConfirmDeleteButton
                                            onConfirm={deleteCompetitionAction.bind(null, {
                                                compId: c.id,
                                                playerId: player.id,
                                                seasonId: currentSeasonId,
                                            })}
                                            ariaLabel={t('eliminar') || 'Eliminar'}
                                            confirmTitle={t('competicion_eliminar_confirmar') || 'Confirmar eliminación de competición'}
                                            confirmMessage={
                                                t('competicion_eliminar_confirmar_texto') ||
                                                'Confirma que deseas eliminar esta competición. Se eliminarán los datos asociados. Esta acción es irreversible.'
                                            }
                                            confirmCta={t('borrado_confirmar') || 'Confirmar borrado'}
                                            cancelCta={t('cancelar') || 'Cancelar'}
                                            className="ml-auto inline-flex size-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
                                        />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {/* Historial */}
            {previousSeasons.length > 0 && (
                <section className="mt-8 deporteen-surface">
                    <h2 className="text-base font-semibold text-gray-800">{t('historial') || 'Historial'}</h2>

                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                        {previousSeasons.map(row => (
                            <li key={row.season_id}>
                                <Link
                                    href={`/players/${player.id}/season/${row.season_id}`}
                                    className="flex min-h-16 items-center gap-3 rounded-2xl border border-green-950/10 bg-white p-3 hover:bg-green-50"
                                >
                                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-green-100 text-green-900">
                                        <CalendarRange size={19} aria-hidden="true" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block break-words font-bold tabular-nums text-green-950">{seasonLabel(row)}</span>
                                        <span className="block text-sm text-gray-600">{t('ver_partidos')}</span>
                                    </span>
                                    <ChevronRight size={18} className="shrink-0 text-green-800" aria-hidden="true" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
