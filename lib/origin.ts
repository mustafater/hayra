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
