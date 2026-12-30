export function resolveOrigin(configured=process.env.APP_ORIGIN,port=process.env.PORT,environment=process.env.NODE_ENV){
 const origin=new URL(configured||'http://localhost:3000')
 // Next.js can select another available development port automatically.
 // Keep the configured host and protocol, including deployed origins.
 if(environment==='development'&&origin.protocol==='http:'&&origin.hostname==='localhost'&&port&&/^\d+$/.test(port)&&Number(port)>0&&Number(port)<=65535){
  origin.port=port
 }
 return origin.origin
}

export const origin=resolveOrigin()

// SSH port forwarding can expose the local demo on a different browser port.
// Never infer trusted origins from Host or forwarded headers.
export function acceptsOrigin(value:string|null, canonical=origin, forwarded=process.env.HAYRA_LOCAL_BROWSER_PORT){
 if(value===canonical)return true
 if(!forwarded||!/^\d{1,5}$/.test(forwarded)||Number(forwarded)<1||Number(forwarded)>65535)return false
 const base=new URL(canonical)
 return base.protocol==='http:'&&base.hostname==='localhost'&&value==='http://localhost:'+forwarded
}
