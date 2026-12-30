import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { Keypair, StrKey, Transaction } from '@stellar/stellar-sdk'
import type { Escrow, EscrowOp } from '@prisma/client'
import { db, context, digest, fail, json, random } from '../lib/accounts'
import { mailKey } from '../lib/mail'
import { allocate, type Relative, type Allocation } from '../lib/shares'
import { consent, quote } from '../lib/domain.mjs'
import { contracts, isV2, contractId, net, prepareCall, server, settings, snapshot } from '../lib/escrow-chain'
import { translate } from '../lib/i18n'

type Session = Awaited<ReturnType<typeof context>>
type Input = Record<string, any>
type Details = {
  family: Allocation[]
  expert: boolean
  lang: string
  salt: string
  version: number
  title: string
  count: number
  name: string | null
  proxy: string | null
  terms: string
}
const secret = () => Buffer.from(hkdfSync('sha256', mailKey(), Buffer.alloc(0), 'hayra-escrow-v1', 32))
function seal(id: string, data: unknown) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', secret(), iv)
  cipher.setAAD(Buffer.from(id))
  const body = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}
function open<T>(id: string, encrypted: string): T {
  const data = Buffer.from(encrypted, 'base64')
  const cipher = createDecipheriv('aes-256-gcm', secret(), data.subarray(0, 12))
  cipher.setAAD(Buffer.from(id))
  cipher.setAuthTag(data.subarray(12, 28))
  return JSON.parse(Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString())
}
const details = (d: Escrow) => open<Details>(d.id, d.encrypted)
const commitment = (id: string, data: unknown) => digest(id + JSON.stringify(data))
const notice = (id: string, message: string) => ({ id: id + ':' + message, escrowId: id, message })
const reviewer = (ctx: Session) =>
  !!process.env.HAYRA_REVIEWER &&
  ctx.signedWallet === process.env.HAYRA_REVIEWER &&
  ctx.addresses.includes(process.env.HAYRA_REVIEWER)
