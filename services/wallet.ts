import {db, random, json, fail, origin, auth, context, walletLogin} from '../lib/accounts'
import {NextRequest} from 'next/server'
import {Account, Keypair, Networks, TransactionBuilder, Operation, Transaction, BASE_FEE, StrKey} from '@stellar/stellar-sdk'

const net=Networks.TESTNET
function account(s:string){return typeof s==='string'&&StrKey.isValidEd25519PublicKey(s)}
type Context=Awaited<ReturnType<typeof context>>

export async function wallet(req:NextRequest,b:Record<string,any>,ctx:Context){
 const {user,admin,profile,addresses,googleId,devMail}=ctx
 if(b.action==='challenge'){
 if(!account(b.address))return fail('Stellar adresi geçersiz.')
 await db.token.deleteMany({where:{expires:{lt:new Date()}}})
 if(await db.token.count({where:{wallet:b.address,kind:'login'}})>=8)return fail('Lütfen iki dakika bekleyin.',429)
 // An ephemeral, unfunded source with no source signature prevents a login being submitted as a payment.
 const tx=new TransactionBuilder(new Account(Keypair.random().publicKey(),'0'),{fee:BASE_FEE,networkPassphrase:net})
 .addOperation(Operation.manageData({source:b.address,name:new URL(origin).host+' auth',value:random()})).setTimeout(120).build()
 await db.token.create({data:{id:tx.hash().toString('hex'),wallet:b.address,kind:'login',memberId:user?.id,expires:new Date(Date.now()+120000)}})
 return json({xdr:tx.toXDR()})
 }
 if(b.action==='login'){
 const tx=new Transaction(b.xdr,net)
 const id=tx.hash().toString('hex')
 const login=await db.token.findUnique({where:{id}})
 if(!login||login.kind!=='login'||!tx.signatures.some(s=>Keypair.fromPublicKey(login.wallet).verify(tx.hash(),s.signature())))return fail('İmza doğrulanamadı.',401)
 const used=await db.token.deleteMany({where:{id,expires:{gt:new Date()}}})
 if(!used.count)return fail('Oturum isteğinin süresi doldu.',401)
 return walletLogin(login.wallet,ctx,login.memberId)
 }
 return fail('Geçersiz istek')
}
