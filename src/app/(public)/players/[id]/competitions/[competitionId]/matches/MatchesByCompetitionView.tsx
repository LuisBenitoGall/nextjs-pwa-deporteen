'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import Link from 'next/link';
import MatchListItem from '@/components/MatchListItem';
import { getSportIconPath } from '@/lib/sports';
import Image from 'next/image';
import { useT } from '@/i18n/I18nProvider';
import TitleH1 from '@/components/TitleH1';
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

  const sportIcon = getSportIconPath(sport?.name || undefined);
  const pageSize = LIMITS.MATCH_LIST_PAGE_SIZE;
  const [visibleCount, setVisibleCount] = useState<number>(pageSize);
  const visibleMatches = matches.slice(0, visibleCount);
  const listTruncated = matches.length > visibleCount;

  const seasonLabel =
    season?.year_start && season?.year_end ? `${season.year_start}-${season.year_end}` : null;

  return (
    <div>
      <div className="flex items-start gap-3">
      {sportIcon && <Image src={sportIcon} width={48} height={48} alt={sport?.name || ''} className="size-12 shrink-0 object-contain" />}
      <TitleH1>
        {t('partidos_competicion') || 'Partidos'}: {competition.name}
        {seasonLabel ? <span className="text-gray-500"> {seasonLabel}</span> : null}
      </TitleH1>
      </div>

      {listTruncated && tab === 'matches' && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {t('match_list_truncated', { n: String(visibleMatches.length), total: String(matches.length) })
            || `Mostrando los primeros ${visibleMatches.length} de ${matches.length} partidos.`}
        </p>
      )}

      <div className="mb-6 flex gap-2 flex-wrap">
        <Link href={'/players/' + playerId} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-green-800/20 bg-white px-3 font-semibold text-green-950">
          <span aria-hidden="true">‹</span> {t('perfil_ver')}
        </Link>

        {isActiveSubscription && (
          <Link
            href={'/players/' + playerId + '/matches/new?competition=' + competition.id}
            className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-sm text-white font-bold hover:bg-green-700"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            </svg>
            <span>{t('partido_nuevo')}</span>
          </Link>
        )}

        <button
          type="button"
          onClick={() => setTab('matches')}
          aria-pressed={tab === 'matches'}
          className={`font-semibold px-3 py-2 rounded-lg transition ${
            tab === 'matches'
              ? 'bg-green-600 hover:bg-green-700 text-white shadow'
              : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 shadow-sm'
          }`}
        >
          {t('partidos')}
        </button>

        <button
          type="button"
          onClick={() => setTab('charts')}
          aria-pressed={tab === 'charts'}
          className={`font-semibold px-3 py-2 rounded-lg transition ${
            tab === 'charts'
              ? 'bg-green-600 hover:bg-green-700 text-white shadow'
              : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 shadow-sm'
          }`}
        >
          {t('estadisticas')}
        </button>
      </div>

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
