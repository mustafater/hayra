import { projectChecks, checks } from '@/lib/insights'
export function Proofs({
  security,
  t,
  proofs,
  participants,
  allParticipants,
  save,
}: {
  security: boolean
  t: (k: string) => string
  proofs: Record<string, string>
  participants: string[]
  allParticipants: string[]
  save: (b: object) => Promise<void>
}) {
  const items = security ? checks : projectChecks
  function met(item: string): boolean {
    if (item === 'security') return checks.every(met)
    return !!proofs[item]
  }
  return (
    <>
      <p>{t('proofHint')}</p>
      {!security && (
        <details>
          <summary>
            {t('verified')} · {allParticipants.length} · {t('activeMonth')} · {participants.length}
          </summary>
          {allParticipants.map((w) => (
            <p key={w}>
              <a
                href={'https://stellar.expert/explorer/testnet/account/' + w}
                target="_blank"
                rel="noreferrer"
              >
                <bdi>{w}</bdi> ↗
              </a>
            </p>
          ))}
        </details>
      )}
      <article>
        <h4>
          {t(security ? 'security' : 'projectChecks')} ·{' '}
          {items.filter(met).length}/{items.length}
        </h4>
        <progress max={items.length} value={items.filter(met).length} />
        {items.map((item) => (
          <details key={item}>
            <summary>
              {met(item) ? '✓' : '○'} {t(item)}
            </summary>
            {item === 'security' ? (
              checks.filter(met).length + '/' + checks.length
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void save({ item, link: new FormData(e.currentTarget).get('link') })
                }}
              >
                <input
                  aria-label={t(item)}
                  type="url"
                  name="link"
                  placeholder="https://"
                  defaultValue={proofs[item] || ''}
                  key={proofs[item] || '-'}
                />
                <button>{t('saveProof')}</button>
                {proofs[item] && (
                  <a href={proofs[item]} rel="noreferrer" target="_blank">
                    ↗
                  </a>
                )}
              </form>
            )}
          </details>
        ))}
      </article>
    </>
  )
}
