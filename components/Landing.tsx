'use client'
import {motion} from 'motion/react'
import {ArrowRight, ShieldCheck, ChevronDown} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {useSession, link} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {CampaignList} from './CampaignList'

function SideArtwork({left,right,eager=false}:{left:string,right:string,eager?:boolean}){
 return (
  <div className="landingSideArt" aria-hidden="true">
   {[left,right].map((src,index)=>(
    <picture key={src} className={index===0?'landingSideArtLeft':'landingSideArtRight'}>
     <source media="(min-width: 1600px)" srcSet={src}/>
     <img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="" width="768" height="1152" loading={eager?'eager':'lazy'} decoding="async"/>
    </picture>
   ))}
  </div>
 )
}

export function Landing(){
const s=useSession()
 const {home, amount, hash, denied, setDenied, warning, lang, t, url, date, section}=s
function Brand(){return <a href={url("")} className="brand"><img width="42" height="42" alt="" src="/icon.svg"/>HAYRA</a>}
 return <><Navbar {...s}/>{denied&&<p role="alert">{t("Yetkiniz yoktur.")} <button aria-label={t("Uyarıyı kapat")} onClick={()=>setDenied(false)}>×</button></p>}{warning}

 <main><section className="hero landingArtSection">
 <SideArtwork left="/paylasim.webp" right="/umut.webp" eager/>
 <div className="wrap heroGrid">
 <motion.div initial={{y:10}} animate={{y:0}} transition={{duration:.6}}>
 <small><i/> STELLAR TESTNET</small>
 <h1>{t("Bir niyet,")}<br/><em>{t("bin iyilik.")}</em></h1>
 <p>{t("Bağışlarınızı Stellar ile güvenle gerçekleştirin. İyiliğinizin yolculuğunu şeffaf bir şekilde takip edin.")}</p>
 <div className="actions"><Button asChild><a href="#bagis">{t("Hemen Bağış Yap")} <ArrowRight size={19}/></a></Button><Button asChild variant="outline"><a href="#nasil">{t("Keşfet")} <ChevronDown size={17}/></a></Button></div>
 <div className="note"><ShieldCheck size={17}/>{t("Deneme ağı · Gerçek para kullanılmaz")}</div>
 </motion.div>
 <img className="art" src="/manzara.svg" alt={t("Gün batımında zeytin yeşili tepeler ve cami manzarası")}/>
 </div></section>
 <div className="landingArtSection campaignArtSection">
 <SideArtwork left="/bugday.webp" right="/su-kuyusu.webp"/>
 <CampaignList {...s}/>
 </div>
 <section id="nasil" className="mint landingArtSection">
 <SideArtwork left="/dayanisma.webp" right="/iyilik.webp"/>
 <div className="wrap blockSpace"><h2>{t("Nasıl çalışır?")}</h2><div className="cards">{[t("Bir kampanya seçin"),t("Cüzdanınızla imzalayın"),t("İyiliği takip edin")].map((s,i)=><article key={s}><small>0{i+1}</small><h3>{s}</h3><p>{[t("Üye girişi yapıp tutarı belirleyin. Kurban için adınızı girip vekâleti onaylayın."),t("Testnet hesabınızla oturum açın. Alıcıyı, tutarı ve ücreti kontrol ederek ödemeyi imzalayın."),t("Bağışlarım bölümünden işlem kaydınızı ve kurbanınızın dağıtım durumunu inceleyin.")][i]}</p></article>)}</div></div></section>
 <section id="seffaf" className="landingArtSection">
 <SideArtwork left="/gun-dogumu.webp" right="/huzur.webp"/>
 <div className="wrap blockSpace"><small>STELLAR TESTNET</small><h2>{t("Şeffaflık")}</h2><p>{t("Doğrulanan")} {home.size} {t("işlem ·")} {Number(home.total).toLocaleString(lang,{maximumFractionDigits:7})} {t("test XLM")}</p>
 {home.recent.map(r=><div className="line" key={r.hash}>{date(r.created)} <strong>{Number(r.amount)} XLM</strong>{link(r.hash)}</div>)}
 <details><summary>{t("HAYRA hakkında")}</summary>{t("HAYRA, tek kurumlu bağış süreçlerini Stellar Testnet üzerinde denemek için hazırlanmıştır. Bu sitede gerçek bağış, kesim veya dağıtım yapılmaz.")}</details>
 <details><summary>{t("Hangi cüzdanı kullanabilirim?")}</summary>{t("Freighter’da Testnet seçin ve test XLM alın.")} {process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?t("WalletConnect üzerinden Stellar Testnet destekli bir cüzdan da kullanabilirsiniz."):t("WalletConnect bu kurulumda etkin değil.")} {t("Gizli anahtarınızı asla paylaşmayın.")}</details>
 <details><summary>{t("Hangi bilgiler herkese açık?")}</summary>{t("Stellar adresleri ve tutarlar ağda görünür. İsim ve vekâlet sunucuda saklanır. Deneme için örnek isim kullanın.")}</details>
 </div></section></main>
 <footer><div className="wrap bar"><Brand/>{t("Bir niyet, bin iyilik.")}<a href="#">{t("Yukarı ↑")}</a></div></footer>
</>
}
