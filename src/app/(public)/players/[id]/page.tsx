// src/app/players/[id]/page.tsx
import Image from 'next/image';
import { getSportIconPath } from '@/lib/sports';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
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
    const supabase = await createSupabaseServerClient();

    // Sesión segura en servidor
    const { data: { user } } = await supabase.auth.getUser();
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
            sport:sports(name),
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

    return (
        <div>
            <ActionResultBanner />
            <TitleH1>
                <span className="inline">{t('jugador')}</span>
                {' '}
                <i>{player.full_name}</i>
            </TitleH1>

            <div className="mb-6 flex gap-2">
                <Link href="/dashboard">
                    <button className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold px-3 py-2 rounded-lg shadow transition">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M15 18L9 12L15 6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        <span>{t('mi_panel_volver')}</span>
                    </button>
                </Link>

                <Link href="/account">
                    <button className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold px-3 py-2 rounded-lg shadow transition">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M15 18L9 12L15 6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        <span>{t('cuenta_mi_volver')}</span>
                    </button>
                </Link>
        
                {/* Nuevo partido */}
                {isActiveSubscription && (
                    <Link
                        href={`/players/${player.id}/matches/new`}
                        className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-sm text-white font-bold hover:bg-green-700"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                        </svg>
                        <span>{t('partido_nuevo')}</span>
                    </Link>
                )}
            </div>

            {/* Info del jugador */}
            <section className="mt-8 deporteen-surface">
                <div className="flex items-center gap-4">
                    <div className="h-16 w-16 overflow-hidden rounded-full bg-gray-100">
                        {canUseNextImage(avatarUrl) ? (
                            // remoto o estático servible por Next
                            <Image
                                src={avatarUrl!}
                                alt={player.full_name}
                                width={64}
                                height={64}
                                unoptimized // evita que intente pasar por el loader de dominio si ya es servible
                            />
                        ) : (
                            // no servible (local://, fsapi://, etc.) → placeholder
                            <div className="grid h-full w-full place-content-center text-2xl text-gray-400">
                                🏃
                            </div>
                        )}
                    </div>
          
                    <div className="min-w-0">
                        <p className="text-sm text-gray-500">
                            <span className="mr-1">{t('fecha_alta') || 'Fecha de alta'}:</span>
                            <span className="font-medium text-gray-900">
                                {formatDate(player.created_at, intlLocale)}
                            </span>
                        </p>
                        {currentSeasonId ? (
                            <p className="text-sm text-gray-500">
                                {t('temporada_actual')}:{' '}
                                <span className="font-medium text-gray-900">{`${startYear}-${endYear}`}</span>
                            </p>
                        ) : (
                            <p className="text-sm text-gray-900">{t('temporada_no_definida')}</p>
                        )}
                    </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                    {/* Editar datos de jugador */}
                    <EditPlayerNameModal playerId={player.id} currentName={player.full_name} buttonLabel={t('editar')} />
    
                    {/*<Link
                        href={`/players/${player.id}/edit`}
                        className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-2 py-1 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z" stroke="currentColor" strokeWidth="1.5"/><path d="M14.06 6.19l3.75 3.75" stroke="currentColor" strokeWidth="1.5"/></svg>
                        <span>{t('editar')}</span>
                    </Link>*/}

                    {/* Multimedia */}
                    <Link
                        href={`/players/${player.id}/media`}
                        className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-2 py-1 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"> <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.5"/> <circle cx="8" cy="10" r="2" stroke="currentColor" strokeWidth="1.5"/> <path d="M4.5 17l5-5 3 3 2-2 5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/> </svg>
                        {t('multimedia')}
                    </Link>
                </div>
            </section>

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

                {/* Contenedor con scroll horizontal en móvil, suave en desktop, inercia iOS */}
                <div
                className="mt-4"
                >
                    {competitions.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('sin_competiciones_actuales')}</p>
                    ) : (
                        <table role="table" className="deporteen-stacked-table w-full text-sm">
                            <thead role="rowgroup">
                                <tr role="row" className="text-left text-gray-500">
                                    {/* th pegajoso en móvil */}
                                    <th role="columnheader" scope="col" className="py-2 pr-4 sticky left-0 z-10 bg-white">{t('nombre') || 'Competición'}</th>
                                    <th role="columnheader" scope="col" className="py-2 pr-4">{t('deporte') || 'Deporte'}</th>
                                    <th role="columnheader" scope="col" className="py-2 pr-4">{t('club') || 'Club'}</th>
                                    <th role="columnheader" scope="col" className="py-2 pr-4">{t('equipo') || 'Equipo'}</th>
                                    <th role="columnheader" scope="col" className="py-2 text-center">{t('partidos') || 'Partidos'}</th>
                                    <th role="columnheader" scope="col" className="py-2 text-center">{t('acciones') || 'Acciones'}</th>
                                </tr>
                            </thead>

                            <tbody role="rowgroup">
                                {competitions.map((c: any) => (
                                    <tr role="row" key={c.id} className="border-t border-gray-100">
                                        {/* td pegajoso en móvil con leve sombra lateral para separar */}
                                        <td role="cell"
                                            className="py-3 pr-4"
                                        >
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('nombre')}</span>
                                            <div className="font-medium text-gray-900 break-words">
                                              {c.name || t('no_definida')}
                                            </div>
                                        </td>
                                        <td role="cell" className="py-3 pr-4">
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('deporte')}</span>{c?.sport?.name || '—'}</td>
                                        <td role="cell" className="py-3 pr-4">
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('club')}</span>{c?.club?.name || '—'}</td>
                                        <td role="cell" className="py-3 pr-4">
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('equipo')}</span>{c?.team?.name || '—'}</td>
                                        <td role="cell" className="py-3 pr-2 text-center tabular-nums">
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('partidos')}</span>
                                            {matchesCountByComp.get(c.id) ?? 0}
                                        </td>
                                        <td role="cell" className="py-3 pr-4">
                                            <div className="flex items-center justify-end gap-2 flex-wrap md:flex-nowrap">
                                                {/* Nuevo partido con competition en query */}
                                                {isActiveSubscription && (
                                                    <Link
                                                        href={`/players/${player.id}/matches/new?competition=${c.id}`}
                                                        className="inline-flex items-center rounded-xl border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap"
                                                    >
                                                        + {t('partido')}
                                                    </Link>
                                                )}

                                                {!c?.team?.name && (
                                                    <Link
                                                        href={`/players/${player.id}/competitions/${c.id}/edit`}
                                                        className="inline-flex items-center rounded-xl border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                                                    >
                                                        {t('editar') || 'Editar'}
                                                    </Link>
                                                )}

                                                {/* Ver partidos de esta competición */}
                                                <Link
                                                    href={`/players/${player.id}/competitions/${c.id}/matches`}
                                                    className="inline-flex items-center rounded-xl border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap"
                                                >
                                                    {t('partidos')}
                                                </Link>

                                                {/* Eliminar competición: mismo modal que “eliminar jugador” */}
                                                {/* Eliminar competición: icono de papelera rojo, con etiqueta accesible */}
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

                                                    className="inline-flex items-center rounded-xl bg-red-100 border border-red-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-red-50 whitespace-nowrap"
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </section>

            {/* Historial */}
            {previousSeasons.length > 0 && (
                <section className="mt-8 deporteen-surface">
                    <h2 className="text-base font-semibold text-gray-800">{t('historial') || 'Historial'}</h2>

                    <div className="mt-4 overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-500">
                                    <th className="py-2 pr-4">{t('temporada') || 'Temporada'}</th>
                                    <th className="py-2 pr-4 text-center">{t('acciones') || 'Acciones'}</th>
                                </tr>
                            </thead>
                            
                            <tbody>
                                {previousSeasons.map((row: any) => (
                                    <tr key={row.season_id} className="border-t border-gray-100">
                                        <td className="py-3 pr-4">
                                            <span className="font-medium text-gray-900">{seasonLabel(row)}</span>
                                        </td>
                                        <td className="py-3 pr-4 text-center">
                                            <Link
                                                href={`/players/${player.id}/season/${row.season_id}`}
                                                className="rounded-xl border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                            >
                                                {t('ver_partidos') || 'Ver partidos'}
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    );
}
