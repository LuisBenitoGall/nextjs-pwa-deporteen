'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useT } from '@/i18n/I18nProvider';
import { supabase } from '@/lib/supabase/client';
import { SPORTS } from '@/lib/sports';

import type { Session } from '@supabase/supabase-js';

//Componentes
import LogoScatter from '@/components/LogoScatter';
import { BALL_ICONS } from '@/components/ball-icons';

/**
 * Identificadores estables de las características. Las `key` de React nunca deben
 * derivarse de textos traducidos: si el diccionario aún no está cargado todas
 * valdrían lo mismo y React deja nodos huérfanos en el DOM al reconciliar.
 */
const FEATURE_IDS = ['feature1', 'feature2', 'feature3', 'feature4', 'feature5', 'feature6'] as const;

const FEATURE_ICONS: Record<(typeof FEATURE_IDS)[number], string> = {
    feature1: '/icons/athlete.svg',
    feature2: '/icons/sports.svg',
    feature3: '/icons/stats.svg',
    feature4: '/icons/media.svg',
    feature5: '/icons/offline.svg',
    feature6: '/icons/mobile.svg',
};

function FeatureCard({
    title,
    desc,
    icon, // ruta a svg/png
}: {
    title: string;
    desc: string;
    icon: string;
}) {
    return (
        <div className="deporteen-surface h-full">
            {/* Layout interno estable: header + body */}
            <div className="grid gap-y-1">
                {/* HEADER: icono + título en una sola fila, siempre alineados */}
                <div className="col-span-2 flex items-center gap-3 md:gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-800">
                        <Image src={icon} alt="" width={20} height={20} className="invert" />
                    </div>
                    <h3 className="m-0 text-[16px] md:text-[17px] font-semibold leading-6 text-gray-900">
                        {title}
                    </h3>
                </div>

                {/* BODY: descripción ocupa todo el ancho del card */}
                <div className="col-span-2">
                    <p className="mt-1 text-sm leading-6 text-gray-600">
                        {desc}
                    </p>
                </div>
            </div>
        </div>
    );
}

export default function HeroSection() {
    const t = useT();
    const [session, setSession] = useState<Session | null>(null);
    const [authChecked, setAuthChecked] = useState(false);

    useEffect(() => {
        let mounted = true;

        supabase.auth.getSession().then(({ data: { session } }) => {
            if (!mounted) return;
            setSession(session ?? null);
            setAuthChecked(true);
        });

        const { data: listener } = supabase.auth.onAuthStateChange((_, nextSession) => {
            setSession(nextSession ?? null);
            setAuthChecked(true);
        });

        return () => {
            mounted = false;
            listener.subscription.unsubscribe();
        };
    }, []);

    // Catálogo cerrado de deportes (src/lib/sports): el slug es el identificador estable
    // y el nombre visible sale del diccionario i18n.
    const sports = SPORTS.map(sport => ({
        slug: sport.slug,
        icon: sport.icon,
        name: t(sport.i18nKey) || sport.name,
    }));

    const features = FEATURE_IDS.map(id => ({
        id,
        title: t(`home_${id}_title`),
        desc: t(`home_${id}_text`),
        icon: FEATURE_ICONS[id],
    }));

    return (
        <section className="home_ space-y-6 pb-12 pt-3 sm:space-y-8">
            {/* Bloque principal */}
            <div className="grid items-center gap-6 rounded-[2rem] bg-green-950 p-5 text-white sm:p-8 md:grid-cols-[1.05fr_0.95fr]">
                {/* Texto principal */}
                <div className="min-w-0">
                    <span className="mb-4 inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-950">
                        {t('claim')}
                    </span>

                    <LogoScatter
                        icons={BALL_ICONS}
                        count={6}                 // cuántos pegatinas máximo
                        sizeRangePx={[12, 16]}    // tamaño aleatorio
                        minDistanceCm={0.5}
                        className="inline-block"
                    >
                        <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
                            {t('titulo')}
                        </h1>
                    </LogoScatter>

                    <p className="mt-3 text-base leading-relaxed text-green-50 sm:mt-4 sm:text-lg">
                        {t('descripcion')}
                    </p>
                    {authChecked && !session && (
                        <div className="mt-5 grid gap-2 sm:grid-cols-2">
                            <Link href="/registro" className="flex min-h-12 items-center justify-center rounded-xl bg-green-100 px-4 text-center font-bold text-green-950 hover:bg-white">
                                    {t('registrate')}
                                </Link>

                            <Link href="/login" className="flex min-h-12 items-center justify-center rounded-xl border border-green-200/50 px-4 text-center font-semibold text-white hover:bg-white/10">
                                    {t('login')}
                                </Link>
                        </div>
                    )}
                </div>

                {/* Imagen ilustrativa */}
                <div className="flex justify-center md:justify-end">
                    <Image
                        src="/img/balls.jpg"
                        alt={t('alt_hero_image') || 'Hero'}
                        width={640}
                        height={480}
                        className="aspect-[4/3] w-full max-w-md rounded-3xl object-cover"
                        priority
                    />
                </div>
            </div>

            {/* Texto */}
            <div className="deporteen-surface">
                <p className="leading-relaxed text-gray-700">
                    {t('home_main_text1')}
                </p>
            </div>

            {/* Bloque deportes */}
            <div className="deporteen-surface" id="block-sports">
                <h2 className="deporteen-title mb-2">{ t('deportes') }</h2>
                <p className="text-sm text-gray-600">{t('home_deportes_texto')}</p>

                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                    {sports.map((sport) => (
                        <div key={sport.slug} aria-label={sport.name} className="group">
                            <div className="flex h-full flex-col items-center gap-2 rounded-2xl border border-green-100 bg-green-50 p-3 sm:p-4">
                                <div className="flex items-center justify-center w-16 h-16 rounded-full bg-green-50 ring-1 ring-green-100">
                                    <Image
                                        src={sport.icon}
                                        alt={sport.name}
                                        width={80}
                                        height={80}
                                        className="size-16 object-contain"
                                    />
                                </div>
                                <span className="text-sm font-semibold text-gray-800 text-center">{sport.name}</span>
                            </div>
                        </div>
                    ))}
                </div>

                <p className="mt-5 text-sm text-gray-700">
                    <Link href="/contacto" className="font-semibold text-green-800 underline">{t('contacta')}</Link> {t('contacta_nuevo_deporte')}
                </p>
            </div>

            {/* Bloque características */}
            <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 md:grid-cols-3">
                {features.map(({ id, ...f }) => (
                    <FeatureCard key={id} {...f} />
                ))}
            </div>
        </section>
    );
}