const allowed = (ctx: Session, d: Escrow) => ctx.user?.id === d.owner && ctx.addresses.includes(d.donor)
export function validateFamily(input: Relative[], donor: string, amount: string, expert: boolean) {
  const used = new Set([
    donor,
    process.env.ADMIN_WALLET,
    process.env.STELLAR_RECIPIENT,
    process.env.HAYRA_REVIEWER,
  ])
  if (!Array.isArray(input) || input.length > 12) throw Error('family')
  const family = input.map((p) => {
    const address = p.address.trim()
    const email = p.email.trim()
    const name = p.name.trim()
    if (
      !StrKey.isValidEd25519PublicKey(address) ||
      used.has(address) ||
      !name ||
      name.length > 100 ||
      email.length > 254 ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    )
      throw Error('family')
    used.add(address)
    return { address, name, email, relation: p.relation, units: p.units }
  })
  return allocate(family, amount, expert)
}
async function saveDraft(ctx: Session, b: Input) {
  const user = ctx.user
  const donor = user?.primary
  if (!user || !donor || !ctx.addresses.includes(donor)) return fail('Önce cüzdan bağlayın.')
  if (typeof b.campaign !== 'string' || b.accept !== true) return fail('Aile bilgilerini kontrol edin.')
  const campaign = await db.campaign.findUnique({ where: { id: b.campaign } })
  if (!campaign?.active) return fail('Kampanya kapalı.')
  const id = digest(random())
  let q, family
  if (
    [process.env.HAYRA_REVIEWER, process.env.ADMIN_WALLET, process.env.STELLAR_RECIPIENT].includes(
      donor,
    )
  )
    return fail('Bağış için farklı bir cüzdan seçin.')
  const expert = b.expert === true
  try {
    q = quote(campaign, b)
    family = validateFamily(b.family, donor, q.amount, expert)
  } catch {
    return fail('Aile bilgilerini kontrol edin.')
  }
  if (q.amount !== b.expected) return fail('Tutar değişti. Sayfayı yenileyin.')
  const info: Details = {
    family,
    expert,
    lang: b.lang,
    salt: random(),
    version: 1,
    title: campaign.title,
    name: q.name,
    count: q.count,
    proxy: campaign.proxy ? translate(b.lang, consent) : null,
    terms: translate(b.lang, 'escrowTerms'),
  }
  const state = expert ? 'expert' : 'pending'
  await db.escrow.create({
    data: {
      id,
      donor,
      campaign: campaign.id,
      country: campaign.country,
      dispatchCountry: campaign.dispatchCountry,
      amount: q.amount,
      owner: user.id,
      contract: contractId(),
      state,
      encrypted: seal(id, info),
      consent: commitment(id, info),
      notices: { create: { id: id + ':' + state, message: state } },
    },
  })
  return json({ id })
}
export async function sync(d: Escrow) {
  if (!d.contract || !contracts().includes(d.contract)) return
  const status = await snapshot(d)
  if (!status || status.ledger <= d.ledger) return
  const { plan, ...fields } = status
  let encrypted = d.encrypted
  if (status.consent !== d.consent) {
    const op = await db.escrowOp.findFirst({
      where: { escrowId: d.id, action: 'update_beneficiaries', commitment: status.consent },
    })
    if (!op?.encrypted) throw Error('Unknown plan')
    encrypted = op.encrypted
  }
  const info = open<Details>(d.id, encrypted)
  if (
    commitment(d.id, info) !== status.consent ||
    plan.length !== info.family.length ||
    plan.some(([a, n], i) => a !== info.family[i].address || n !== BigInt(info.family[i].stroops))
  )
    throw Error('Mismatch')
  await db.$transaction(async (tx) => {
    const updated = await tx.escrow.updateMany({
      where: { id: d.id, ledger: { lt: status.ledger } },
      data: { ...fields, encrypted },
    })
    if (!updated.count) return
    const messages = [status.state]
    if (status.proof) messages.push('evidence')
    for (const message of messages) {
      const n = notice(d.id, message)
      await tx.escrowNotice.upsert({ where: { id: n.id }, create: n, update: {} })
    }
  })
}
export async function reconcile(op: EscrowOp) {
  const result = await server.getTransaction(op.hash)
  if (result.status === 'NOT_FOUND') return false
  await db.escrowOp.update({ where: { hash: op.hash }, data: { status: result.status } })
  return result.status === 'SUCCESS'
}
async function list(ctx: Session, admin: boolean) {
  const review = reviewer(ctx)
  if (admin && !ctx.adminWallet) return fail('Yetki gerekli.', 403)
  const rows = await db.escrow.findMany({
    where: admin
      ? {}
      : review
        ? {
            OR: [
              { owner: ctx.user!.id },
              { state: { in: ['expert', 'review', 'appeal', 'disputed'] } },
            ],
          }
        : { owner: ctx.user!.id },
    include: {
      notices: { orderBy: { created: 'desc' } },
      operations: { orderBy: { created: 'desc' } },
    },
    orderBy: { created: 'desc' },
  })
  return json({
    configured: !!settings(),
    rows: rows.map((d) => {
      const owner = allowed(ctx, d)
      const info = details(d)
      const canRead =
        owner ||
        (review && ['expert', 'review', 'appeal', 'disputed'].includes(d.state)) ||
        (admin && ['review', 'appeal', 'disputed'].includes(d.state))
      const documents = d.operations.filter(
        (o) =>
          o.encrypted &&
          ((o.action === 'evidence' && o.commitment === d.proof) ||
            (o.action === 'report_death' && o.commitment === d.report && canRead)),
      )
      return {
        id: d.id,
        amount: d.amount,
        campaign: d.campaign,
        donor: d.donor,
        state: d.state,
        owner,
        review: review && !owner,
        due: d.due,
        expires: d.expires,
        appeal: d.appeal,
        dual: isV2(d.contract),
        proof: d.proof,
        consent: d.consent,
        family: canRead ? info.family : [],
        expert: info.expert,
        terms: info.terms,
        title: info.title,
        proxy: info.proxy,
        name: owner || admin ? info.name : null,
        count: info.count,
        documents: documents.map((o) => ({ action: o.action, hash: o.hash })),
        notices: d.notices.map((n) => ({ message: n.message, created: n.created })),
        history: d.operations.map(({ action, actor, hash, status, created }) => ({
          action,
          actor,
          hash,
          status,
          created,
        })),
      }
    }),
  })
}
export async function escrow(ctx: Session, b: Input) {
  if (!ctx.user && !ctx.adminWallet) return fail('Üyelik ve giriş gerekli.', 401)
  if (b.command === 'list') return list(ctx, b.admin === true || !ctx.user)
  if (b.command === 'save') return saveDraft(ctx, b)
  if (typeof b.id !== 'string') return fail('Kayıt seçin.')
  let d = await db.escrow.findUnique({ where: { id: b.id } })
  if (!d) return fail('Kayıt bulunamadı.')
  const owner = allowed(ctx, d)
  const review = reviewer(ctx) && !owner
  const admin = !!ctx.adminWallet
  if (
    !owner &&
    !admin &&
    !(review && ['expert', 'review', 'disputed', 'appeal', 'return'].includes(d.state))
  )
    return fail('Yetki gerekli.', 403)
  if (b.command === 'document') {
    const op = await db.escrowOp.findFirst({ where: { hash: String(b.hash), escrowId: d.id } })
    if (
      !op?.encrypted ||
      !(
        (op.action === 'evidence' && op.commitment === d.proof) ||
        (op.action === 'report_death' && op.commitment === d.report)
      )
    )
      return fail('Yetki gerekli.', 403)
    return json(open(d.id, op.encrypted))
  }
  if (
    b.command === 'approve' &&
    review &&
    d.state === 'expert' &&
    b.confirmReview === true &&
    d.consent === b.consentHash
  ) {
    await db.$transaction(async (tx) => {
      const update = await tx.escrow.updateMany({
        where: { id: d!.id, state: 'expert' },
        data: { state: 'pending' },
      })
      if (update.count) {
        await tx.adminEvent.create({
          data: { actor: process.env.HAYRA_REVIEWER!, action: 'expert:' + d!.id, memberId: d!.owner },
        })
        await tx.escrowNotice.create({ data: notice(d!.id, 'pending') })
      }
    })
    return json({ ok: true })
  }
  if (!settings()) return fail('Soroban yapılandırması gerekli.', 503)
  if (b.command === 'sync') {
    for (const op of await db.escrowOp.findMany({ where: { escrowId: d.id, status: 'sent' } }))
      await reconcile(op)
    await sync(d)
    return json({ ok: true })
  }
  if (b.command === 'submit') {
    const tx = new Transaction(b.xdr, net)
    const hash = tx.hash().toString('hex')
    const op = await db.escrowOp.findUnique({ where: { hash } })
    if (
      !op ||
      op.escrowId !== d.id ||
      op.actor !== tx.source ||
      op.expires <= new Date() ||
      !(
        (admin && op.actor === ctx.adminWallet) ||
        (owner && op.actor === d.donor) ||
        (review && op.actor === process.env.HAYRA_REVIEWER)
      ) ||
      !tx.signatures.some((s) => Keypair.fromPublicKey(op.actor).verify(tx.hash(), s.signature()))
    )
      return fail('İşlem veya imza eşleşmiyor.', 403)
    const lock = await db.escrowOp.updateMany({
      where: { hash, status: 'prepared' },
      data: { status: 'sent' },
    })
    if (lock.count) {
      const res = await server.sendTransaction(tx)
      if (res.status === 'ERROR')
        await db.escrowOp.update({ where: { hash }, data: { status: 'FAILED' } })
    }
    for (let i = 0; i < 6; i++) {
      if (await reconcile(op)) {
        await sync(d)
        return json({ hash })
      }
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
    return fail('Zincir durumunu sorgulayın.', 409)
  }
  if (b.command !== 'prepare' || typeof b.method !== 'string') return fail('Geçersiz istek')
  const action = b.method
  const donorActions = [
    'create_donation',
    'deposit',
    'update_beneficiaries',
    'confirm_completion',
    'refund',
    'dispute',
  ]
  let actor = ''
  if (owner && donorActions.includes(action)) actor = d.donor
  if (review && ['verify_death', 'reject_report', 'dispute'].includes(action))
    actor = process.env.HAYRA_REVIEWER!
  if (admin && ['report_death', 'evidence', 'dispute', 'distribute'].includes(action))
    actor = ctx.adminWallet!
  if (action === 'create_donation' && d.state !== 'pending') return fail('Uzman incelemesi gerekli.')
  if (action === 'confirm_completion' && (!d.proof || b.proofHash !== d.proof))
    return fail('Zincir durumunu sorgulayın.', 409)
  if (!actor || b.accept !== true || d.consent !== b.consentHash) return fail('Yetki gerekli.', 403)
  if (!d.contract && d.state === 'pending')
    d = await db.escrow.update({ where: { id: d.id }, data: { contract: contractId() } })
  const info = details(d)
  let encrypted: string | null = null
  let hash = d.consent
  if (action === 'update_beneficiaries') {
    if (info.expert || d.state !== 'draft') return fail('Uzman incelemesi gerekli.')
    try {
      info.family = validateFamily(b.family, d.donor, d.amount, false)
    } catch {
      return fail('Aile bilgilerini kontrol edin.')
    }
    info.salt = random()
    encrypted = seal(d.id, info)
    hash = commitment(d.id, info)
  }
  if (action === 'deposit' || action === 'create_donation') {
    const campaign = await db.campaign.findUnique({ where: { id: d.campaign } })
    if (
      !campaign?.active ||
      campaign.proxy !== !!info.proxy ||
      (campaign.price && Number(d.amount) !== campaign.price * info.count)
    )
      return fail('Kampanya kapalı.')
  }
  if (action === 'evidence' || action === 'report_death') {
    if (typeof b.pdf !== 'string' || !b.pdf.startsWith('JVBERi0') || b.pdf.length > 2800000)
      return fail('PDF gerekli.')
    const document = { pdf: b.pdf, salt: random() }
    encrypted = seal(d.id, document)
    hash = commitment(d.id, document)
  }
  if (
    action === 'verify_death' &&
    (!d.report ||
      !b.confirmReview ||
      !(await db.escrowOp.findFirst({
        where: {
          escrowId: d.id,
          action: 'report_death',
          commitment: d.report,
          encrypted: { not: null },
        },
      })))
  )
    return fail('Uzman incelemesi gerekli.')
  const tx = await prepareCall(d, actor, action, info.family, hash)
  const txHash = tx.hash().toString('hex')
  await db.escrowOp.upsert({
    where: { hash: txHash },
    update: {},
    create: {
      hash: txHash,
      actor,
      action,
      escrowId: d.id,
      encrypted,
      commitment: hash,
      expires: new Date(Date.now() + 180000),
    },
  })
  const proposal=isV2(d.contract)&&['evidence','confirm_completion'].includes(action)?
    [d.id, settings()!.charity, d.amount+' XLM', action==='evidence'?hash:d.proof,d.due!.toISOString()]:null
  return json({ proposal, actor, xdr: tx.toXDR(), contract: d.contract, fee: tx.fee })
}
