'use client';

import type { ComponentProps } from 'react';
import { useT } from '@/i18n/I18nProvider';
import LegalDoc from '@/components/LegalDoc';
import PageBackLink from '@/components/PageBackLink';
import TitleH1 from '@/components/TitleH1';

export default function LegalPage({ doc, titleKey }: { doc: ComponentProps<typeof LegalDoc>['doc']; titleKey: string }) {
    const t = useT();

    return (
        <div className="mx-auto max-w-3xl">
            <PageBackLink href="/">{t('volver_inicio')}</PageBackLink>
            <TitleH1>{t(titleKey)}</TitleH1>
            <LegalDoc doc={doc} />
        </div>
    );
}
