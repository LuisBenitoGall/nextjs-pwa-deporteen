import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient, createSupabaseServerClientReadOnly, getServerUser } from '@/lib/supabase/server';
import { intlLocaleTag } from '@/i18n/config';
import { tServer } from '@/i18n/server';
import { getSeatStatus } from '@/lib/seats';
import { isSubscriptionActive } from '@/lib/subscriptions/shared';
import { getSubscriptionExpiryNotice } from '@/lib/subscriptions/expiry-notices';
import SubscriptionExpiryBanner from '@/components/SubscriptionExpiryBanner';
import Stripe from 'stripe';
import { resolveStripeCustomerId } from '@/lib/stripe-customer';
import { fetchUserPayments } from '@/lib/stripe-payments';
//import { revalidatePath } from 'next/cache';

// Components
import ConfirmDeleteButton from '@/components/ConfirmDeleteButton';
import TitleH1 from '@/components/TitleH1';
import ActionResultBanner from '@/components/ActionResultBanner';
import StorageSettingsSection from './StorageSettingsSection';

export const runtime = 'nodejs';

// Util: formateo seguro en servidor
function formatDate(d: string | Date | null | undefined, locale: string) {
    if (!d) return '—';
    const date = typeof d === 'string' ? new Date(d) : d;
    return new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(date);
}

async function openBillingPortal() {
    'use server';

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login');

    const secret = process.env.STRIPE_SECRET_KEY;
    if (!secret) {
        throw new Error('Missing STRIPE_SECRET_KEY');
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL;
    if (!siteUrl) {
        throw new Error('Missing NEXT_PUBLIC_SITE_URL/NEXT_PUBLIC_APP_URL');
    }

    const stripe = new Stripe(secret, { apiVersion: '2025-08-27.basil' });

    const stripeCustomerId = await resolveStripeCustomerId({
        supabase,
        stripe,
        userId: user.id,
        userEmail: user.email,
    });

    if (!stripeCustomerId) {
        throw new Error('Unable to resolve Stripe customer');
    }

    const session = await stripe.billingPortal.sessions.create({
        customer: stripeCustomerId,
        return_url: `${siteUrl}/account`,
    });

    redirect(session.url ?? '/account');
}

function formatAmount(cents: number | null | undefined, currency: string | null | undefined, locale: string) {
    if (cents == null) return '—';
    try {
        return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || 'EUR' }).format(cents / 100);
    } catch {
        return `${(cents / 100).toFixed(2)} ${currency || 'EUR'}`;
    }
}

// Server Action: lanzar renovación (redirige a tu flujo de pago)
async function renewSubscription(formData: FormData) {
    'use server';
    const subId = String(formData.get('subId') || '');
    // Aquí puedes crear una Checkout Session de Stripe o abrir tu portal de facturación.
    // De momento redirigimos a una ruta que tú implementarás.
    redirect(`/billing/renew?sid=${encodeURIComponent(subId)}`);
}

// Función cancelSubscription eliminada - Los pagos únicos no requieren cancelación

type RawPlayer = {
    id: string;
    full_name?: string | null;
    created_at?: string | null;
};

type RawSub = {
    id: string;
    status: boolean | string | null;
    amount?: string | number | null;
    currency?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    current_period_start?: string | null;
    current_period_end?: string | null;
    created_at?: string | null;
    canceled_at?: string | null;
    cancel_at_period_end?: boolean | null;
    seats?: number | null;
    stripe_subscription_id?: string | null;
};

