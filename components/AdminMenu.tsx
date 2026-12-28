'use client'
import {sections} from '@/lib/challenges'
import {type Session} from '@/components/use-session'
import type {ReactNode} from 'react'

export function AdminMenu(s:Session){
 const {members, requests, admin, t, url, section}=s
const tabs=["","members","donations","requests","campaigns","mail","halal",...sections]
const labels=[t("Özet"),t("Üyeler"),t("Bağışlar"),t("Talepler"),t("Kampanyalar"),t("E-posta"),t("Helal Bağış"),...sections]
return <><small>STELLAR TESTNET</small><h2>{t("Yönetim paneli")}</h2><p><bdi>{s.home.adminWallet}</bdi></p><div className="tabs">{tabs.map((k,i)=><button key={k} aria-pressed={section===(k||'admin')} onClick={()=>location.assign(url('/admin'+(k?'/'+k:'')))}>{t(labels[i])}</button>)}</div></>
}
