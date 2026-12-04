'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import Link from 'next/link';
import MatchListItem from '@/components/MatchListItem';
import SportLabel from '@/components/SportLabel';
import { useT } from '@/i18n/I18nProvider';
import { ChevronLeft, Plus } from 'lucide-react';
import { LIMITS } from '@/config/constants';
import type { CompetitionMatchesInitialPayload } from '@/lib/competitions/loadCompetitionMatchesInitialData';

const CompetitionMatchesChartsPanel = dynamic(() => import('./CompetitionMatchesChartsPanel'), {
  loading: () => <div className="mt-8 py-6 text-sm text-gray-500">…</div>,
});

type Props = {
  playerId: string;
  initial: CompetitionMatchesInitialPayload;
  isActiveSubscription: boolean;
};

export default function MatchesByCompetitionView({
  playerId,
  initial,
  isActiveSubscription,
}: Props) {
  const t = useT();
  const [tab, setTab] = useState<'matches' | 'charts'>('matches');
  const { competition, matches, season, sport } = initial;

  const pageSize = LIMITS.MATCH_LIST_PAGE_SIZE;
  const [visibleCount, setVisibleCount] = useState<number>(pageSize);
  const visibleMatches = matches.slice(0, visibleCount);
  const listTruncated = matches.length > visibleCount;

  const seasonLabel =
    season?.year_start && season?.year_end ? `${season.year_start}-${season.year_end}` : null;

  return (
    <div>
      <header className="space-y-4">
        <Link href={'/players/' + playerId} className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-white px-3 font-semibold text-green-950">
          <ChevronLeft aria-hidden="true" className="size-4" />
          {t('perfil_ver')}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-green-950 p-5 text-white sm:p-6">
          <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-green-100">{t('partidos_competicion')}{seasonLabel && ' · ' + seasonLabel}</p>
              <h1 className="break-words text-2xl font-extrabold">{competition.name}</h1>
            </div>
            <SportLabel sport={sport} size={48} />
          </div>
          {isActiveSubscription && (
            <Link
              href={'/players/' + playerId + '/matches/new?competition=' + competition.id}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-green-100 px-4 font-bold text-green-950 hover:bg-white sm:w-auto"
            >
              <Plus aria-hidden="true" className="size-4" />
              {t('partido_nuevo')}
            </Link>
          )}
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-green-950/10 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('matches')}
          aria-pressed={tab === 'matches'}
          className={'min-h-11 rounded-xl px-2 font-semibold transition ' + (
            tab === 'matches' ? 'bg-green-800 text-white' : 'text-green-950 hover:bg-green-50'
          )}
        >
          {t('partidos')}
        </button>
        <button
          type="button"
          onClick={() => setTab('charts')}
          aria-pressed={tab === 'charts'}
          className={'min-h-11 rounded-xl px-2 font-semibold transition ' + (
            tab === 'charts' ? 'bg-green-800 text-white' : 'text-green-950 hover:bg-green-50'
          )}
        >
          {t('estadisticas')}
        </button>
      </div>

      {listTruncated && tab === 'matches' && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          {t('match_list_truncated', { n: String(visibleMatches.length), total: String(matches.length) })}
        </p>
      )}

      {tab === 'matches' ? (
        <section aria-label={t('partidos')} className="mt-4">
          {matches.length === 0 ? (
            <p className="rounded-2xl bg-white p-4 text-sm text-gray-700">{t('sin_partidos')}</p>
          ) : (
            <ul className="space-y-2">
              {visibleMatches.map(match => (
                <li key={match.id}>
                  <MatchListItem
                    href={'/matches/' + match.id}
                    title={match.rival_team_name || t('equipo_rival')}
                    details={[new Date(match.date_at).toLocaleString(), match.is_home ? t('local') : t('visitante'), match.place || '']}
                    home={match.is_home}
                    scores={[match.my_score, match.rival_score]}
                  />
                </li>
              ))}
            </ul>
          )}
          {listTruncated && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 shadow-sm hover:bg-gray-50"
                onClick={() => setVisibleCount((c) => Math.min(c + pageSize, matches.length))}
              >
                {t('match_list_load_more', {
                  shown: String(visibleMatches.length),
                  total: String(matches.length),
                })}
              </button>
            </div>
          )}
        </section>
      ) : (
        <CompetitionMatchesChartsPanel matches={matches} sport={sport} />
      )}
    </div>
  );
}
