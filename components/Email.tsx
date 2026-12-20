'use client'
import {MailPanel} from '@/components/mail-panel'
import {useSession} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {AdminMenu} from './AdminMenu'

export function Email(){
const s=useSession()
 const {ready, warning, api}=s
return <><Navbar {...s}/><main className="portal"><div className="wrap">{warning}{ready&&<><AdminMenu {...s}/><MailPanel api={api}/></>}</div></main></>
}
