import PageBackLink from '@/components/PageBackLink';

export default function BillingPageHeader({
    title,
    description,
    backLabel,
}: {
    title: string;
    description?: string;
    backLabel?: string;
}) {
    return (
        <div className="space-y-3">
            {backLabel && <PageBackLink href="/account">{backLabel}</PageBackLink>}
            <header className="space-y-2 rounded-3xl bg-green-950 p-5 text-white sm:p-6">
                <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
                {description && <p className="max-w-2xl text-sm leading-relaxed text-green-100">{description}</p>}
            </header>
        </div>
    );
}
