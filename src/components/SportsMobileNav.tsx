'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, History, UserRound } from 'lucide-react';
import { useT } from '@/i18n/I18nProvider';

export default function SportsMobileNav() {
    const path = usePathname();
    const t = useT();
    const section = path.split('/')[1];
    const isAccount = ['account', 'subscription', 'billing'].includes(section);
    const isHistory = ['players', 'matches', 'gallery'].includes(section) && path !== '/matches/new';
    const hasMatchControls = path.startsWith('/matches/') && path.endsWith('/live');
    if (hasMatchControls || (!isAccount && !isHistory && !['dashboard', 'matches'].includes(section))) return null;

    const destinations = [
        { href: '/dashboard', Icon: House, label: t('mi_panel'), current: path === '/dashboard' },
        { href: '/dashboard#deportistas', Icon: History, label: t('historial'), current: isHistory },
        { href: '/account', Icon: UserRound, label: t('cuenta_mi'), current: isAccount },
    ];

    return (
        <div className="h-[calc(4.5rem+env(safe-area-inset-bottom))] sm:hidden">
            <nav aria-label="DeporTeen" className="fixed inset-x-0 bottom-0 z-30 border-t border-green-950/10 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur">
                <ul className="mx-auto grid max-w-lg grid-cols-3">
                    {destinations.map(({ href, Icon, label, current }) => (
                        <li key={href}>
                            <Link href={href} aria-current={current ? 'page' : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl p-1 text-center text-xs font-semibold focus-visible:outline-2 focus-visible:outline-green-800 ${current ? 'text-green-900' : 'text-gray-600'}`}>
                                <span className={current ? 'rounded-full bg-green-100 px-3 py-1' : 'px-3 py-1'}>
                                    <Icon className="size-5" aria-hidden="true" />
                                </span>
                                {label}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>
        </div>
    );
}
