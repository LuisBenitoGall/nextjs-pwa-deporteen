'use client';
import * as React from 'react';
import { supabase } from '@/lib/supabase/client';
import { useT } from '@/i18n/I18nProvider';

//Components:
import ContactSupportForm from '@/components/SupportForm';
import TitleH1 from '@/components/TitleH1';
import PageBackLink from '@/components/PageBackLink';

export default function ContactoPage() {
    const t = useT();
    const [sessionUser, setSessionUser] = React.useState<{ id: string; email?: string | null; user_metadata?: Record<string, any> } | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

    React.useEffect(() => {
        let mounted = true;
        async function fetchUser() {
        try {
            const { data } = await supabase.auth.getUser();
            if (!mounted) return;
            setSessionUser(data.user ?? null);
        } finally {
            setLoading(false);
        }
    }
    fetchUser();
    return () => {
      mounted = false;
    };
    }, []);

    const displayName = sessionUser?.user_metadata?.full_name
    || sessionUser?.user_metadata?.name
    || (sessionUser?.email ? sessionUser.email.split('@')[0] : undefined);

    return (
        <div className="mx-auto max-w-2xl">
            {sessionUser && <PageBackLink href="/dashboard">{t('mi_panel_volver')}</PageBackLink>}
            <TitleH1>{t('contacto')}</TitleH1>

            {/* Mensaje de éxito bajo el H1 */}
            {successMsg && (
                <div role="status" className="mb-4 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-950">
                    {successMsg}
                </div>
            )}

            {loading ? (
                <p role="status" className="deporteen-surface text-sm text-gray-700">{t('cargando')}</p>
            ) : (
                <>
                    <p className="mb-4 break-words text-sm leading-relaxed text-gray-700">
                        {sessionUser ? `${t('hola')} ${displayName ?? t('deportista')}, ${t('contacto_text1')}` : t('contacto_text2')}
                    </p>
                    <ContactSupportForm sessionUser={sessionUser} onSuccess={() => setSuccessMsg(t('contacto_text3'))} />
                </>
            )}
        </div>
    );
}