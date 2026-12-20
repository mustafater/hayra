import 'dotenv/config'
import {PrismaClient} from '@prisma/client'
const db=new PrismaClient()
const campaigns=[
 ['genel','Genel bağış','Desteğiniz en çok ihtiyaç duyulan alana yönlendirilsin.'],
 ['gida','Gıda yardımı','Bir ailenin sofrasına temel gıda malzemeleri ulaştırın.'],
 ['adak','Adak kurbanı','Adağınız için vekâlet verin, dağıtım sürecini takip edin.',100],
 ['sadaka','Sadaka','Gönlünüzden geçen tutarla bir ihtiyaca ortak olun.'],
 ['akika','Akika kurbanı','Çocuğunuz için akika kurbanı vekâleti verin.',100],
 ['sukur','Şükür kurbanı','Sevincinizi ihtiyaç sahipleriyle paylaşın.',100],
 ['bayram','Bayram kurbanı','Kurban Bayramı için hisse sayınızı seçin.',75]
]
for(const [id,title,description,price] of campaigns){
 await db.campaign.upsert({where:{id},update:{},create:{id,title,description,price,proxy:!!price,shares:id==='bayram'}})
}
for(const locale of ['en','es','ar']){
 const dict=JSON.parse((await import('node:fs')).readFileSync(new URL('./locales/'+locale+'.json',import.meta.url),'utf8'))
 for(const [id,title,description] of campaigns){
 const c=await db.campaign.findUnique({where:{id}})
 if(c?.title!==title||c.description!==description)continue
 await db.campaignTranslation.createMany({data:[{campaignId:id,locale,title:dict[title],description:dict[description]}],skipDuplicates:true})
 }
}
await db.$disconnect()
