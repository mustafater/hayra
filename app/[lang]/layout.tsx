import '@fontsource-variable/manrope'
import '@fontsource-variable/dm-sans'
import '../style.css'
import '../portal.css'
import '../languages.css'
import {notFound} from 'next/navigation'
import {locale,translate} from '@/lib/i18n'
type Props={params:Promise<{lang:string}>}
export async function generateMetadata({params}:Props){
 const {lang}=await params
 return {title:'HAYRA • '+translate(lang,'Bir niyet, bin iyilik.')}
}
export default async function Layout({children,params}:Props&{children:React.ReactNode}){
 const {lang}=await params
 if(lang!==locale(lang))notFound()
 return <html lang={lang} dir={lang==='ar'?'rtl':'ltr'} data-theme="system"><body>{children}</body></html>
}