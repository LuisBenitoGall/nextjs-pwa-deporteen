'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { useT } from '@/i18n/I18nProvider';
import Input from '@/components/Input';
import Submit from '@/components/Submit';
import TitleH1 from '@/components/TitleH1';
import PageBackLink from '@/components/PageBackLink';

function EditPlayerFormInner() {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const playerId = searchParams.get('id') || searchParams.get('playerId') || '';

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!playerId) {
      setLoading(false);
      return;
    }
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace(`/login?next=/players/edit?id=${playerId}`);
        return;
      }
      const { data, error } = await supabase
        .from('players')
        .select('id, full_name')
        .eq('id', playerId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (error || !data) {
        setErr(t('player_error_cargar') || 'No se pudo cargar el deportista.');
      } else {
        setName(data.full_name || '');
      }
      setLoading(false);
    })();
  }, [playerId, router, t]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setErr(t('nombre_introduce') || 'Introduce un nombre.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/players/update-name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, fullName: trimmed }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.message || 'Error');
      router.replace(`/players/${playerId}`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : t('nombre_guardar_error') || 'No se pudo guardar.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="p-6">{t('cargando')}</div>;

  if (!playerId) {
    return (
      <div className="mx-auto max-w-xl">
        <PageBackLink href="/dashboard">{t('mi_panel_volver')}</PageBackLink>
        <TitleH1>{t('editar')}</TitleH1>
        <p className="deporteen-surface text-sm text-gray-700">
          {t('deportista_selecciona_panel') || 'Abre el deportista desde el panel y usa «Editar nombre», o añade ?id= al enlace.'}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageBackLink href={`/players/${playerId}`}>{t('avatar_volver_deportista')}</PageBackLink>
      <TitleH1>{t('editar')}</TitleH1>
      {err && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{err}</p>}
      <form onSubmit={onSubmit} className="deporteen-surface">
        <Input
          id="edit-player-name"
          name="full_name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          label={t('deportista_nombre')}
          placeholder={t('nombre')}
        />
        <Submit
          text={t('guardar')}
          loadingText={t('procesando') ?? t('guardar')}
          loading={busy}
          disabled={busy}
        />
      </form>
    </div>
  );
}

export default function EditPlayerPage() {
  const t = useT();
  return (
    <Suspense fallback={<div className="p-6">{t('cargando')}</div>}>
      <EditPlayerFormInner />
    </Suspense>
  );
}
