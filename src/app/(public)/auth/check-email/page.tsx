'use client';

import Link from 'next/link';
import { Mail } from 'lucide-react';
import PageBackLink from '@/components/PageBackLink';
import { useT } from '@/i18n/I18nProvider';
import TitleH1 from '@/components/TitleH1';

export default function CheckEmailPage() {
  const t = useT();

  return (
    <div className="mx-auto max-w-xl">
      <PageBackLink href="/">{t('volver_inicio')}</PageBackLink>
      <TitleH1>{t('auth_check_email_title')}</TitleH1>
      <section className="deporteen-surface space-y-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-green-100 text-green-900">
            <Mail size={20} aria-hidden="true" />
          </span>
          <p className="text-sm leading-relaxed text-gray-700">{t('auth_check_email_body')}</p>
        </div>
        <Link href="/login" className="flex min-h-11 items-center justify-center rounded-xl bg-green-800 px-3 text-center font-semibold text-white hover:bg-green-950">
          {t('auth_check_email_login')}
        </Link>
      </section>
    </div>
  );
}
