import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight, Plus, UserRound } from 'lucide-react';
import { redirect } from 'next/navigation';
import { createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { intlLocaleTag } from '@/i18n/config';
import { tServer } from '@/i18n/server';
import { getSeatStatus } from '@/lib/seats';
import { isSubscriptionActive } from '@/lib/subscriptions/shared';
import { getSubscriptionExpiryNotice } from '@/lib/subscriptions/expiry-notices';

//Components
import MatchListItem from '@/components/MatchListItem';
import SubscriptionExpiryBanner from '@/components/SubscriptionExpiryBanner';

type Player = {
    id: string;
    full_name: string;
    created_at: string;
    avatar_url: string | null;
};

const canUseNextImage = (u: string | null | undefined) =>
    !!u && (/^https?:\/\//i.test(u) || u.startsWith('/'));

export default async function DashboardPage() {
    const supabase = await createSupabaseServerClientReadOnly();

    // Sesión desde el servidor (cookies)
    const { user } = await getServerUser();
    if (!user) redirect('/login');
    const userId = user.id;

    const now = new Date();
    const y = now.getFullYear();
    const aug1 = new Date(y, 7, 1); // 1 agosto
    const startYear = now >= aug1 ? y : y - 1;
    const endYear = startYear + 1;

    const [seatStatus, meResult, subsResult, playersResult, seasonResult] = await Promise.all([
        getSeatStatus(userId),
        supabase.from('users').select('locale, status').eq('id', userId).maybeSingle(),
        supabase
            .from('subscriptions')
            .select('current_period_end, status')
            .eq('user_id', userId)
            .order('current_period_end', { ascending: false }),
        supabase
            .from('players')
            .select('id, full_name, created_at')
            .eq('user_id', userId)
            .eq('status', true)
            .order('created_at', { ascending: false }),
        supabase
            .from('seasons')
            .select('id, year_start, year_end')
            .eq('year_start', startYear)
            .eq('year_end', endYear)
            .maybeSingle(),
    ]);

    const pendingPlayers = seatStatus.remaining;
    const canAddPlayers = pendingPlayers > 0;
    const me = meResult.data;
    if (me && me.status === false) redirect('/logout');

    const { t, locale: appLocale } = await tServer(me?.locale || undefined);
    const intlLocale = intlLocaleTag(appLocale);

    const subs = subsResult.data;
    const hasAnySubscription = !!subs && subs.length > 0;
    const latest = subs?.[0];
    const subscribed = isSubscriptionActive(latest);
    const expiryNotice = getSubscriptionExpiryNotice(subs ?? []);

    // getSeatStatus ya usa seats_remaining; no repetir el RPC
    const seatsErrMsg: string | null = null;

    const playersRaw = playersResult.data;
    const playersErr = playersResult.error;
    const currentSeasonId = seasonResult.data?.id ?? null;

    const activePlayers = playersErr ? [] : playersRaw ?? [];
    const ids = activePlayers.map(player => player.id);
    const [avatars, recent] = await Promise.all([
        ids.length && currentSeasonId
            ? supabase
                .from('player_seasons')
                .select('player_id, avatar')
                .in('player_id', ids)
                .eq('season_id', currentSeasonId)
            : null,
        ids.length
            ? supabase
                .from('matches')
                .select('id, player_id, date_at, is_home, rival_team_name, my_score, rival_score, competitions(name), sports(slug, name)')
                .in('player_id', ids)
                .order('date_at', { ascending: false })
                .order('id', { ascending: false })
                .limit(5)
            : null,
    ]);
    const avatarByPlayer = new Map<string, string | null>();
    for (const row of avatars?.error ? [] : avatars?.data ?? []) {
        if (!avatarByPlayer.has(row.player_id)) {
            avatarByPlayer.set(row.player_id, row.avatar || null);
        }
    }

    const players: Player[] = activePlayers.map(player => ({
        ...player,
        avatar_url: avatarByPlayer.get(player.id) ?? null,
    }));

    // UI states calculados
    const showSubscribeBanner = !hasAnySubscription; // Solo si no existe ninguna
    //const canAddPlayers = seatsRemaining === null ? false : seatsRemaining > 0;

    const dateFormatter = new Intl.DateTimeFormat(intlLocale, { year: 'numeric', month: '2-digit', day: '2-digit' });
    function formatDate(d: string | Date | null | undefined) {
        if (!d) return '—';
        const date = typeof d === 'string' ? new Date(d) : d;
        try {
            return dateFormatter.format(date);
        } catch {
            return '—';
        }
    }

    const playerNames = new Map(players.map(player => [player.id, player.full_name]));

    return (
        <div className="space-y-5">
            <h1 className="text-3xl font-extrabold tracking-tight text-green-950 sm:text-4xl">{t('mi_panel')}</h1>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-green-950 p-5 text-white sm:p-6">
                <div>
                    <p className="text-sm font-medium text-green-100">{t('temporada_actual')}</p>
                    <p className="text-2xl font-extrabold tabular-nums">{startYear} – {endYear}</p>
                </div>
            </div>
            {subscribed && players.length > 0 && (
                <Link href="/matches/new" className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-green-800 px-5 font-bold text-white hover:bg-green-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800">
                    + {t('partido_nuevo')}
                </Link>
            )}
            {expiryNotice && subscribed && (
                <SubscriptionExpiryBanner
                    title={t('suscripcion_aviso_caducidad_titulo')}
                    body={t('suscripcion_aviso_caducidad_cuerpo', {
                        DAYS: String(expiryNotice.daysLeft),
                        DATE: formatDate(expiryNotice.end.toISOString()),
                    })}
                    renewLabel={t('renovar_ahora')}
                    urgency={expiryNotice.urgency}
                />
            )}

            {/*Banner nuevo jugador*/}
            {/*<CodeRedeemBanner />*/}

            {/* Banner solo si el usuario jamás ha tenido suscripciones */}
            {showSubscribeBanner && (
                <div className="mb-8 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
                    <h3 className="font-bold">{t('suscribete')}</h3>
                    <p className="text-sm">{t('dashboard_suscribete_texto')}</p>
                    <div className="mt-3 text-center">
                        <Link href="/subscription" className="inline-block rounded-lg bg-green-600 px-4 py-2 text-white hover:bg-green-700">
                            {t('suscribirme')}
                        </Link>
                    </div>
                </div>
            )}

            {/* Estado de error para seats */}
            {seatsErrMsg && (
                <div className="mb-4 rounded-2xl border border-red-300 bg-red-50 p-3 text-red-800 text-sm">
                    {seatsErrMsg}
                </div>
            )}

            {/* Contenido del panel: info deportiva */}
            <section id="deportistas" className="scroll-mt-32 rounded-3xl border border-green-950/10 bg-white p-4 shadow-sm sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-extrabold text-green-950">{t('deportistas_mis')}</h2>
                    {canAddPlayers && (
                    <Link
                        href="/players/new"
                        className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-2 py-1 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                        </svg>
                        <span>{t('deportista_agregar') || 'Añadir deportista'}</span>
                    </Link>
                    )}
                </div>

                <div className="mt-4">
                    {(!players || players.length === 0) && (
                    <p className="text-sm text-gray-500">{t('sin_deportistas')}</p>
                    )}

                    {canAddPlayers && (!players || players.length === 0) && (
                    <div className="mt-3">
                        <Link
                            href="/players/new"
                            className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                        >
                            {t('deportista_agregar') || 'Añadir deportista'}
                        </Link>
                    </div>
                    )}

                    {pendingPlayers > 0 && (
                    <p className="text-gray-700">
                        {t('tienes')} <span className="font-semibold text-gray-900">{pendingPlayers}</span>{' '}
                        {pendingPlayers === 1 ? t('deportista_pendiente') : t('deportistas_pendientes')} {t('pendientes_alta')}.
                    </p>
                    )}

                    {pendingPlayers === 0 && hasAnySubscription && (
                    <div className="mb-4 rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-yellow-900">
                        <p className="text-sm font-medium">
                            {t('limite_deportistas_alcanzado_dashboard') ?? 'Has alcanzado el límite de deportistas de tu suscripción. Amplía tu suscripción para agregar más'}
                        </p>
                        <Link 
                            href="/subscription" 
                            className="mt-2 inline-block text-sm font-medium text-yellow-800 underline hover:text-yellow-900"
                        >
                            {t('ampliar_suscripcion') ?? 'Ampliar suscripción'}
                        </Link>
                    </div>
                    )}

                    {pendingPlayers === 0 && !hasAnySubscription && (
                    <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                        <p className="text-sm">{t('dashboard_suscribete_texto')}</p>
                        <Link
                            href="/subscription"
                            className="mt-2 inline-block text-sm font-medium underline"
                        >
                            {t('suscribirme')}
                        </Link>
                    </div>
                    )}

                    {players && players.length > 0 && (
                        <ul className="grid gap-3 md:grid-cols-2">
                            {players.map(p => (
                                <li key={p.id} className="flex min-w-0 flex-wrap items-center rounded-2xl border border-green-950/10 bg-white">
                                    <Link
                                        href={`/players/${p.id}`}
                                        className="flex min-h-16 min-w-36 flex-1 items-center gap-3 rounded-xl p-3 hover:bg-green-50"
                                    >
                                        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-green-100 text-green-900">
                                            {canUseNextImage(p.avatar_url) ? (
                                                <Image src={p.avatar_url!} alt="" width={44} height={44} unoptimized className="size-full object-cover" />
                                            ) : (
                                                <UserRound size={21} aria-hidden="true" />
                                            )}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block break-words font-bold text-green-950">{p.full_name}</span>
                                            <span className="block text-xs text-gray-600">{t('fecha_alta')}: {formatDate(p.created_at)}</span>
                                        </span>
                                        <ChevronRight size={18} className="shrink-0 text-green-800" aria-hidden="true" />
                                    </Link>

                                    {subscribed && (
                                        <Link
                                            href={`/players/${p.id}/matches/new`}
                                            aria-label={`${t('partido_nuevo')} · ${p.full_name}`}
                                            className="m-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-green-50 px-3 text-sm font-semibold text-green-950 hover:bg-green-100"
                                        >
                                            <Plus size={16} aria-hidden="true" />
                                            {t('partido_nuevo')}
                                        </Link>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </section>

            <section id="partidos-recientes" className="scroll-mt-32 space-y-3" aria-labelledby="recent-matches-title">
                <h2 id="recent-matches-title" className="text-xl font-extrabold text-green-950">{t('partidos_recientes')}</h2>
                {recent?.error ? (
                    <p className="rounded-2xl bg-white p-4 text-sm text-gray-700" role="status">{t('partidos_recientes_error')}</p>
                ) : recent?.data?.length ? (
                    <ul className="space-y-2">
                        {recent.data.map(match => (
                            <li key={match.id}>
                                <MatchListItem
                                    href={'/matches/' + match.id}
                                    title={match.rival_team_name || t('equipo_rival')}
                                    details={[formatDate(match.date_at), playerNames.get(match.player_id) || '', match.competitions?.name || '']}
                                    home={match.is_home === true}
                                    scores={[match.my_score, match.rival_score]}
                                    sport={match.sports}
                                />
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="rounded-2xl bg-white p-4 text-sm text-gray-700">{t('partidos_recientes_vacio')}</p>
                )}
            </section>

            {/* Aviso: tienes deportistas pero no hay suscripción activa */}
            {!subscribed && hasAnySubscription && (
                <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-6 text-amber-900 shadow-sm">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h3 className="font-semibold">{t('suscripcion_inactiva_titulo')}</h3>
                            <p className="text-sm mt-1">
                                {t('suscripcion_inactiva_texto')}
                            </p>
                        </div>
                        <Link
                            href="/subscription"
                            className="inline-flex items-center rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700 whitespace-nowrap"
                        >
                            {t('suscripcion_ampliar')}
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}
