import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { intlLocaleTag } from '@/i18n/config';
import { tServer } from '@/i18n/server';
import { getSeatStatus } from '@/lib/seats';
import { isSubscriptionActive } from '@/lib/subscriptions/shared';
import { getSubscriptionExpiryNotice } from '@/lib/subscriptions/expiry-notices';

//Components
import MatchListItem from '@/components/MatchListItem';
import { getSportIconPath } from '@/lib/sports';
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

    let players: Player[] = [];
    if (!playersErr && playersRaw && playersRaw.length) {
        const ids = playersRaw.map(p => p.id);
        const avatarByPlayer = new Map<string, string | null>();

        if (currentSeasonId) {
            const { data: psRows, error: psErr } = await supabase
            .from('player_seasons')
            .select('player_id, avatar')
            .in('player_id', ids)
            .eq('season_id', currentSeasonId);

            if (!psErr && psRows) {
                for (const row of psRows) {
                    if (!avatarByPlayer.has(row.player_id)) {
                        avatarByPlayer.set(row.player_id, row.avatar || null);
                    }
                }
            }
        }

        players = playersRaw.map(p => ({
            id: p.id,
            full_name: p.full_name,
            created_at: p.created_at,
            avatar_url: avatarByPlayer.get(p.id) ?? null,
        }));
    } else if (!playersRaw) {
        players = [];
    }

    // UI states calculados
    const showSubscribeBanner = !hasAnySubscription; // Solo si no existe ninguna
    //const canAddPlayers = seatsRemaining === null ? false : seatsRemaining > 0;

    // Util: formateo seguro en servidor (igual que en account)
    function formatDate(d: string | Date | null | undefined, locale: string) {
        if (!d) return '—';
        const date = typeof d === 'string' ? new Date(d) : d;
        try {
            return new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
        } catch {
            return '—';
        }
    }

    const recent = players.length
        ? await supabase
            .from('matches')
            .select('id, player_id, date_at, is_home, rival_team_name, my_score, rival_score, competitions(name), sports(slug, name)')
            .in('player_id', players.map(player => player.id))
            .order('date_at', { ascending: false })
            .order('id', { ascending: false })
            .limit(5)
        : null;
    const playerNames = new Map(players.map(player => [player.id, player.full_name]));

    return (
        <div className="space-y-5">
            <h1 className="text-3xl font-extrabold tracking-tight text-green-950 sm:text-4xl">{t('mi_panel')}</h1>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-green-950 p-5 text-white sm:p-6">
                <div>
                    <p className="text-sm font-medium text-green-100">{t('temporada_actual')}</p>
                    <p className="text-2xl font-extrabold tabular-nums">{startYear} – {endYear}</p>
                </div>
                {subscribed && players.length > 0 && (
                    <Link href="/matches/new" className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-green-100 px-5 font-bold text-green-950 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto">
                        + {t('partido_nuevo')}
                    </Link>
                )}
            </div>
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
                                    details={[formatDate(match.date_at, intlLocale), playerNames.get(match.player_id) || '', match.competitions?.name || '']}
                                    home={match.is_home === true}
                                    scores={[match.my_score, match.rival_score]}
                                    icon={getSportIconPath(match.sports?.slug || match.sports?.name || undefined)}
                                />
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="rounded-2xl bg-white p-4 text-sm text-gray-700">{t('partidos_recientes_vacio')}</p>
                )}
            </section>

            {expiryNotice && subscribed && (
                <SubscriptionExpiryBanner
                    title={t('suscripcion_aviso_caducidad_titulo')}
                    body={t('suscripcion_aviso_caducidad_cuerpo', {
                        DAYS: String(expiryNotice.daysLeft),
                        DATE: formatDate(expiryNotice.end.toISOString(), intlLocale),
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
                <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-gray-800">{t('deportistas_mis')}</h2>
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
                        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {players.map(p => (
                                <li key={p.id} className="rounded-2xl bg-green-50 border border-green-200 p-4 hover:shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className="h-12 w-12 overflow-hidden rounded-full bg-gray-100">
                                            {canUseNextImage(p.avatar_url) ? (
                                            <Image
                                                src={p.avatar_url!}
                                                alt={p.full_name}
                                                width={48}
                                                height={48}
                                                unoptimized
                                            />
                                            ) : (
                                            <div className="grid h-full w-full place-content-center text-gray-400">🏃</div>
                                            )}
                                        </div>
                                        <div>
                                            <p className="font-medium">{p.full_name}</p>
                                            <p className="text-xs text-gray-500">
                                            {t('fecha_alta')}: {formatDate(p.created_at, intlLocale)}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-4 flex items-center gap-2">
                                        {/* Ver perfil */}
                                        <Link
                                            href={`/players/${p.id}`}
                                            className="bg-white rounded-xl border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                        >
                                            {t('perfil_ver')}
                                        </Link>

                                        {/* Nuevo partido, con suscripción activa */}
                                        {subscribed && (
                                            <Link href={`/players/${p.id}/matches/new`} className="bg-white rounded-xl border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
                                                {t('partido_nuevo')}
                                            </Link>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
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
