import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

export default function PageBackLink({ href, children }: { href: string; children: string }) {
    return (
        <Link href={href} className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-white px-3 text-sm font-bold text-green-950 hover:bg-green-50">
            <ChevronLeft size={18} className="shrink-0" aria-hidden="true" />
            {children}
        </Link>
    );
}
