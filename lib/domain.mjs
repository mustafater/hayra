export const stages=['Ödeme doğrulandı','Vekâlet kabul edildi','Kesim planlandı','Kesim gerçekleştirildi','Dağıtım tamamlandı']
export function quote(c,values){
 if(!c?.active) throw Error('Kampanya kapalı')
 const count=c.shares?Number(values.count):1
 if(!Number.isInteger(count)||count<1||count>7) throw Error('Hisse sayısını kontrol edin.')
 const raw=c.price?String(c.price*count):String(values.amount).replace(',','.')
 if(!/^\d{1,6}(\.\d{1,7})?$/.test(raw)||Number(raw)<=0) throw Error('Geçerli bir XLM tutarı girin.')
 if(c.proxy&&(values.consent!==true||typeof values.name!=='string'||values.name.trim().length<2||values.name.length>100)) throw Error('İsim ve vekâlet onayı gerekli.')
 return {amount:Number(raw).toFixed(7),count,name:c.proxy?values.name.trim():null}
}

export const consent='Belirttiğim kişi adına seçtiğim kurbanın kesimi ve ihtiyaç sahiplerine dağıtımı için HAYRA’ya vekâlet veriyorum. Bu işlem yalnızca Testnet denemesidir.'
export function matches(record,tx,op){
 return !!tx.successful && tx.hash===record.hash && tx.source_account===record.wallet &&
 tx.operation_count===1 && op?.type==='payment' && op.from===record.wallet &&
 op.to===record.recipient && op.asset_type==='native' && op.amount===record.amount
}
