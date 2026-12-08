import { tServer } from '@/i18n/server';
import TitleH1 from '@/components/TitleH1';

export default async function GuiaRapidaPage() {
  const { t } = await tServer();

  return (
    <article className="deporteen-legal mx-auto max-w-2xl">
      <p className="text-sm font-semibold text-green-800">{t('guia_kicker')}</p>
      <TitleH1>{t('guia_title')}</TitleH1>
      <p>{t('guia_lead_1')}</p>
      <p>{t('guia_lead_2')}</p>

      <section>
        <h2>{t('guia_s1_title')}</h2>
        <p>{t('guia_s1_pwa')}</p>
        <ul className="space-y-2">
          <li>{t('guia_s1_bullet_install')}</li>
          <li>{t('guia_s1_bullet_iphone')}</li>
        </ul>
        <p>{t('guia_s1_browser')}</p>
      </section>

      <section>
        <h2>{t('guia_s2_title')}</h2>
        <ol className="space-y-2">
          <li>{t('guia_s2_step_1')}</li>
          <li>{t('guia_s2_step_2')}</li>
          <li>{t('guia_s2_step_3')}</li>
        </ol>
        <p>{t('guia_s2_sports')}</p>
      </section>

      <section>
        <h2>{t('guia_s3_title')}</h2>
        <p>{t('guia_s3_stats')}</p>
        <p>{t('guia_s3_offline')}</p>
      </section>

      <section>
        <h2>{t('guia_s4_title')}</h2>
        <p>{t('guia_s4_media')}</p>
        <p>{t('guia_s4_storage')}</p>
      </section>

      <section>
        <h2>{t('guia_s5_title')}</h2>
        <p>{t('guia_s5_history')}</p>
        <p>{t('guia_close')}</p>
      </section>
    </article>
  );
}
