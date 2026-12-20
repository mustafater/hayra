'use client'
import {useSession, type Row} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {History} from '@/components/History'
import {AdminMenu} from './AdminMenu'

export function Donations(){
const s=useSession()
 const {rows, ready, warning, t}=s
const history=(list:Row[])=><History s={s} list={list}/>
return <><Navbar {...s}/><main className="portal"><div className="wrap">{warning}{ready&&<><AdminMenu {...s}/><article><h3>{t("Tüm bağışlar")}</h3>{history(rows)}</article></>}</div></main></>
}
