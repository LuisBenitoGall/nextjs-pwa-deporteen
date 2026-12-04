'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useT } from '@/i18n/I18nProvider';
import { supabase } from '@/lib/supabase/client';
import { safeNextPath } from '@/lib/auth/safeNextPath';
import AuthErrorNotice from '@/components/auth/AuthErrorNotice';
import { presentationFromAuthMessage } from '@/lib/auth/authErrorPresentation';

//Components:
import TitleH1 from '@/components/TitleH1';
import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';

export default function AuthCallbackPage() {
    const t = useT();
    const router = useRouter();
    const search = useSearchParams();
    
    const [mounted, setMounted] = useState(false);      // evita hydration mismatch
    const [err, setErr] = useState<string | null>(null);
    const [noVerifier, setNoVerifier] = useState(false); // solo para aviso UX, después de montar

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
    (async () => {
      try {
        const errorDesc = search.get('error_description');
        if (errorDesc) throw new Error(decodeURIComponent(errorDesc));

        // Si ya hay sesión, seguimos
        let { data: { session } } = await supabase.auth.getSession();

        // Intercambio PKCE si no hay sesión
        if (!session) {
          const code = search.get('code');
          if (!code) throw new Error('Falta el parámetro "code" en el callback');

          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            // Si falta el code_verifier, relanzamos OAuth a esta misma URL
            if (/code verifier/i.test(error.message)) {
              try {
                // flag solo para mostrar aviso tras montar (no en SSR)
                setNoVerifier(true);
              } catch {}
              await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: { redirectTo: window.location.href }
              });
              return; // el navegador será redirigido
            }
            throw error;
          }

          ({ data: { session } } = await supabase.auth.getSession());
        }

        if (!session) throw new Error('No se pudo iniciar la sesión');

        // Aplica locale preferido si existe; tu default es 'es'
        try {
          const preferred = localStorage.getItem('preferred_locale');
          if (preferred) {
            await supabase.auth.updateUser({
              data: { locale: preferred.toLowerCase().slice(0, 2) || 'es' }
            });
            localStorage.removeItem('preferred_locale');
          }
        } catch {
          /* no pasa nada si storage está bloqueado */
        }

        const next = safeNextPath(search.get('next'));
        router.replace(next);
        router.refresh();
      } catch (e: any) {
        setErr(e.message ?? 'Error al completar el inicio de sesión');
      }
    })();
    }, [router, search]);

    const showError = mounted && err;

    return (
        <div className="mx-auto max-w-xl">
            <TitleH1>{t(showError ? 'error_generico' : 'conectando')}</TitleH1>
            {showError ? (
                <section className="deporteen-surface">
                    <AuthErrorNotice presentation={presentationFromAuthMessage(err)} />
                    <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl bg-green-800 px-3 font-semibold text-white hover:bg-green-950">
                        {t('auth_check_email_login')}
                    </Link>
                </section>
            ) : (
                <div role="status" className="deporteen-surface flex items-start gap-3">
                    <LoaderCircle size={20} className="shrink-0 text-green-800 motion-safe:animate-spin" aria-hidden="true" />
                    <div className="min-w-0 space-y-2 text-sm text-gray-700">
                        <p>{t('callback_text1')}</p>
                        {mounted && noVerifier && <p className="text-amber-800">{t('callback_text2')}</p>}
                    </div>
                </div>
            )}
        </div>
    );
}
