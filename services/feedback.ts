import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { StrKey } from '@stellar/stellar-sdk'
import { mailKey } from '../lib/mail'
import { db, digest } from '../lib/accounts'
import { columns } from '../lib/challenges'
const secret = () => Buffer.from(hkdfSync('sha256', mailKey(), Buffer.alloc(0), 'hayra-feedback-v1', 32))
export function seal(id: string, data: unknown) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', secret(), iv)
  cipher.setAAD(Buffer.from(id))
  const body = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}
export function open<T>(id: string, encrypted: string): T {
  const data = Buffer.from(encrypted, 'base64')
  const cipher = createDecipheriv('aes-256-gcm', secret(), data.subarray(0, 12))
  cipher.setAAD(Buffer.from(id))
  cipher.setAuthTag(data.subarray(12, 28))
  return JSON.parse(Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString())
}
export function parseResponses(sheet: unknown[][]) {
  if (!Array.isArray(sheet) || sheet.length < 2 || sheet.length > 501) throw Error()
  const fields = columns.map((c) => sheet[0].indexOf(c))
  if (fields.includes(-1)) throw Error()
  return sheet.slice(1).map((row) => {
    const [name, email, wallet, r, e, issues, suggestions, publish] = fields.map((i) =>
      String(row[i] ?? '').trim(),
    )
    if (
      !name ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      !StrKey.isValidEd25519PublicKey(wallet) ||
      ![r, e].every((v) => /^[1-5]$/.test(v)) ||
      !['Yes', 'No'].includes(publish)
    )
      throw Error()
    const id = digest(JSON.stringify([name, email, wallet, r, e, issues, suggestions, publish]))
    return {
      id,
      wallet,
      rating: Number(r),
      ease: Number(e),
      consent: publish === 'Yes',
      notes: seal(id, { name, email, issues, suggestions }),
    }
  })
}
export async function feedback() {
  const rows = await db.feedback.findMany({ orderBy: { created: 'desc' } })
  return rows.map(({ notes, ...row }) => ({ ...row, ...open<object>(row.id, notes) }))
}
export async function saveFeedback(body: any) {
  if (body.sheet)
    return db.feedback.createMany({ data: parseResponses(body.sheet), skipDuplicates: true })
  const { id, status, commit } = body
  if (
    !['open', 'verified', 'done'].includes(status) ||
    typeof id !== 'string' ||
    (status === 'done' &&
      !(
        typeof commit === 'string' &&
        /^https:\/\/github\.com\/mustafater\/hayra\/commit\/[a-f0-9]{7,40}$/i.test(commit)
      ))
  )
    throw Error()
  // A completed iteration cannot implicitly verify a new participant.
  return db.feedback.update({
    where: { id, ...(status === 'done' ? { status: { in: ['verified', 'done'] } } : {}) },
    data: { status, commit: status === 'done' ? commit : null },
    select: { id: true },
  })
}
