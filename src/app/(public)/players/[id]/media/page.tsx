// src/app/players/[id]/media/page.tsx
import Image from 'next/image';
import { redirect, notFound } from 'next/navigation';
import { createSupabaseServerClient, createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { getDictionary, makeT } from '@/i18n/dictionary';
import TitleH1 from '@/components/TitleH1';
import PageBackLink from '@/components/PageBackLink';
import { UserRound } from 'lucide-react';
import AvatarUploadForm from './AvatarUploadForm';

type PageParams = { id: string };

async function clearAvatarAction(formData: FormData) {
    'use server';
    const playerId = String(formData.get('player_id') || '');
    const seasonId = String(formData.get('season_id') || '');
    if (!playerId || !seasonId) return;

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login');

    // Verificar pertenencia
    const { data: owns } = await supabase
        .from('players')
        .select('id')
        .eq('id', playerId)
        .eq('user_id', user.id)
        .maybeSingle();
    if (!owns) return;

    const { getSupabaseAdmin } = await import('@/lib/supabase/admin');
    const admin = getSupabaseAdmin();

    await admin
        .from('player_seasons')
        .update({ avatar: null })
        .eq('player_id', playerId)
        .eq('season_id', seasonId);

    redirect(`/players/${playerId}/media`);
}

function canUseNextImage(u: string | null | undefined) {
    return !!u && (/^https?:\/\//i.test(u) || u.startsWith('/'));
}

export default async function PlayerMediaPage({
    params,
}: {
    params: Promise<PageParams>;
}) {
    const { id } = await params;
    const supabase = await createSupabaseServerClientReadOnly();

    const { user } = await getServerUser();
    if (!user) redirect('/login');

    const { data: me } = await supabase
        .from('users')
        .select('locale')
        .eq('id', user.id)
        .maybeSingle();
    const { dict } = await getDictionary(me?.locale || undefined);
    const baseT = makeT(dict);
    const t = (key: string, vars?: Record<string, unknown>) => baseT(key, vars) ?? '';

    const { data: player, error: pErr } = await supabase
        .from('players')
        .select('id, full_name, user_id')
        .eq('id', id)
        .eq('user_id', user.id)
        .maybeSingle();

    if (pErr) {
        return (
            <div className="max-w-xl mx-auto">
                <PageBackLink href="/dashboard">{t('mi_panel_volver')}</PageBackLink>
                <TitleH1>{t('avatares')}</TitleH1>
                <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">{t('player_error_cargar')}</p>
            </div>
        );
    }
    if (!player) notFound();

    // Temporada vigente
    const now = new Date();
    const y = now.getFullYear();
    const aug1 = new Date(y, 7, 1);
    const startYear = now >= aug1 ? y : y - 1;
    const endYear = startYear + 1;

    const { data: currentSeason } = await supabase
        .from('seasons')
        .select('id, year_start, year_end')
        .eq('year_start', startYear)
        .eq('year_end', endYear)
        .maybeSingle();

    const currentSeasonId = currentSeason?.id ?? null;

    // Todas las player_seasons del jugador con join a seasons, desc
    const { data: allPlayerSeasons } = await supabase
        .from('player_seasons')
        .select('season_id, avatar, s:seasons(year_start, year_end)')
        .eq('player_id', player.id)
        .order('created_at', { ascending: false });

    const rows = allPlayerSeasons ?? [];

    const currentRow = rows.find(r => r.season_id === currentSeasonId) ?? null;
    const pastRows = rows.filter(r => r.season_id !== currentSeasonId);

    const seasonLabel = (row: any) =>
        row?.s ? `${row.s.year_start}-${row.s.year_end}` : String(row?.season_id ?? '—');

    return (
        <div className="mx-auto max-w-xl space-y-4">
            <PageBackLink href={`/players/${player.id}`}>{t('avatar_volver_deportista')}</PageBackLink>
            <header>
                <TitleH1 className="!mb-1 break-words">{t('avatares')}</TitleH1>
                <p className="break-words text-sm font-semibold text-gray-600">{player.full_name}</p>
            </header>

            {/* Temporada actual */}
            <section className="deporteen-surface">
                <h2 className="mb-1 flex flex-wrap items-baseline gap-x-2 font-bold text-green-950">
                    {t('temporada_actual')}
                    {currentSeason ? (
                        <>
                            {' '}
                            <span className="text-sm font-semibold tabular-nums text-gray-600">
                                {currentSeason.year_start}-{currentSeason.year_end}
                            </span>
                        </>
                    ) : null}
                </h2>
                <p className="mb-4 text-sm text-gray-600">{t('avatar_temporada')}</p>

                {currentSeasonId ? (
                    <AvatarUploadForm
                        playerId={player.id}
                        seasonId={currentSeasonId}
                        currentAvatarPath={currentRow?.avatar ?? null}
                    />
                ) : (
                    <p className="text-sm text-gray-500">{t('temporada_no_definida')}</p>
                )}
            </section>

            {/* Temporadas anteriores */}
            {pastRows.length > 0 && (
                <section className="deporteen-surface">
                    <h2 className="mb-3 font-bold text-green-950">{t('temporadas')}</h2>

                    <ul className="space-y-2">
                        {pastRows.map((row: any) => (
                            <li key={row.season_id} className="flex flex-wrap items-center gap-3 rounded-xl border border-green-950/10 p-2">
                                {/* Avatar */}
                                <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-green-50 text-green-900">
                                    {canUseNextImage(row.avatar) ? (
                                        <Image
                                            src={row.avatar}
                                            alt={t('avatar')}
                                            width={48}
                                            height={48}
                                            unoptimized
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <UserRound size={20} aria-hidden="true" />
                                    )}
                                </div>

                                {/* Etiqueta temporada */}
                                <span className="min-w-0 flex-1 break-words text-sm font-semibold tabular-nums text-green-950">
                                    {seasonLabel(row)}
                                </span>

                                {/* Eliminar (solo si hay avatar) */}
                                {row.avatar ? (
                                    <form action={clearAvatarAction}>
                                        <input type="hidden" name="player_id" value={player.id} />
                                        <input type="hidden" name="season_id" value={row.season_id} />
                                        <button
                                            type="submit"
                                            className="inline-flex min-h-11 items-center rounded-xl border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-900 hover:bg-rose-100"
                                        >
                                            {t('eliminar')}
                                        </button>
                                    </form>
                                ) : (
                                    <span className="text-xs text-gray-600">{t('avatar_sin')}</span>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
