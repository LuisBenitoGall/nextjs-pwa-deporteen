import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

type Props = {
    href: string;
    title: string;
    details: string[];
    home: boolean;
    scores: [number | null, number | null];
    icon?: string | null;
};

export default function MatchListItem({ href, title, details, home, scores, icon }: Props) {
    const [mine, theirs] = scores;
    const score = mine !== null && theirs !== null
        ? (home ? [mine, theirs] : [theirs, mine]).join(' – ')
        : '—';

    return (
        <Link href={href} className="flex min-h-16 min-w-0 items-center gap-3 rounded-2xl border border-green-950/10 bg-white p-3 text-gray-900 shadow-sm transition hover:border-green-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700">
            {icon && <Image src={icon} width={36} height={36} alt="" className="size-9 shrink-0 object-contain" />}
            <div className="min-w-0 flex-1">
                <p className="break-words font-bold">{title}</p>
                <p className="break-words text-xs text-gray-600">{details.filter(Boolean).join(' · ')}</p>
            </div>
            <span className="shrink-0 rounded-lg bg-green-50 px-2 py-1 text-sm font-bold tabular-nums text-green-900">{score}</span>
            <ChevronRight className="size-4 shrink-0 text-green-800" aria-hidden="true" />
        </Link>
    );
}
