import { redirect } from 'next/navigation';
import { createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import NewPlayerForm from './NewPlayerForm';

export default async function Page({ searchParams }: { searchParams?: Promise<Record<string, string>> }) {
    const supabase = await createSupabaseServerClientReadOnly();

    // Seguro: en servidor usa getUser(), no getSession()
    const { user } = await getServerUser();
    if (!user) redirect('/login');

    // Seats: una única verdad
    let remaining = 0;
    try {
        const { data } = await supabase.rpc('seats_remaining', { p_user_id: user.id });
        remaining = typeof data === 'number' ? data : 0;
    } catch { /* si peta, remaining=0 y bloqueamos alta */ }

    const resolvedSearchParams = await searchParams;
    const hasCode = !!resolvedSearchParams?.code;
    if (remaining <= 0 && !hasCode) {
        redirect('/dashboard?no-seats=1');
    }

    return (
        <NewPlayerForm
            initialSeats={remaining}
            initialCode={resolvedSearchParams?.code ?? ''}
        />
    );
}
