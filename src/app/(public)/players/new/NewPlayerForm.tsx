'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, ChangeEvent } from 'react';
import { supabase } from '@/lib/supabase/client';
import { LIMITS } from '@/config/constants';
import { useT } from '@/i18n/I18nProvider';
import { isSportActive } from '@/lib/sports';
import { uploadAvatar, validateImageFile } from '@/lib/uploadAvatar';
import { withAuthLockRetry } from '@/lib/supabase/authClientErrors';

import Input from '@/components/Input';
import Select from '@/components/Select';
import Submit from '@/components/Submit';
import TitleH1 from '@/components/TitleH1';
import PageBackLink from '@/components/PageBackLink';
import SportLabel from '@/components/SportLabel';

type Sport = { id: string; name: string; slug: string; active?: boolean | null };
type Category = { id: string; name: string; sport_id: string; gender?: 'masculino' | 'femenino' | 'mixto' | null };

type MembershipBlock = {
    sportId: string;
    competitionName: string;
    clubName: string;
    teamName: string;
    categoryId: string | null;
    avatarFile?: File | null;
    avatarPath?: string | null;
};

export default function NewPlayerForm({
    initialSeats,
    initialCode = '',
}: { initialSeats: number; initialCode?: string }) {
    const t = useT();
    const router = useRouter();
    const params = useSearchParams();

    const topRef = useRef<HTMLDivElement>(null);
    function scrollErrorToTop() {
        try { topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch {}
    }

    // Estado base
    const total = Math.max(1, parseInt(params.get('units') || '1', 10));
    const [created] = useState(0);
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [info, setInfo] = useState<string | null>(null);
    const [sports, setSports] = useState<Sport[]>([]);
    const [categoriesBySport, setCategoriesBySport] = useState<Record<string, Category[]>>({});
    const [blocks, setBlocks] = useState<MembershipBlock[]>([
        { sportId: '', competitionName: '', clubName: '', teamName: '', categoryId: null, avatarFile: null, avatarPath: null },
    ]);

    const [pendingCode, setPendingCode] = useState(initialCode);
    const [seatsRemaining, setSeatsRemaining] = useState<number | null>(initialSeats ?? null);
    const [seasonTitle, setSeasonTitle] = useState('');

    const MAX_BLOCKS = LIMITS.COMPETITION_NUM_MAX_BY_SEASON;
    const canAddMore = (n: number) => n < MAX_BLOCKS;

    async function refreshSeats(userId: string): Promise<number | null> {
        const { data, error } = await supabase.rpc('seats_remaining', { p_user_id: userId });
        if (error) return null;
        const n = typeof data === 'number' ? data : null;
        if (typeof n === 'number') {
        setSeatsRemaining(n);
        return n;
        }
        return null;
    }

    // Helpers
    function labelWithGender(c: Category) {
        switch (c.gender) {
        case 'masculino': return `${c.name} (Masculino)`;
        case 'femenino':  return `${c.name} (Femenino)`;
        case 'mixto':     return `${c.name} (Mixto)`;
        default:          return `${c.name} (Mixto)`;
        }
    }

    useEffect(() => {
        let mounted = true;
        (async () => {
        try {
            await withAuthLockRetry(async () => {
            const { data: sportsRaw, error: e1 } = await supabase
                .from('sports')
                .select('id, name, slug, active')
                .order('name', { ascending: true });
            if (!mounted) return;
            if (!e1) {
                setSports((sportsRaw || []).filter(isSportActive) as Sport[]);
            } else {
                setErr(e1.message);
            }

            const { data: cats, error: e2 } = await supabase
                .from('sport_categories')
                .select('id, name, gender, sport_id')
                .order('name', { ascending: true })
                .order('gender', { ascending: true });

            if (!mounted) return;
            if (!e2) {
                const group: Record<string, Category[]> = {};
                (cats || []).forEach((c: any) => {
                group[c.sport_id] = group[c.sport_id] || [];
                group[c.sport_id].push(c as Category);
                });
                setCategoriesBySport(group);
            } else {
                setErr(e2.message);
            }
            });
        } catch (e: unknown) {
            if (mounted) setErr(e instanceof Error ? e.message : String(e));
        }

        const code =
            initialCode ||
            (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('pending_access_code') : '') ||
            (typeof localStorage !== 'undefined' ? localStorage.getItem('pending_access_code') : '') ||
            '';
        if (code) setPendingCode(code);
        })();
        return () => { mounted = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Plazas ya validadas en servidor (page.tsx); refresco en cliente sin bloquear el formulario.
    useEffect(() => {
        let mounted = true;
        (async () => {
        try {
            await withAuthLockRetry(async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!mounted || !user) return;
            await refreshSeats(user.id);
            });
        } catch {
            /* initialSeats del SSR sigue siendo la verdad hasta el submit */
        }
        })();
        return () => { mounted = false; };
    }, []);

    useEffect(() => {
        const now = new Date();
        const y = now.getFullYear();
        const aug1 = new Date(y, 7, 1);
        const title = now >= aug1 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
        setSeasonTitle(title);
    }, []);

    const addBlock = () => {
        setErr(null);
        setInfo(null);
        setBlocks((b) => {
        if (b.length >= MAX_BLOCKS) {
            setErr(t('player_form_max_blocks', { n: String(MAX_BLOCKS) }) || `Máximo ${MAX_BLOCKS} participaciones por deportista.`);
            return b;
        }
        return [...b, { sportId: '', competitionName: '', clubName: '', teamName: '', categoryId: null, avatarFile: null, avatarPath: null }];
        });
    };
    const removeBlock = (idx: number) => setBlocks((b) => b.filter((_, i) => i !== idx));
    const setBlock = <K extends keyof MembershipBlock>(i: number, key: K, value: MembershipBlock[K]) => {
        setBlocks((prev) => {
        const copy = [...prev];
        copy[i] = { ...copy[i], [key]: value };
        return copy;
        });
    };

    async function saveAvatar(file: File, playerId: string, seasonId: string): Promise<string> {
        return uploadAvatar(file, playerId, seasonId);
    }

    // Submit ---------------------------------------------------------------
    const createOne = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validación
        if (!name.trim()) {
        setErr(t('player_form_name_required') || 'Introduce un nombre.');
        scrollErrorToTop();
        return;
        }
        if (blocks.length > MAX_BLOCKS) {
        setErr(t('player_form_max_blocks', { n: String(MAX_BLOCKS) }) || `Máximo ${MAX_BLOCKS} participaciones por deportista.`);
        scrollErrorToTop();
        return;
        }
        for (let i = 0; i < blocks.length; i++) {
        if (!blocks[i].sportId) {
            setErr(t('player_form_sport_required', { n: String(i + 1) }) || `Selecciona el deporte en el bloque ${i + 1}.`);
            scrollErrorToTop();
            return;
        }
        if (!blocks[i].competitionName || !blocks[i].competitionName.trim()) {
            setErr(t('player_form_competition_required', { n: String(i + 1) }) || `Introduce el nombre de la competición en el bloque ${i + 1}.`);
            scrollErrorToTop();
            return;
        }
        if (!blocks[i].teamName || !blocks[i].teamName.trim()) {
            setErr(t('player_form_team_required', { n: String(i + 1) }) || `Introduce el nombre del equipo en el bloque ${i + 1}.`);
            scrollErrorToTop();
            return;
        }
        if (!blocks[i].clubName || !blocks[i].clubName.trim()) {
            setErr(t('player_form_club_required', { n: String(i + 1) }) || `Introduce el nombre del club en el bloque ${i + 1}.`);
            scrollErrorToTop();
            return;
        }
        }

        const avatarFile = blocks[0]?.avatarFile;
        if (avatarFile) {
            try {
                validateImageFile(avatarFile);
            } catch (error) {
                setErr(t(error instanceof Error && error.message === 'avatar_max_size' ? 'avatar_max_size' : 'avatar_formato_invalido'));
                scrollErrorToTop();
                return;
            }
        }

        setErr(null);
        setInfo(null);
        setBusy(true);

        let playerId: string | null = null;

        try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('No autenticado.');

        // Refresco de plazas justo antes de guardar para evitar estados obsoletos.
        const liveSeats = await refreshSeats(user.id);
        const effectiveSeats = typeof liveSeats === 'number' ? liveSeats : seatsRemaining;

        // 0) Barrera seats solo si NO hay código
        if (!pendingCode && effectiveSeats !== null && effectiveSeats <= 0) {
            throw new Error(t('limite_deportistas_alcanzado') ?? 'Has alcanzado el límite de deportistas permitidos. Amplía tu suscripción para agregar más.');
        }

        // 1) Garantiza perfil
        {
            const { error: ensureErr } = await supabase.rpc('ensure_profile_server');
            if (ensureErr) throw new Error(`No se pudo garantizar el perfil de usuario: ${ensureErr.message}`);
        }

        const seasonRes = await fetch('/api/seasons/current', { cache: 'no-store' });
        const seasonJson = await seasonRes.json().catch(() => ({}));
        if (!seasonRes.ok) {
            throw new Error(seasonJson?.error || t('temporada_no_definida') || 'Temporada no disponible.');
        }
        const seasonId: string = seasonJson.seasonId;

        let codeToUse = pendingCode?.trim() || null;
        const membershipsPayload = blocks.map((b) => ({
            sport_id: b.sportId,
            competition_name: b.competitionName!.trim(),
            club_name: b.clubName.trim(),
            team_name: b.teamName.trim(),
            category_id: b.categoryId,
        }));

        let { data: rows, error: rpcErr } = await supabase.rpc('create_player_link_subscription', {
            p_full_name: name.trim(),
            p_status: true,
            ...(codeToUse ? { p_code_text: codeToUse } : {}),
            p_season_id: seasonId,
            p_memberships: membershipsPayload,
        });

        // Si falla usando código pero ya hay plazas activas, reintenta sin código.
        if (rpcErr && codeToUse) {
            const refreshedSeats = await refreshSeats(user.id);
            if (typeof refreshedSeats === 'number' && refreshedSeats > 0) {
            const retry = await supabase.rpc('create_player_link_subscription', {
                p_full_name: name.trim(),
                p_status: true,
                p_season_id: seasonId,
                p_memberships: membershipsPayload,
            });
            rows = retry.data;
            rpcErr = retry.error;
            codeToUse = null;
            }
        }
        if (rpcErr || !rows) throw rpcErr || new Error('No se pudo crear el deportista');

        const row = Array.isArray(rows) ? rows[0] : rows;
        playerId = row.player_id;
        if (!playerId) throw new Error('No se pudo crear el deportista');
        const createdPlayerId = playerId;
        //const subscriptionId: string = row.subscription_id; // por si lo quieres para algo posterior

        // Avatar + player_seasons
        const avatarPath = avatarFile ? await saveAvatar(avatarFile, createdPlayerId, seasonId) : null;
        {
            const { error: psErr } = await supabase
            .from('player_seasons')
            .upsert(
                { player_id: createdPlayerId, season_id: seasonId, avatar: avatarPath ?? null },
                { onConflict: 'player_id,season_id', ignoreDuplicates: false }
            );
            if (psErr) throw psErr;
        }

        // Evita reuso accidental del mismo código en altas posteriores.
        if (pendingCode) {
            setPendingCode('');
            try {
            localStorage.removeItem('pending_access_code');
            sessionStorage.removeItem('pending_access_code');
            } catch {}
        }

        router.replace('/dashboard');
        return;
        } catch (e: any) {
        if (playerId) {
            try {
            await supabase.from('players').update({ status: false }).eq('id', playerId);
            } catch {
            // mejor esfuerzo: evita deportista huérfano activo consumiendo plaza
            }
        }
        setErr(e?.message ?? t('deportista_crear_error'));
        scrollErrorToTop();
        } finally {
        setBusy(false);
        }
    };

    const remaining = total - created;

    const GENDER_ORDER: Record<NonNullable<Category['gender']>, number> = {
        masculino: 0, femenino: 1, mixto: 2,
    };

    return (
        <div className="relative mx-auto max-w-xl">
            <div ref={topRef} />
            <PageBackLink href="/dashboard">{t('mi_panel_volver')}</PageBackLink>
            <TitleH1>{t('deportista_nuevo')}</TitleH1>

            {seatsRemaining !== null && seatsRemaining <= 0 && !pendingCode ? (
                <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <p className="font-medium mb-2">
                        {t('limite_deportistas_alcanzado') ?? 'Has alcanzado el límite de deportistas permitidos'}
                    </p>
                    <p className="text-xs mb-2">
                        {t('limite_deportistas_info') ?? 'Tu suscripción actual permite crear hasta el máximo de deportistas configurado. Para agregar más, puedes ampliar tu suscripción.'}
                    </p>
                    <a
                        href="/subscription"
                        className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-green-800 px-4 text-sm font-semibold text-white hover:bg-green-950"
                    >
                        {t('ampliar_suscripcion') ?? 'Ampliar suscripción'}
                    </a>
                </div>
            ) : (
                <div className="mb-4 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-950">
                    {t('player_nuevo_texto1')}: <b>{remaining}</b>.
                    {pendingCode && <span className="ml-2">· {t('codigo_detectado') ?? 'Código aplicado'}</span>}
                </div>
            )}

            {info && <div role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-green-950">{info}</div>}
            {err && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900">{err}</div>}

            <form onSubmit={createOne} className="space-y-4" aria-busy={busy}>
                <section className="deporteen-surface">
                    <Input
                id="player_full_name"
                name="player_full_name"
                value={name}
                onChange={(e: any) => setName(e.target.value)}
                label={t('deportista_nombre')}
                placeholder={t('nombre')}
                required
                />

                    <p className="text-sm text-gray-700">{t('player_nuevo_texto2')}</p>
                </section>

                <h2 className="text-lg font-bold text-green-950">{t('temporada')} {seasonTitle}</h2>

                <div className="space-y-3">
                {blocks.map((b, i) => {
                    const sportCats = b.sportId ? categoriesBySport[b.sportId] || [] : [];
                    return (
                    <section key={i} className="deporteen-surface min-w-0">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold text-green-950">{t('participacion')} {i + 1}</h3>
                        <SportLabel sport={sports.find(sport => sport.id === b.sportId)} size={40} />
                        {blocks.length > 1 && (
                            <button type="button" onClick={() => removeBlock(i)} className="min-h-11 rounded-xl px-2 text-sm font-semibold text-rose-800 hover:bg-rose-50">
                            {t('eliminar')}
                            </button>
                        )}
                        </div>

                        <div>
                        <Select
                            name={`sport_${i}`}
                            label={t('deporte')}
                            value={b.sportId}
                            onChange={(e: ChangeEvent<HTMLSelectElement>) => setBlock(i, 'sportId', e.target.value)}
                            options={sports.map((s) => ({ value: s.id, label: s.name }))}
                            placeholder={t('deporte_selec')}
                            fontSize="sm"
                        />
                        </div>

                        <div>
                        <Input
                            id={`competition_name_${i}`}
                            name={`competition_name_${i}`}
                            value={b.competitionName}
                            onChange={(e: any) => setBlock(i, 'competitionName', e.target.value)}
                            label={t('competicion')}
                            placeholder={t('competicion_nombre')}
                            helpText={t('competicion_nombre_info')}
                            required
                        />
                        </div>

                        <div>
                        <Select
                            name={`categoryId_${i}`}
                            label={t('categoria')}
                            value={b.categoryId ?? ''}  // scalar
                            onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                            setBlock(i, 'categoryId', e.target.value || null)
                            }
                            options={[...sportCats]
                            .sort((a, b) => {
                                if (a.name !== b.name) return a.name.localeCompare(b.name, 'es');
                                const ga = a.gender ?? 'mixto';
                                const gb = b.gender ?? 'mixto';
                                return GENDER_ORDER[ga] - GENDER_ORDER[gb];
                            })
                            .map((c) => ({ value: c.id, label: labelWithGender(c) }))}
                            placeholder={sportCats.length === 0 ? t('deporte_selec_primero') : t('categoria_selec')}
                            fontSize="sm"
                        />
                        </div>

                        <Input
                        id={`club_name_${i}`}
                        name={`club_name_${i}`}
                        value={b.clubName}
                        onChange={(e: any) => setBlock(i, 'clubName', e.target.value)}
                        label="Club"
                        placeholder={t('club_nombre')}
                        />

                        <Input
                        id={`team_name_${i}`}
                        name={`team_name_${i}`}
                        value={b.teamName}
                        onChange={(e: any) => setBlock(i, 'teamName', e.target.value)}
                        label={t('equipo')}
                        placeholder={t('equipo_nombre')}
                        helpText={t('equipo_nombre_info')}
                        />

                        {i === 0 && (
                        <div>
                            <p className="mb-1 text-sm font-medium text-gray-700">{t('avatar')} <small>({t('avatar_temporada')})</small></p>
                            <label htmlFor={`avatar_file_${i}`} className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-green-800/35 bg-green-50/50 p-4 hover:bg-green-50 focus-within:ring-2 focus-within:ring-green-800">
                            <input
                                id={`avatar_file_${i}`}
                                name={`avatar_file_${i}`}
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                aria-label={t('imagen_selec')}
                                onChange={(e) => {
                                const f = e.target.files?.[0] || null;
                                setBlock(i, 'avatarFile', f);
                                }}
                            />
                            <div className="min-w-0 text-center">
                                <div className="break-words text-sm font-semibold text-green-950">
                                {b.avatarFile?.name || t('imagen_selec')}
                                </div>
                                <div className="text-xs text-gray-500">{t('avatar_max_size')}</div>
                            </div>
                            </label>
                        </div>
                        )}
                    </section>
                    );
                })}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                <button
                    type="button"
                    onClick={addBlock}
                    disabled={!canAddMore(blocks.length)}
                    className="min-h-12 w-full rounded-xl border border-green-800/30 bg-white px-3 py-2 text-sm font-semibold text-green-950 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    + {t('participacion_add')}
                </button>

                <Submit
                    text={t('guardar')}
                    loadingText={t('procesando') ?? t('guardar')}
                    disabled={busy}
                    className="h-12 w-full"
                />
                </div>
            </form>

            {busy && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-white/60 backdrop-blur-sm">
                <svg className="animate-spin h-8 w-8" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                </svg>
                <span className="ml-3 text-sm font-medium text-gray-800">
                    {t('procesando') || 'Procesando...'}
                </span>
                </div>
            )}
        </div>
    );
}
