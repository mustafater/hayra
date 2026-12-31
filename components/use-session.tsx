'use client'
import {useLayoutEffect, useEffect, useState, useRef} from 'react'
import {usePathname} from 'next/navigation'
import {useLanguage} from '@/components/use-language'
import {consent} from '@/lib/domain.mjs'
import {translate, type Lang} from '@/lib/i18n'
import {paths, reads} from '@/lib/endpoints'
export type Campaign={country?:string|null,dispatchCountry?:string|null,translations?:{locale:string,title:string,description:string}[],id:string,title:string,description:string,price:number|null,proxy:boolean,active:boolean,shares:boolean}
type Member={id:string,name:string,email:string,suspended:boolean,created:string,wallets:{address:string}[]}
type RequestRow={id:string,memberId:string,donationId:string,state:string,created:string}
export type Row={memberId:string|null,wallet:string,state?:string,locked?:boolean,legacy?:boolean,id:string,title:string,amount:string,hash:string,stage:number,created:string,name:string|null,count:number,consent:string|null,expires:string,history:{date:string,stage:number}[]}
type Home={devMail?:boolean,googleId?:string,profile?:{addresses:string[],name:string,email:string,id:string,theme:string,google:boolean,canAdmin:boolean}|null,wallet:string,admin:boolean,adminWallet?:string|null,campaigns:Campaign[],recent:Row[],total:string,size:number,recipient:string}
const priority=['genel','gida','adak','sadaka','bayram','akika','sukur']
const short=(s:string)=>s.slice(0,6)+'…'+s.slice(-5)
const link=(s:string)=><a className="hash" href={'https://stellar.expert/explorer/testnet/tx/'+s} target="_blank" rel="noreferrer">{short(s)} ↗</a>
function deviceTheme(){
 try{
 const saved=localStorage.getItem('guestTheme')
 if(saved==='light'||saved==='dark')return saved
 }catch{/* Storage can be disabled in privacy mode. */}
 return 'system'
}

function localizedCampaign(campaign:Campaign,lang:Lang):Campaign{
 const translation=campaign.translations?.find(entry=>entry.locale===lang)
 return {...campaign,title:translation?.title||campaign.title,description:translation?.description||campaign.description}
}

