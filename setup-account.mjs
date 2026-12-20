import {Keypair,StrKey,Horizon} from '@stellar/stellar-sdk'
import fs from 'node:fs'
const server=new Horizon.Server('https://horizon-testnet.stellar.org',{timeout:12000})
let address=process.env.STELLAR_RECIPIENT
if(!address){
 address=Keypair.random().publicKey()
 // One-way Testnet sink. HAYRA never needs the receiving key.
 const env=fs.readFileSync('.env','utf8')
 fs.writeFileSync('.env',env.replace(/^STELLAR_RECIPIENT=$/m,'STELLAR_RECIPIENT='+address))
}
if(address===process.env.ADMIN_WALLET)throw Error('Yönetici ve bağış adresi aynı olamaz.')
if(!StrKey.isValidEd25519PublicKey(address))throw Error('Geçersiz kurum adresi.')
if(process.env.ADMIN_WALLET&&!StrKey.isValidEd25519PublicKey(process.env.ADMIN_WALLET))throw Error('Yönetici adresi geçersiz.')
try{await server.loadAccount(address)}
catch(e){
 if(e.response?.status!==404&&e.name!=='NotFoundError'&&e.constructor.name!=='NotFoundError')throw e
 const r=await fetch('https://friendbot.stellar.org/?addr='+address,{signal:AbortSignal.timeout(30000)})
 if(!r.ok)throw Error('Friendbot hesabı etkinleştiremedi.')
 await server.loadAccount(address)
}
console.log('Kurum Testnet adresi',address)
