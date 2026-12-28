import { levels, checks } from '@/lib/challenges'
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
  const count = participants.length
  function met(item: string): boolean {
    if (item === 'security') return checks.every(met)
    if (item === 'users5') return allParticipants.length >= 5
    if (item.startsWith('users')) return count >= Number(item.slice(5))
    return !!proofs[item]
  }
  return (
    <>
      <p>{t('proofHint')}</p>
      {!security && (
        <details>
          <summary>
            {t('verified')} · {count} / 30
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
      {(security ? [checks] : levels).map((items, i) => (
        <article key={i}>
          <h4>
            {security ? t('security') : ['🟢 Green Belt', '🔵 Blue Belt', '⚫ Black Belt'][i]} ·{' '}
            {items.filter(met).length}/{items.length}
          </h4>
          <progress max={items.length} value={items.filter(met).length} />
          {items.map((item) => (
            <details key={item}>
              <summary>
                {met(item) ? '✓' : '○'} {t(item)}
              </summary>
              {item.startsWith('users') ? (
                item === 'users5' ? (
                  allParticipants.length
                ) : (
                  count
                )
              ) : item === 'security' ? (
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
      ))}
    </>
  )
}
