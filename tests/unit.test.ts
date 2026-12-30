import {it,expect} from 'vitest'
import {quote,matches} from '../lib/domain.mjs'
const campaign={active:true}
it('virgül ve hassasiyet',()=>expect(quote(campaign,{amount:'1,25'}).amount).toBe('1.2500000'))
it.each(['0','-1','1e3','0.12345678','','Infinity'])('geçersiz tutar %s',amount=>expect(()=>quote(campaign,{amount})).toThrow())
it('kapalı kampanya',()=>expect(()=>quote({active:false},{amount:1})).toThrow())
it('vekâlet ve fiyat',()=>{
 const c={...campaign,proxy:true,shares:true,price:75}
 const data={name:'Örnek',count:2,amount:1,consent:true}
 expect(quote(c,data).amount).toBe('150.0000000')
 for(const invalid of [{count:8},{count:1.2},{consent:false},{name:' '}])expect(()=>quote(c,{...data,...invalid})).toThrow()
})
it('yalnızca beklenen ödeme kabul edilir',()=>{
 const d={hash:'h',wallet:'w',recipient:'r',amount:'1.0000000'}
 const tx={hash:'h',successful:true,source_account:'w',operation_count:1}
 const op={type:'payment',from:'w',to:'r',asset_type:'native',amount:d.amount}
 expect(matches(d,tx,op)).toBe(true)
 for(const invalid of [{hash:'b'},{successful:false},{source_account:'b'},{operation_count:2}])expect(matches(d,{...tx,...invalid},op)).toBe(false)
 for(const invalid of [{from:'a'},{to:'a'},{asset_type:'credit_alphanum4'},{amount:'2.0000000'},{type:'manage_data'}])expect(matches(d,tx,{...op,...invalid})).toBe(false)
})

import {languages,preferred,translate} from '../lib/i18n'
import {acceptsOrigin,resolveOrigin} from '../lib/origin'
import tr from '../locales/tr.json'
it('hesap, cihaz, tarayıcı ve varsayılan dil sırası',()=>{
 expect(preferred('es','ar','en')).toBe('es')
 expect(preferred(null,'ar','en')).toBe('ar')
 expect(preferred(null,undefined,'de, es;q=0.3, en-US;q=0.8')).toBe('en')
 expect(preferred(null,undefined,'de, ar;q=0')).toBe('tr')
})
it('geliştirme portu otomatik değişse de kaynak denetimi doğru kalır',()=>{
 expect(resolveOrigin('http://localhost:3000','3001','development')).toBe('http://localhost:3001')
 expect(resolveOrigin('https://hayra.example','3001','development')).toBe('https://hayra.example')
 expect(resolveOrigin('http://localhost:3100','3001','production')).toBe('http://localhost:3100')
})
it.each(languages)('%s sözlüğü eksiksiz',lang=>{
 const entries=require('../locales/'+lang+'.json')
 expect(Object.keys(entries).sort()).toEqual(Object.keys(tr).sort())
 for(const key of Object.keys(tr))expect(translate(lang,key).trim()).toBeTruthy()
})

it('Yönetici bağlantısı yalnızca oturumda imzalanan bağlı yönetici cüzdanına görünür',async()=>{
 const {vi}=await import('vitest')
 const {db,sessionContext}=await import('../lib/accounts')
 const lookup=vi.spyOn(db.token,'findFirst')
 vi.stubEnv('ADMIN_WALLET','owner')
 try{
  for(const wallet of ['', 'other', 'owner']){
   lookup.mockResolvedValueOnce({wallet,member:{wallets:[{address:'owner'},{address:'other'}]}} as never)
   const ctx=await sessionContext('test-session')
   expect(ctx.profile?.canAdmin).toBe(wallet==='owner')
   expect(ctx.admin).toBe(false)
  }
 }finally{
  lookup.mockRestore()
  vi.unstubAllEnvs()
 }
})

import {allocate,stroops,type Relative} from '../lib/shares'
import {Keypair} from '@stellar/stellar-sdk'
import {validateFamily} from '../services/escrow'
import {reminder} from '../services/escrow-worker'
import type {Escrow} from '@prisma/client'
function person(relation:Relative['relation']){
 return {relation,address:Keypair.random().publicKey(),name:'Test',email:''}
}
it('iki oğul ve bir kız için 2:2:1 hesaplar',()=>{
 const plan=allocate([person('son'),person('son'),person('daughter')],'1000')
 expect(plan.map(p=>p.stroops)).toEqual(['4000000000','4000000000','2000000000'])
})
it('eş ve anne baba paylarından sonra kalanı çocuklara böler',()=>{
 const plan=allocate([person('wife'),person('mother'),person('father'),person('son'),person('daughter')],'72')
 expect(plan.map(p=>Number(p.stroops)/1e7)).toEqual([9,12,12,26,13])
})
it('stroop artığını dağıtır, karmaşık durumları otomatik hesaplamaz',()=>{
 const plan=allocate([person('son'),person('daughter')],'0.000001')
 expect(plan.reduce((v,p)=>v+BigInt(p.stroops),0n)).toBe(stroops('0.000001'))
 expect(()=>allocate([person('daughter')],'1')).toThrow()
 expect(()=>allocate([person('son'),person('other')],'1')).toThrow()
 const p=person('son')
 expect(()=>validateFamily([p,p],'test','1',false)).toThrow()
 expect(()=>validateFamily([p],p.address,'1',false)).toThrow()
})
it('itirazda işçi dağıtım yapmaz, doğru günlerde hatırlatır',()=>{
 const day=86400000
 const d={due:new Date(day*30),expires:new Date(day*60),state:'held'} as Escrow
 expect(reminder(d,23*day)).toBe('due7')
 expect(reminder(d,30*day)).toBe('refundOpen')
 expect(reminder(d,59*day)).toBe('gift1')
 expect(reminder(d,60*day)).toBe('distribute')
 expect(reminder({...d,state:'disputed'},90*day)).toBeUndefined()
})

it('yalnızca yerel demo için yapılandırılan tarayıcı portunu kabul eder',()=>{
 const local='http://localhost:3294', forwarded='http://localhost:51292'
 expect(acceptsOrigin(local,local,'51292')).toBe(true)
 expect(acceptsOrigin(forwarded,local,'51292')).toBe(true)
 expect(acceptsOrigin(forwarded,local,'')).toBe(false)
 expect(acceptsOrigin(forwarded,'https://hayra.onrender.com','51292')).toBe(false)
 for(const value of [null,'null','http://localhost:51293','http://localhost.evil:51292','https://localhost:51292'])
  expect(acceptsOrigin(value,local,'51292')).toBe(false)
})
