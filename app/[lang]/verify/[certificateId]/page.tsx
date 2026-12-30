import {Verification} from '@/components/Certificate'
export default async function Page({params}:{params:Promise<{certificateId:string}>}){
  return <Verification id={(await params).certificateId}/>
}
