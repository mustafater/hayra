import type { Session } from './use-session'

export function Footer({ url, t }: Pick<Session, 'url' | 't'>) {
  return <footer>
    <div className="wrap bar siteFooter">
      <a href={url('')} className="brand"><img width="42" height="42" alt="" src="/icon.svg"/>HAYRA</a>
      <span>{t('Bir niyet, bin iyilik.')}</span>
      <div className="policyLinks">
        <a href={url('/privacy')}>{t('legal.privacy')}</a>
        <a href={url('/terms')}>{t('legal.terms')}</a>
        <a href={url("/help")}>{t("help.title")}</a>
      </div>
      <a href="#">{t('Yukarı ↑')}</a>
    </div>
  </footer>
}
