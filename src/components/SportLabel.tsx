import Image from 'next/image';
import { getSportIconPath, SPORTS } from '@/lib/sports';

type Sport = { name?: string | null; slug?: string | null; icon?: string };

export default function SportLabel({
    sport,
    size = 52,
}: {
    sport?: Sport | null;
    size?: number;
}) {
    if (!sport) return null;

    const icon = sport.icon || getSportIconPath(sport.slug || sport.name || undefined);
    const name = sport.name || SPORTS.find(entry => entry.icon === icon)?.name;
    if (!name) return null;

    return (
        <span className="inline-flex min-w-0 shrink-0 flex-col items-center gap-1 sm:flex-row sm:gap-2">
            {icon && <Image src={icon} width={size} height={size} alt="" className="shrink-0 rounded-xl bg-white p-1 object-contain sm:order-last" />}
            <span className="max-w-20 break-words text-center text-xs font-semibold leading-tight sm:max-w-28 sm:text-right sm:text-sm">
                {name}
            </span>
        </span>
    );
}