async function AccountRecentPayments({
    userId,
    userEmail,
    intlLocale,
}: {
    userId: string;
    userEmail?: string | null;
    intlLocale: string;
}) {
    const supabase = await createSupabaseServerClient();
    const { t } = await tServer();
    const { payments } = await fetchUserPayments({
        supabase,
        userId,
        userEmail,
        stripeSecret: process.env.STRIPE_SECRET_KEY,
        limit: 5,
    });

    if (payments.length === 0) {
        return (
            <div className="mt-6 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center">
                <p className="text-sm font-medium text-gray-600">
                    {t('facturas_vacias_titulo') || 'Aún no registramos pagos'}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                    {t('facturas_vacias_detalle') || 'Cuando completes un pago aparecerá aquí tu comprobante.'}
                </p>
            </div>
        );
    }

    return (
        <div className="mt-6 flex flex-col gap-3">
            {payments.map((p) => {
                const currency = p.currency || 'EUR';
                const amountCents = p.amount ?? null;
                const refundCents = p.refundedAmount ?? 0;
                const statusRaw = (p.status || '').toLowerCase();
                const hasRefund = refundCents > 0 || statusRaw.includes('refund');
                const fullRefund = hasRefund && ((amountCents != null && amountCents > 0 && refundCents >= amountCents) || statusRaw === 'refunded');
                const partialRefund = hasRefund && !fullRefund;

                let badgeClass = 'bg-green-100 text-green-700';
                let badgeLabel = t('estado_pagada') || 'Pagada';
                if (fullRefund) {
                    badgeClass = 'bg-red-100 text-red-700';
                    badgeLabel = t('estado_reembolsada') || 'Reembolsada';
                } else if (partialRefund) {
                    badgeClass = 'bg-amber-100 text-amber-700';
                    badgeLabel = t('estado_reembolso_parcial') || 'Reembolso parcial';
                }

                const refundAmountForDisplay = fullRefund
                    ? (refundCents > 0 ? refundCents : amountCents ?? null)
                    : partialRefund
                        ? refundCents
                        : null;

                const refundAmountText = refundAmountForDisplay != null
                    ? formatAmount(refundAmountForDisplay, currency, intlLocale)
                    : null;

                const refundDescription = refundAmountText
                    ? fullRefund
                        ? (t('facturas_reembolso_total', { AMOUNT: refundAmountText }) as string) || `Reembolso total de ${refundAmountText}`
                        : (t('facturas_reembolso_parcial', { AMOUNT: refundAmountText }) as string) || `Reembolso parcial de ${refundAmountText}`
                    : null;

                return (
                    <div
                        key={p.id}
                        className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm"
                    >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <p className="text-sm font-semibold text-gray-900">
                                    {formatAmount(amountCents, currency, intlLocale)}
                                </p>
                                <p className="text-xs text-gray-500">
                                    {formatDate(p.paidAt, intlLocale)}
                                    {p.description ? ` · ${p.description}` : ''}
                                </p>
                                {refundDescription ? (
                                    <p className="mt-1 text-xs text-gray-500">{refundDescription}</p>
                                ) : null}
                            </div>
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}>
                                {badgeLabel}
                            </span>
                        </div>
                        {p.receiptUrl ? (
                            <a
                                href={p.receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-medium text-green-700 underline"
                            >
                                {t('ver_recibo') || 'Ver recibo'}
                            </a>
                        ) : null}
                    </div>
                );
            })}
        </div>
    );
}

function PaymentsSkeleton() {
    return (
        <div className="mt-6 animate-pulse space-y-3" aria-busy="true">
            <div className="h-16 w-full rounded-xl bg-gray-100" />
            <div className="h-16 w-full rounded-xl bg-gray-100" />
        </div>
    );
}

