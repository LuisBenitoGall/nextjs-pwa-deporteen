'use client';

import SportLabel from '@/components/SportLabel';
import Link from 'next/link';
import { ArrowDownRight, ChevronRight, Equal, Trophy } from 'lucide-react';
import { useT } from '@/i18n/I18nProvider';

type Props = {
    href: string;
    title: string;
    details: string[];
    home: boolean;
    scores: [number | null, number | null];
    sport?: { name?: string | null; slug?: string | null } | null;
};

const outcomeStyles = {
    win: { label: 'partido_victoria', Icon: Trophy, color: 'bg-green-100 text-green-950' },
    loss: { label: 'partido_derrota', Icon: ArrowDownRight, color: 'bg-rose-100 text-rose-950' },
    draw: { label: 'partido_empate', Icon: Equal, color: 'bg-amber-100 text-amber-950' },
} as const;

export default function MatchListItem({ href, title, details, home, scores, sport }: Props) {
    const t = useT();
    const [mine, theirs] = scores;
    const score = mine !== null && theirs !== null
        ? (home ? [mine, theirs] : [theirs, mine]).join(' – ')
        : '—';
    const outcome = mine === null || theirs === null
        ? null
        : outcomeStyles[mine > theirs ? 'win' : mine < theirs ? 'loss' : 'draw'];
    const outcomeLabel = outcome ? t(outcome.label) : null;

    return (
        <Link href={href} className="flex min-h-16 min-w-0 items-center gap-3 rounded-2xl border border-green-950/10 bg-white p-3 text-gray-900 shadow-sm transition hover:border-green-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700">
            <SportLabel sport={sport} size={36} />
            <div className="min-w-0 flex-1">
                <p className="break-words font-bold">{title}</p>
                <p className="break-words text-xs text-gray-600">{details.filter(Boolean).join(' · ')}</p>
            </div>
            <span className="flex shrink-0 flex-col items-center gap-1">
                <span className="rounded-lg bg-green-50 px-2 py-1 text-sm font-bold tabular-nums text-green-900">{score}</span>
                {outcome && outcomeLabel && (
                    <span
                        role="img"
                        aria-label={outcomeLabel}
                        title={outcomeLabel}
                        className={'inline-grid size-5 shrink-0 place-items-center rounded-full ' + outcome.color}
                    >
                        <outcome.Icon aria-hidden="true" className="size-3" />
                    </span>
                )}
            </span>
            <ChevronRight className="size-4 shrink-0 text-green-800" aria-hidden="true" />
        </Link>
    );
}
