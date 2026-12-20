import {StellarWalletsKit as kit} from '@creit.tech/stellar-wallets-kit/sdk'
import {FreighterModule} from '@creit.tech/stellar-wallets-kit/modules/freighter'
import {WalletConnectModule,WalletConnectTargetChain} from '@creit.tech/stellar-wallets-kit/modules/wallet-connect'
const network='Test SDF Network ; September 2015'
const id=process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
let initialized=false
export async function connect(){
 if(!initialized){
 kit.init({network:network as any,modules:[new FreighterModule(),...(id?[new WalletConnectModule({projectId:id,allowedChains:[WalletConnectTargetChain.TESTNET],metadata:{name:'HAYRA',description:'HAYRA Testnet',url:location.origin,icons:[location.origin+'/icon.svg']}})]:[])]})
 initialized=true
 }
 return (await kit.authModal()).address
}
export async function sign(xdr:string,address:string){
 if(!initialized|| (await kit.getAddress()).address!==address) throw Error('Önce aynı cüzdanı yeniden bağlayın.')
 return (await kit.signTransaction(xdr,{address,networkPassphrase:network})).signedTxXdr
}
export async function disconnect(){if(initialized)await kit.disconnect()}
