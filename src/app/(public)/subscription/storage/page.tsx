'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Check, CheckCircle2, Cloud, ShieldCheck } from 'lucide-react';
import { useT } from '@/i18n/I18nProvider';
import CloudUsageStatus from '@/components/cloud/CloudUsageStatus';
import BillingPageHeader from '@/components/subscription/BillingPageHeader';
import Submit from '@/components/Submit';
import {
    LOCAL_STORAGE_PLANS,
    applyI18nToStoragePlans,
    storagePriceEuros,
    type StoragePlanChoice,
} from '@/lib/storage-plans';

function PlanCard({
    plan,
    selected,
    currentPlanId,
    onSelect,
    t,
}: {
    plan: StoragePlanChoice;
    selected: boolean;
    currentPlanId: string | null;
    onSelect: () => void;
    t: ReturnType<typeof useT>;
}) {
    const isActive = currentPlanId === plan.id;

    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={selected}
            className={`flex min-w-0 flex-col gap-3 rounded-2xl border border-green-800 p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800 ${selected ? 'bg-green-50 ring-1 ring-green-800' : 'bg-white hover:bg-green-50'}`}
        >
            <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-green-950">
                <span className="break-words">{plan.name}</span>
                {isActive && <span className="rounded-full bg-green-100 px-2 py-1 text-xs">{t('storage_badge_activo')}</span>}
                {plan.popular && <span className="rounded-full bg-green-100 px-2 py-1 text-xs">{t('storage_badge_popular')}</span>}
                {plan.maxCapacity && <span className="rounded-full bg-green-100 px-2 py-1 text-xs">{t('storage_badge_max')}</span>}
            </span>
            <span className="flex w-full flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-3xl font-extrabold tabular-nums text-green-950">{plan.gb_amount} GB</span>
                <span className="text-sm text-gray-700">
                    <strong className="text-lg tabular-nums text-green-950">{storagePriceEuros(plan.amount_cents)} €</strong> {t('storage_por_anio')}
                </span>
            </span>
            <span className="grid w-full gap-2 border-t border-green-950/10 pt-3">
                {plan.featureKeys.map(key => (
                    <span key={key} className="flex items-start gap-2 text-sm text-gray-700">
                        <Check size={15} className="mt-0.5 shrink-0 text-green-800" aria-hidden="true" />
                        {t(key, { GB: plan.gb_amount })}
                    </span>
                ))}
            </span>
        </button>
    );
}

