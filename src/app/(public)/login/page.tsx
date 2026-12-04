'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { supabase } from '@/lib/supabase/client';
import { useT } from '@/i18n/I18nProvider';
import { safeNext } from '@/lib/auth/safe-next';
import AuthErrorNotice from '@/components/auth/AuthErrorNotice';
import {
  presentationFromAuthMessage,
  presentationFromAuthQuery,
} from '@/lib/auth/authErrorPresentation';

// Components
import Input from '@/components/Input';
import Submit from '@/components/Submit';
import TitleH1 from '@/components/TitleH1';

export default function LoginPage() {
    return (
        <Suspense fallback={null}>
            <LoginPageInner />
        </Suspense>
    );
}

function LoginPageInner() {
    const t = useT();
    const router = useRouter();
    const searchParams = useSearchParams();
    const nextPath = safeNext(searchParams.get('next'));

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const configError = searchParams.get('error');

    async function handleLogin(e: React.FormEvent) {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(payload.message ?? 'Error al iniciar sesión');
            try {
              const bc = new BroadcastChannel('auth');
              bc.postMessage({ type: 'SIGNED_IN', user: payload.user });
              bc.close();
            } catch {}
            router.replace(nextPath);
            router.refresh();
        } catch (e: any) {
            setErr(e.message ?? 'Error al iniciar sesión');
        } finally {
            setBusy(false);
        }
    }

    const queryPresentation = presentationFromAuthQuery(configError);
    const errPresentation = err ? presentationFromAuthMessage(err) : null;

    async function handleGoogle() {
        try {
            // Guarda el idioma preferido actual (o 'es' por defecto) para aplicarlo en /auth/callback
            const providerLocale =
            (typeof window !== 'undefined'
              ? (localStorage.getItem('locale') || 'es')
              : 'es')
              .toLowerCase()
              .slice(0, 2);

            localStorage.setItem('preferred_locale', providerLocale);

            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    // tras el intercambio en Supabase, regresar a nuestra página de callback
                    redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
                },
            });
            if (error) throw error;
        } catch (e: any) {
            setErr(e.message ?? 'No se pudo iniciar sesión con Google');
        }
    }

    return (
        <div>
            <TitleH1>{t('login')}</TitleH1>

            {(queryPresentation || errPresentation) && (
                <AuthErrorNotice presentation={queryPresentation ?? errPresentation!} />
            )}

            <div className="mb-6 text-center text-sm text-gray-500">
                <a href="/registro" className="underline transition hover:text-green-600">
                    {t('cuenta_no_tengo')}
                 </a>
            </div>

            {/* Botón de Google */}
            <button
                type="button"
                onClick={handleGoogle}
                className="mb-6 flex w-full items-center justify-center gap-3 rounded-lg border border-gray-300 bg-white py-3 font-medium text-gray-700 shadow-sm hover:bg-gray-50"
            >
                <Image src="/icons/icon-google.svg" alt="Google" width={20} height={20} />
                <span>{t('login')} Google</span>
            </button>

            <form onSubmit={handleLogin} className="deporteen-surface space-y-4">
                <Input
                  type="email"
                  name="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder={t('email')}
                  label={t('email')}
                  required
                />

                <Input
                  type="password"
                  name="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={t('contrasena')}
                  label={t('contrasena')}
                  required
                />
                <br/>

                <Submit
                    loading={busy}
                    text={t('login')}
                    loadingText={t('entrando') ?? t('procesando') ?? 'Entrando…'}
                />
            </form>

            {/* Recuperación password */}
            <div className="mt-6 text-center">
                <a href="/forgot-password" className="text-sm text-gray-600 underline hover:text-green-700">
                    {t('olvide_contrasena') || '¿Has olvidado tu contraseña?'}
                </a>
            </div>
        </div>
    );
}
