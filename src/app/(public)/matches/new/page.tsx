import Link from 'next/link';
import { ChevronRight, UserRound } from 'lucide-react';
import PageBackLink from '@/components/PageBackLink';
import { redirect } from 'next/navigation';
import { createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { tServer } from '@/i18n/server';

export default async function MatchesNewShortcutPage() {
  const supabase = await createSupabaseServerClientReadOnly();
  const { user } = await getServerUser();
  if (!user) redirect('/login?next=/matches/new');

  const { data: me } = await supabase.from('users').select('locale').eq('id', user.id).maybeSingle();
  const { t } = await tServer(me?.locale || undefined);

  const { data: players } = await supabase
    .from('players')
    .select('id, full_name')
    .eq('user_id', user.id)
    .eq('status', true)
    .order('created_at', { ascending: false });

  if (players?.length === 1) {
    redirect(`/players/${players[0].id}/matches/new`);
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageBackLink href="/dashboard">{t('mi_panel_volver')}</PageBackLink>
      <header className="space-y-1">
        <h1 className="text-3xl font-extrabold tracking-tight text-green-950">{t('partido_nuevo')}</h1>
        {players?.length ? <p className="text-sm text-gray-700">{t('partido_nuevo_selecciona_deportista')}</p> : null}
      </header>

      {!players?.length ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <p className="text-sm">{t('sin_deportistas')}</p>
          <Link href="/players/new" className="mt-3 inline-block text-sm font-semibold text-green-700 underline">
            {t('deportista_agregar') || 'Añadir deportista'}
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {players.map((p) => (
            <li key={p.id}>
              <Link
                href={`/players/${p.id}/matches/new`}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-green-950/10 bg-white p-3 font-semibold text-green-950 hover:bg-green-50"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-green-100">
                  <UserRound size={20} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 break-words">{p.full_name}</span>
                <ChevronRight className="shrink-0" size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
