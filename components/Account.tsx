'use client'
import {Review} from './Review'
import {Wallet} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {useSession, short} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {GoogleLogin} from '@/components/GoogleLogin'
import {History} from '@/components/History'

export function Account(){
const s=useSession()
 const {home, busy, rows, name, hash, task, ready, user, admin, connect, change, warning, t, url}=s
 const account=user&&<><small>{t("ÜYE MERKEZİ")}</small><h2>{user.name}</h2><p>{user.email} {t("· Doğrulandı")}</p>
 <div className="columns"><article><h3>{t("Bağışlarım")}</h3><a className="hash" href={url('/halal')}>{t('Helal Bağış')} →</a><History s={s} list={rows}/><a className="hash" href={url("/donate")}>{t("Bağış yap →")}</a></article>
 <article><h3>{t("Cüzdanlarım")}</h3>{user.addresses.map(address=><div key={address} className="line"><span title={address}>{short(address)}</span>{home.wallet===address?t("Varsayılan"):<button className="hash" onClick={()=>task(()=>change('primary',{address}))}>{t("Varsayılan yap")}</button>}</div>)}
 <Button disabled={busy} onClick={()=>task(connect)}><Wallet size={16}/>{t("Cüzdan bağla")}</Button>
 {user.canAdmin&&!home.admin&&<a className="line hash" href={url('/admin/login')}>{t("Yönetici girişi")}</a>}
 <p>{t("Varsayılan cüzdanınız ödemelerde kullanılır. İmzayla bağladığınız cüzdanların eski bağışları hesabınıza eklenir.")}</p>
 <h3>{t("Google hesabı")}</h3>{user.google?t("Bağlı"):<GoogleLogin key={s.lang} {...s}/>}</article></div><Review t={t}/></>
return <><Navbar {...s}/><main className="portal"><div className="wrap">{warning}{ready&&<>{account}</>}</div></main></>
}
