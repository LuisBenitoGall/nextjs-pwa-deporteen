'use client';

import { useState, ChangeEvent } from 'react';
import Image from 'next/image';
import { ImagePlus, UserRound } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { validateImageFile, uploadAvatar } from '@/lib/uploadAvatar';
import { useT } from '@/i18n/I18nProvider';
import Submit from '@/components/Submit';

export default function AvatarUploadForm({
    playerId,
    seasonId,
    currentAvatarPath,
}: {
    playerId: string;
    seasonId: string;
    currentAvatarPath: string | null;
}) {
    const t = useT();
    const [file, setFile] = useState<File | null>(null);
    const [fileErr, setFileErr] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [ok, setOk] = useState<string | null>(null);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(
        currentAvatarPath && /^https?:\/\//i.test(currentAvatarPath) ? currentAvatarPath : null
    );

    function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
        setOk(null);
        setErr(null);
        setFileErr(null);
        const f = e.target.files?.[0] ?? null;
        if (!f) { setFile(null); return; }
        try {
            validateImageFile(f);
            setFile(f);
        } catch (error) {
            setFileErr(t(error instanceof Error && error.message === 'avatar_max_size' ? 'avatar_max_size' : 'avatar_formato_invalido'));
            setFile(null);
            e.target.value = '';
        }
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!file) return;
        setErr(null);
        setOk(null);
        setBusy(true);
        try {
            const signedUrl = await uploadAvatar(file, playerId, seasonId);

            const { error: dbErr } = await supabase
                .from('player_seasons')
                .upsert(
                    { player_id: playerId, season_id: seasonId, avatar: signedUrl },
                    { onConflict: 'player_id,season_id', ignoreDuplicates: false }
                );
            if (dbErr) throw dbErr;

            setAvatarUrl(signedUrl);
            setFile(null);
            setOk(t('avatar_actualizado_ok'));
        } catch (e: any) {
            const msg: string = e?.message ?? '';
            setErr(msg === 'avatar_formato_invalido' || msg === 'avatar_max_size' ? t(msg) : msg || t('deportista_crear_error'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="space-y-4">
            {/* Avatar actual */}
            <div className="grid size-20 place-items-center overflow-hidden rounded-2xl bg-green-50 text-green-900">
                {avatarUrl ? (
                    <Image
                        src={avatarUrl}
                        alt={t('avatar')}
                        width={80}
                        height={80}
                        unoptimized
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <UserRound size={28} aria-hidden="true" />
                )}
            </div>

            {ok && (
                <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-950">
                    {ok}
                </div>
            )}
            {err && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
                    {err}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
                <label htmlFor="avatar_upload_file" className="flex min-w-0 cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-green-800/35 bg-green-50/50 p-3 hover:bg-green-50 focus-within:ring-2 focus-within:ring-green-800">
                    <input
                        id="avatar_upload_file"
                        name="avatar_upload_file"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        aria-label={t('imagen_selec')}
                        aria-describedby="avatar_upload_hint"
                        aria-invalid={Boolean(fileErr)}
                        disabled={busy}
                        onChange={handleFileChange}
                    />
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-green-800"><ImagePlus size={20} aria-hidden="true" /></span>
                    <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold text-green-950">
                            {file ? file.name : t('imagen_selec')}
                        </span>
                        <span id="avatar_upload_hint" className="mt-1 block text-xs text-gray-600">{t('avatar_max_size')}</span>
                    </span>
                </label>
                {fileErr && <p role="alert" className="text-sm text-rose-800">{fileErr}</p>}

                <Submit
                    text={t('avatar_actualizar')}
                    loadingText={t('procesando')}
                    loading={busy}
                    disabled={!file || !!fileErr}
                />
            </form>
        </div>
    );
}