export default function StorageSubscriptionPage() {
    const t = useT();

    const supabase = supabaseBrowser();

    const [plans, setPlans] = useState<StoragePlanChoice[]>([]);
    const [selectedPlanId, setSelectedPlanId] = useState<string>('');
    const [loadingPlans, setLoadingPlans]     = useState(true);

    const [activePlanId,    setActivePlanId]    = useState<string | null>(null);
    const [activeUntil,     setActiveUntil]     = useState<string | null>(null);
    const [activeGb,        setActiveGb]        = useState<number>(0);
    const [isStorageActive, setIsStorageActive] = useState(false);

    const [statusBanner, setStatusBanner] = useState<'success' | 'cancel' | ''>('');
    const [error,        setError]        = useState<string | null>(null);
    const [checkoutLoading, setCheckoutLoading] = useState(false);
    const [refreshKey,   setRefreshKey]   = useState(0);

    // ── Cargar planes y estado actual ─────────────────────────────────────────
    useEffect(() => {
        let alive = true;

        (async () => {
            // 1. Resolver planes (BD o local)
            const translated = applyI18nToStoragePlans(LOCAL_STORAGE_PLANS, t);

            const { data: { user } } = await supabase.auth.getUser();
            if (!alive) return;

            if (!user) {
                setPlans(translated);
                setLoadingPlans(false);
                return;
            }

            // Intentar cargar planes desde BD
            const { data: dbPlans } = await supabase
                .from('storage_plans')
                .select('id, name, name_key, gb_amount, amount_cents, currency, stripe_price_id, active')
                .eq('active', true)
                .order('gb_amount', { ascending: true });

            if (!alive) return;

            if (dbPlans && dbPlans.length > 0) {
                const merged = dbPlans.map((dp) => {
                    const local = LOCAL_STORAGE_PLANS.find((l) => l.id === dp.id || l.gb_amount === dp.gb_amount);
                    return {
                        id: dp.id,
                        nameKey: dp.name_key || (local?.nameKey ?? dp.id),
                        name: t(dp.name_key || (local?.nameKey ?? dp.id)),
                        gb_amount: dp.gb_amount,
                        amount_cents: dp.amount_cents,
                        currency: (dp.currency || 'EUR') as 'EUR',
                        days: 365,
                        active: dp.active,
                        stripe_price_id: dp.stripe_price_id,
                        popular: local?.popular ?? false,
                        maxCapacity: local?.maxCapacity ?? false,
                        featureKeys: local?.featureKeys ?? [
                            'storage_feature_espacio',
                            'storage_feature_dispositivos',
                            'storage_feature_r2',
                            'storage_feature_reembolso',
                        ],
                    } as StoragePlanChoice;
                });
                setPlans(merged);
            } else {
                setPlans(translated);
            }

            // 2. Estado suscripción activa
            const { data: sub } = await supabase
                .from('storage_subscriptions')
                .select('plan_id, gb_amount, status, current_period_end')
                .eq('user_id', user.id)
                .eq('status', 'active')
                .order('current_period_end', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (!alive) return;

            if (sub) {
                const expiry = sub.current_period_end ? new Date(sub.current_period_end) : null;
                const active = expiry ? expiry > new Date() : false;
                setIsStorageActive(active);
                if (active) {
                    setActivePlanId(sub.plan_id ?? null);
                    setActiveUntil(expiry ? expiry.toISOString() : null);
                    setActiveGb(sub.gb_amount ?? 0);
                    if (sub.plan_id) setSelectedPlanId(sub.plan_id);
                }
            }

            setLoadingPlans(false);
        })();

        return () => { alive = false; };
    }, [supabase, t, refreshKey]);

    // ── Manejar retorno de Stripe ─────────────────────────────────────────────
    useEffect(() => {
        const params    = new URLSearchParams(window.location.search);
        const status    = params.get('status');
        const sessionId = params.get('session_id');

        if (status === 'success') setStatusBanner('success');
        else if (status === 'cancel') setStatusBanner('cancel');

        if (status === 'success' && sessionId) {
            (async () => {
                try {
                    await fetch('/api/stripe/confirm-storage-session', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ session_id: sessionId }),
                    });
                    // Limpiar params de la URL sin recargar
                    window.history.replaceState({}, '', window.location.pathname);
                    setRefreshKey((k) => k + 1);
                } catch (e) {
                    console.error('[confirm-storage-session]', e);
                }
            })();
        } else if (status === 'cancel') {
            window.history.replaceState({}, '', window.location.pathname);
        }
    }, []);

    // ── Ir a Stripe checkout ──────────────────────────────────────────────────
    const goStripe = async () => {
        setError(null);
        if (!selectedPlanId) {
            setError(t('storage_selecciona_plan'));
            return;
        }

        try {
            setCheckoutLoading(true);
            const res = await fetch('/api/stripe/create-storage-checkout-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ planId: selectedPlanId }),
            });
            const { url, error: apiErr } = await res.json();
            if (apiErr) { setError(apiErr); return; }
            if (url)    { window.location.href = url; return; }
            setError('No se pudo iniciar el pago. Inténtalo de nuevo.');
        } catch (e: any) {
            setError(e?.message ?? 'Error inesperado al iniciar el pago.');
        } finally {
            setCheckoutLoading(false);
        }
    };

    const formatDate = (iso: string | null) => {
        if (!iso) return '';
        try {
            return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso));
        } catch { return iso; }
    };

    return (
        <div className="mx-auto max-w-4xl space-y-4 pb-8">
            <BillingPageHeader title={t('storage_cloud_title')} description={t('storage_cloud_subtitle')} backLabel={t('cuenta_mi_volver')} />

            {statusBanner === 'success' && (
                <p role="status" className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-950">{t('storage_pago_completado')}</p>
            )}
            {statusBanner === 'cancel' && (
                <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t('storage_pago_cancelado')}</p>
            )}
            {error && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">{error}</p>}

            {isStorageActive && (
                <section className="deporteen-surface space-y-3">
                    <div className="flex items-start gap-3">
                        <CheckCircle2 size={20} className="shrink-0 text-green-800" aria-hidden="true" />
                        <div>
                            <h2 className="font-bold text-green-950">{t('storage_ya_activo')} · {activeGb} GB</h2>
                            {activeUntil && <p className="text-sm text-gray-700">{t('storage_active_until')} {formatDate(activeUntil)}</p>}
                        </div>
                    </div>
                    <CloudUsageStatus enabled={isStorageActive} showUpgradeLink={false} />
                </section>
            )}

            {loadingPlans ? (
                <p role="status" className="deporteen-surface text-sm text-gray-700">{t('cargando')}</p>
            ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {plans.map(plan => (
                        <PlanCard
                            key={plan.id}
                            plan={plan}
                            selected={selectedPlanId === plan.id}
                            currentPlanId={activePlanId}
                            onSelect={() => setSelectedPlanId(plan.id)}
                            t={t}
                        />
                    ))}
                </div>
            )}

            <section className="deporteen-surface space-y-3">
                <Submit
                    onClick={goStripe}
                    text={isStorageActive ? t('storage_renovar') : t('storage_checkout_btn')}
                    loadingText={t('enviando')}
                    loading={checkoutLoading}
                    disabled={loadingPlans || !selectedPlanId || checkoutLoading}
                />
                <div className="flex items-center gap-2 text-sm font-semibold text-green-950">
                    <ShieldCheck size={18} aria-hidden="true" />
                    {t('stripe_pago_seguro')}
                </div>
                <p className="text-sm leading-relaxed text-gray-700">{t('storage_stripe_texto')}</p>
            </section>

            <section className="deporteen-surface">
                <h2 className="mb-3 flex items-center gap-2 font-bold text-green-950">
                    <Cloud size={18} aria-hidden="true" />
                    {t('storage_what_includes_title')}
                </h2>
                <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                    {[
                        'storage_include_r2',
                        'storage_include_ssl',
                        'storage_include_multi',
                        'storage_include_stack',
                        'storage_include_refund',
                        'storage_include_soporte',
                    ].map(key => (
                        <li key={key} className="flex items-start gap-2 text-sm text-gray-700">
                            <Check size={15} className="mt-0.5 shrink-0 text-green-800" aria-hidden="true" />
                            {t(key)}
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}