export function useSession(){
 const lang=useLanguage()
 const t=(s:string)=>translate(lang,s)
 const url=(p:string)=>'/'+lang+p
 const date=(s:string)=>new Date(s).toLocaleString(lang)
 const route=usePathname().split('/').slice(2)
 const path='/'+(route[0]||'')
 const section=route[1]||'admin'
async function api(action:string,data:object={}){
 const response=await fetch('/api/'+paths[action],{method:reads.includes(action)?'GET':'POST',headers:{'Content-Type':'application/json','x-hayra-language':lang},body:reads.includes(action)?undefined:JSON.stringify(data),cache:'no-store'})
 const result=await response.json()
 if(!response.ok)throw Error(t(result.error))
 return result
}
 const [homeData,setHome]=useState<Home>({wallet:'',admin:false,campaigns:[],recent:[],total:'0',size:0,recipient:''})
 const home=path==='/admin'?homeData:{...homeData,campaigns:homeData.campaigns.map(c=>localizedCampaign(c,lang))}
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[menu,setMenu]=useState(false)
 const [filter,setFilter]=useState('all'),[panel,setPanel]=useState(''),[rows,setRows]=useState<Row[]>([])
 const [selectedCampaign,select]=useState<Campaign>(),[amount,setAmount]=useState('10'),[count,setCount]=useState(1)
 const selected=selectedCampaign&&localizedCampaign(selectedCampaign,lang)
 const [name,setName]=useState(''),[ok,setOk]=useState(false),[payment,setPayment]=useState<{id:string,xdr:string,fee:number,recipient:string,amount:string}>()
 const [hash,setHash]=useState(''),[edit,setEdit]=useState<Campaign>()
 const dialog=useRef<HTMLDialogElement>(null)
 async function task(fn:()=>Promise<void>){
 if(busy)return
 setBusy(true);setError('')
 try{await fn()}catch(e){setError(e instanceof Error?t(e.message):t("Cüzdan işlemi iptal edildi."))}finally{setBusy(false)}
 }
 const [denied,setDenied]=useState(false)
 const [showPassword,setShowPassword]=useState(false)
 const [theme,setTheme]=useState('system'),[ready,setReady]=useState(false)
 const [enroll,enrolling]=useState('')
 const [members,setMembers]=useState<Member[]>([]),[requests,setRequests]=useState<RequestRow[]>([])
 const user=home.profile
 const admin=path==='/admin'&&home.admin
 function apply(t:string){document.documentElement.dataset.theme=t;setTheme(t)}
 useLayoutEffect(()=>{apply(deviceTheme())},[])
 useLayoutEffect(()=>{
  document.documentElement.lang=lang
  document.documentElement.dir=lang==='ar'?'rtl':'ltr'
  document.title='HAYRA • '+translate(lang,'Bir niyet, bin iyilik.')
 },[lang])
 async function reload(){
 const data:Home=await api('home')
 setHome(data)
 apply(data.profile?.theme||deviceTheme())
 if(data.profile&&path==='/account')setRows(await api('mine'))
 if(path==='/admin'&&section!=='login'&&!data.admin){location.replace(url('/admin/login?uyari=yetki'));return data}
 if(path==='/admin'&&data.admin&&section==='login'){location.replace(url('/admin'));return data}
 if(path==='/admin'&&data.admin&&!['login','campaigns','mail','halal','metrics','monitoring','events','feedback','security','project-status'].includes(section)){
 const a=await api(section);setRows(a.rows);setMembers(a.members);setRequests(a.requests)
 }
 setReady(true)
 return data
 }
 useEffect(()=>{void task(loadSession)},[])
 async function loadSession(){
 const data=await reload()
 const query=new URLSearchParams(location.search)
 if(query.get('uyari')==='yetki')setDenied(true)
 if(path==='/account'&&!data.profile)location.replace(url('/login'))
 if(path==='/donate'&&!data.profile&&query.get('campaign')){
 const campaign=data.campaigns.find(c=>c.id===query.get('campaign')&&c.active)
 if(campaign){sessionStorage.donate=campaign.id;location.replace(url('/login'));return}
 }
 if(path==='/donate'&&data.profile){
 const chosen=data.campaigns.find(c=>c.id===(query.get('campaign')||sessionStorage.donate)&&c.active)
 sessionStorage.removeItem('donate')
 if(chosen){select(chosen);setPanel(chosen.id)
 history.replaceState(null,'',url('/donate?campaign='+encodeURIComponent(chosen.id)))}
 }
 }
 async function signOut(destination=''){
  await api('logout')
  sessionStorage.removeItem('donate')
  location.replace(url(destination))
 }
 function finish(){location.assign(url(sessionStorage.donate?'/donate':'/account'))}
 async function connect(){
 const w=await import('@/lib/wallet')
 dialog.current?.close()
 try{
 const address=await w.connect()
 const challenge=await api('challenge',{address})
 const result=await api('login',{xdr:await w.sign(challenge.xdr,address)})
 if(result.enroll){enrolling(address);return}
 if(!user){finish();return}
 await reload()
 }finally{if(panel)dialog.current?.showModal()}
 }
 async function change(action:string,data:object){await api(action,data);await reload()}
 const warning=error&&<p role="alert">{error}</p>

 return {home,setHome,busy,error,setError,menu,setMenu,filter,setFilter,panel,setPanel,rows,setRows,selected,select,amount,setAmount,count,setCount,name,setName,ok,setOk,payment,setPayment,hash,setHash,edit,setEdit,dialog,task,path,denied,setDenied,showPassword,setShowPassword,theme,ready,enroll,members,requests,user,admin,apply,reload,finish,signOut,connect,change,warning,lang,t,url,api,date,section}
}
export type Session=ReturnType<typeof useSession>
export {short,link,priority}