export default async function AccountPage() {
    const supabase = await createSupabaseServerClientReadOnly();

    // Usuario autenticado (validado por el servidor de Auth)
    const { user } = await getServerUser();
    if (!user) redirect('/login');
    const userId = user.id;

    const [seatStatus, meResult, playersResult, subsResult] = await Promise.all([
        getSeatStatus(userId),
        supabase
            .from('users')
            .select('locale, name, surname, phone, created_at, status')
            .eq('id', userId)
            .maybeSingle(),
        supabase
            .from('players')
            .select('id, full_name, created_at')
            .eq('user_id', userId)
            .eq('status', true)
            .order('created_at', { ascending: false }) as unknown as Promise<{ data: RawPlayer[] | null; error: any }>,
        supabase
            .from('subscriptions')
            .select(
                [
                    'id',
                    'status',
                    'amount',
                    'currency',
                    'current_period_end',
                    'created_at',
                    'cancel_at_period_end',
                    'seats',
                    'stripe_subscription_id',
                ].join(','),
            )
            .eq('user_id', userId)
            .order('created_at', { ascending: false }) as unknown as Promise<{ data: RawSub[] | null; error: any }>,
    ]);

    const pendingPlayers = seatStatus.remaining;
    const me = meResult.data;

    if (me && me.status === false) {
        redirect('/logout');
    }

    const { t, locale: appLocale } = await tServer(me?.locale || undefined);
    const intlLocale = intlLocaleTag(appLocale);

    const playersRaw = playersResult.data;
    const playersErr = playersResult.error;
    if (playersErr) {
        console.error('players error', playersErr);
    }

    const players = (playersRaw || []).map(p => ({
        id: p.id,
        display: p.full_name?.trim() || 'Sin nombre',
        created_at: p.created_at || null,
    }));

    // Perfil básico con fallback a metadatos del proveedor
    const first = me?.name || (user.user_metadata as any)?.name || (user.user_metadata as any)?.given_name || '';
    const last = me?.surname || (user.user_metadata as any)?.surname || (user.user_metadata as any)?.family_name || '';
    const email = user.email || (user.user_metadata as any)?.email || '';
    const phone = me?.phone || (user.user_metadata as any)?.phone || '';
    const createdAt = me?.created_at || (user as any)?.created_at || user?.identities?.[0]?.created_at || null;

    const subsRaw = subsResult.data;
    const subsErr = subsResult.error;
    if (subsErr) {
        console.error('subscriptions error', subsErr);
    }

    const subs = (subsRaw || []).map((s) => {
        const start = s.created_at || null;
        const end = s.current_period_end || null;
        const active = isSubscriptionActive(s);

        const amountCents = s.amount == null
        ? null
        : Number(typeof s.amount === 'string' ? s.amount : s.amount);

        return {
            id: s.id,
            amount: amountCents,
            currency: 'EUR',
            start,
            end,
            active,
            cancelAtPeriodEnd: (s as any).cancel_at_period_end === true,
            statusLabel: active
                ? s.cancel_at_period_end
                    ? t('cancelada_fin_periodo') || 'Se cancelará al final del periodo'
                    : t('activo')
                : t('inactivo'),
            stripeSubscriptionId: s.stripe_subscription_id || null,
        };
    });

    const expiryNotice = getSubscriptionExpiryNotice(
        (subsRaw || []).map((s) => ({
            status: s.status,
            current_period_end: s.current_period_end,
        })),
    );

    // Server Action: borrado lógico + invalidación global de sesiones + signOut + redirect
    async function deleteAccount() {
        'use server';

        const supabase = await createSupabaseServerClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) redirect('/login');

        const user_id = user.id;

        // Borrado lógico usando admin: actualizamos por id = uid directamente
        const { getSupabaseAdmin } = await import('@/lib/supabase/admin');
        const admin = getSupabaseAdmin();

        const nowIso = new Date().toISOString();
        const { error: uErr } = await admin
            .from('users')
            .update({ status: false, updated_at: nowIso })
            .eq('id', user_id);
        if (uErr) {
            console.error('deleteAccount: users status update error', uErr);
            redirect('/account?actionError=delete_account');
        }

        const { deactivateUserPlayers } = await import('@/lib/account/deactivateUserPlayers');
        const { error: pErr } = await deactivateUserPlayers(admin, user_id, nowIso);
        if (pErr) console.error('deleteAccount: players update error', pErr);

        // Cancelar suscripciones activas
        const { error: subErr } = await admin
            .from('subscriptions')
            .update({ status: 'cancelled', cancel_at_period_end: true, updated_at: nowIso })
            .eq('user_id', user_id);
        if (subErr) console.error('deleteAccount: subscriptions cancel error', subErr);

        // Borrado lógico de match_media
        const { error: mediaErr } = await admin
            .from('match_media')
            .update({ deleted_at: nowIso })
            .eq('user_id', user_id);
        if (mediaErr) console.error('deleteAccount: match_media delete error', mediaErr);

        // Desvincular teams/competitions por user_id omitido: el esquema usa player_id, no user_id en esas tablas.

        // Invalidación global de sesiones (Admin API; requiere SERVICE_ROLE)
        // Invalida todas las sesiones si el SDK lo soporta; si no, continúa.
        try {
            await admin.auth.admin.signOut(user_id, 'global');
        } catch (e) {
            console.error('deleteAccount: global signOut error', e);
        }

        // Cerrar sesión actual del contexto de esta request
        try {
            await supabase.auth.signOut();
        } catch (e) {
            console.error('deleteAccount: signOut error', e);
        }
        redirect('/logout');
    }

    // Borrado lógico de jugador por id
    async function deletePlayer(playerId: string) {
        'use server';
        const supabase = await createSupabaseServerClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) redirect('/login');

        const { getSupabaseAdmin } = await import('@/lib/supabase/admin');
        const { deleteMatchMediaForMatches } = await import('@/lib/matchMedia/cleanup');
        const admin = getSupabaseAdmin();

        const { data: matchRows } = await admin.from('matches').select('id').eq('player_id', playerId);
        const matchIds = (matchRows ?? []).map((m) => m.id as string);
        if (matchIds.length) {
            await deleteMatchMediaForMatches(admin, user.id, matchIds);
        }

        const { error: playerErr } = await admin
            .from('players')
            .update({ status: false })
            .eq('id', playerId)
            .eq('user_id', user.id);

        if (playerErr) {
            console.error('deletePlayer:', playerErr);
            redirect('/account?actionError=delete_player');
        }

        redirect('/account?actionOk=delete_player');
    }

    return (
        <div>
            <ActionResultBanner />
            <TitleH1>{t('cuenta_mi')}</TitleH1>

            {expiryNotice && (
                <SubscriptionExpiryBanner
                    title={t('suscripcion_aviso_caducidad_titulo')}
                    body={t('suscripcion_aviso_caducidad_cuerpo', {
                        DAYS: String(expiryNotice.daysLeft),
                        DATE: formatDate(expiryNotice.end, intlLocale),
                    })}
                    renewLabel={t('renovar_ahora')}
                    urgency={expiryNotice.urgency}
                />
            )}

            {/* Tarjeta de datos personales */}
            <section className="mt-6 deporteen-surface">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-green-950">{t('datos_personales')}</h2>

                    <Link
                        href="/account/edit"
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-green-800/30 bg-white px-3 text-sm font-semibold text-green-950 hover:bg-green-50"
                    >
                        {/* icono lápiz simple */}
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z" stroke="currentColor" strokeWidth="1.5"/><path d="M14.06 6.19l3.75 3.75" stroke="currentColor" strokeWidth="1.5"/></svg>
                        <span>{t('datos_editar')}</span>
                    </Link>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                        <div className="text-gray-500">{t('nombre_apellidos')}</div>
                        <div className="mt-0.5 font-medium text-gray-900">{[first, last].filter(Boolean).join(' ') || '—'}</div>
                    </div>
                    
                    <div>
                        <div className="text-gray-500">Email</div>
                        <div className="mt-0.5 font-medium text-gray-900">{email || '—'}</div>
                    </div>
          
                    <div>
                        <div className="text-gray-500">{t('telf')}</div>
                        <div className="mt-0.5 font-medium text-gray-900">{phone || '—'}</div>
                    </div>
          
                    <div>
                        <div className="text-gray-500">{t('fecha_alta')}</div>
                        <div className="mt-0.5 font-medium text-gray-900">{formatDate(createdAt, intlLocale)}</div>
                    </div>
                </div>
            </section>

            {/* Tabla de suscripciones */}
            <section className="mt-8 deporteen-surface">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-gray-800">{t('suscripciones')}</h2>
                </div>

                {/* Scroll horizontal en móvil, suave en desktop, inercia iOS */}
                <div
                    className="mt-4"
                >
                    {subs.length === 0 ? (
                        <div>
                            <p className="text-sm text-gray-500">{t('suscripciones_no_registradas')}</p>
                            <Link
                                href="/subscription"
                                className="mt-3 inline-flex items-center rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700"
                            >
                                {t('crear_suscripcion')}
                            </Link>
                        </div>
                    ) : (
                        <table role="table" className="deporteen-stacked-table w-full text-sm">
                            <thead role="rowgroup">
                                <tr role="row" className="text-left text-gray-500">
                                    {/* Columna pegajosa */}
                                    <th role="columnheader" scope="col" className="py-2 pr-4 sticky left-0 z-10 bg-white">{t('estado')}</th>
                                    <th role="columnheader" scope="col" className="py-2 pr-4 text-center">{t('importe')}</th>
                                    <th role="columnheader" scope="col" className="py-2 pr-4 text-center">{t('inicio')}</th>
                                    <th role="columnheader" scope="col" className="py-2 pr-4 text-center">{t('fin')}</th>
                                    <th role="columnheader" scope="col" className="py-2 pr-4 text-center">{t('acciones')}</th>
                                </tr>
                            </thead>

                            <tbody role="rowgroup">
                                {subs.map((s) => (
                                    <tr role="row" key={s.id} className="border-t border-gray-100">
                                        {/* celda pegajosa con sombra lateral sutil */}
                                        <td role="cell"
                                            className="py-3 pr-4"
                                        >
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('estado')}</span>
                                            <span
                                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                                                s.active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                                }`}
                                            >
                                                {s.statusLabel}
                                            </span>
                                        </td>

                                        <td role="cell" className="py-3 pr-4 text-center">
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('importe')}</span>
                                            {s.amount == null || s.amount === 0 ? (
                                              <span className="text-gray-900 font-medium">Free</span>
                                            ) : (
                                              <>
                                                {formatAmount(s.amount, s.currency || 'EUR', intlLocale)}{' '}
                                                <span className="text-gray-400">(IVA incl.)</span>
                                              </>
                                            )}
                                        </td>

                                        <td role="cell" className="py-3 pr-4 text-right">
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('inicio')}</span>{formatDate(s.start, intlLocale)}</td>
                                        <td role="cell" className="py-3 pr-4 text-right">
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('fin')}</span>{formatDate(s.end, intlLocale)}</td>

                                        <td role="cell" className="py-3 pr-4 text-right">
                                            {/* Mantengo tus clases del botón tal cual */}
                                            <form action={renewSubscription}>
                                              <input type="hidden" name="subId" value={s.id} />
                                              <button
                                                type="submit"
                                                className="rounded-xl border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                              >
                                                {t('renovar')}
                                              </button>
                                            </form>
                                        </td>
                                    </tr>
                                 ))}
                            </tbody>
                        </table>
                    )}
                </div>

                <p className="mt-3 text-xs text-gray-500">
                    {t('recibos_ver_question')}{' '}
                    <Link href="/billing/receipts" className="underline">{t('historial_completo_ver')}</Link>.
                </p>
            </section>

            {/* Facturas recientes */}
            <section className="mt-8 deporteen-surface">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h2 className="text-base font-semibold text-gray-900">
                            {t('facturas_recientes') || 'Facturas recientes'}
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            {t('facturas_recientes_detalle') || 'Últimos pagos procesados en tu cuenta.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <form action={openBillingPortal}>
                            <button
                                type="submit"
                                className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path d="M12 3l7 4v10l-7 4-7-4V7l7-4z" stroke="currentColor" strokeWidth="1.5" />
                                </svg>
                                <span>{t('gestionar_en_stripe') || 'Gestionar en Stripe'}</span>
                            </button>
                        </form>
                        <Link
                            href="/billing/receipts"
                            className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            <span>{t('ver_todas_facturas') || 'Ver todas las facturas'}</span>
                        </Link>
                    </div>
                </div>

                <Suspense fallback={<PaymentsSkeleton />}>
                    <AccountRecentPayments
                        userId={userId}
                        userEmail={user.email}
                        intlLocale={intlLocale}
                    />
                </Suspense>
            </section>

            {/* Jugadores registrados */}
            <section className="mt-8 deporteen-surface">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-gray-800">{t('deportistas') || 'Deportistas'}</h2>

                    {pendingPlayers > 0 && (
                        <Link
                            href="/players/new"
                            className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-2 py-1 text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                            </svg>
                            <span>{t('deportista_agregar') || 'Añadir deportista'}</span>
                        </Link>
                    )}
                </div>

                <div
                    className="mt-4"
                >
                    {players.length === 0 ? (
                        <div className="text-sm">
                            {!pendingPlayers && (
                                <p className="text-sm text-gray-500">
                                    {t('sin_deportistas') || 'Todavía no has registrado deportistas.'}
                                </p>
                            )}
                            {pendingPlayers > 0 && (
                                <p className="text-gray-700">
                                    {t('tienes')}{' '}
                                    <span className="font-semibold text-gray-900">{pendingPlayers}</span>{' '}
                                    {pendingPlayers === 1 ? t('deportista_pendiente') : t('deportistas_pendientes')}{' '}
                                    {t('pendientes_alta')}.
                                </p>
                            )}
                        </div>
                    ) : (
                        <table role="table" className="deporteen-stacked-table w-full text-sm">
                            <thead role="rowgroup">
                              <tr role="row" className="text-left text-gray-500">
                                {/* Columna pegajosa */}
                                {/* <th role="columnheader" scope="col" className="py-2 pr-4 sticky left-0 z-10 bg-white">{t('nombre') || 'Nombre'}</th> */}
                                <th role="columnheader" scope="col" className="py-2 pr-4">{t('nombre') || 'Nombre'}</th>
                                <th role="columnheader" scope="col" className="py-2 pr-4 text-center">{t('fecha_alta') || 'Fecha de alta'}</th>
                                <th role="columnheader" scope="col" className="py-2 pr-4 text-center">{t('acciones') || 'Acciones'}</th>
                              </tr>
                            </thead>

                            <tbody role="rowgroup">
                                {players.map((p) => (
                                    <tr role="row" key={p.id} className="border-t border-gray-100">
                                        <td role="cell"
                                            className="py-3 pr-4"
                                        >
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('nombre')}</span>
                                            <span className="font-medium text-gray-900 break-words">{p.display}</span>
                                        </td>
                                        <td role="cell" className="py-3 pr-4 text-right">
                                            <span aria-hidden="true" className="deporteen-cell-label">{t('fecha_alta')}</span>
                                            {formatDate(p.created_at, intlLocale)}
                                        </td>
                                        <td role="cell" className="py-3 pr-4 text-right">
                                            {/* Ver detalle del jugador */}
                                            <Link
                                            href={`/players/${p.id}`}
                                            className="rounded-xl border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap h-[26px]"
                                            >
                                                {t('detalle_ver') || 'Ver detalle'}
                                            </Link>

                                            {/* Eliminar jugador con confirmación */}
                                            <ConfirmDeleteButton
                                                onConfirm={deletePlayer.bind(null, p.id)}          // server action, sin lambdas
                                                label={t('eliminar') || 'Eliminar'}
                                                className="inline-flex items-center rounded-xl bg-red-100 border border-red-300 ml-2 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-200 whitespace-nowrap h-[26px]"
                                                confirmTitle={t('jugador_eliminar_confirmar')}
                                                confirmMessage={t('jugador_eliminar_confirmar_texto')}
                                                confirmCta={t('borrado_confirmar')}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </section>

            {/* Extras de cuenta, opcional: accesos a facturas, portal de pago, etc. */}
            {/*<section className="mt-8 text-xs text-gray-500">
                <p>
                    ¿Necesitas descargar facturas o cambiar el método de pago? Ir a{' '}
                    <Link href="/billing" className="underline">facturación</Link>.
                </p>
            </section>*/}

            {/* Almacenamiento de medios */}
            <Suspense fallback={<div className="mt-8 h-24 animate-pulse rounded-2xl bg-gray-100" />}>
                <StorageSettingsSection locale={intlLocale} />
            </Suspense>

            {/* Cancelación de cuenta (borrado lógico) */}
            <section className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-6 shadow-sm">
                <h2 className="text-base font-semibold text-gray-800">{t('cuenta_cancelar') || 'Cancelar cuenta'}</h2>
                <p className="mt-2 text-sm text-gray-700">
                    {t('cuenta_cancelar_texto') || 'Si cancelas tu cuenta se deshabilitará el acceso y realizaremos un borrado lógico de todos tus datos (se mantendrán ocultos para ti y para otros usuarios, pero seguirán existiendo durante el periodo legal mínimo para auditoría y cumplimiento).'}
                </p>
                <div className="mt-4">
                    <ConfirmDeleteButton onConfirm={deleteAccount} label={t('cancelar') || 'Quiero cancelar mi cuenta'} />
                </div>
            </section>
        </div>
    );
}

// TODO: Re-definir modelo de suscripciones y desglose de IVA una vez cerremos el flujo de pagos.
