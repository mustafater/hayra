import {allocate,type Relative} from './shares'

// Sample event days. A deadline only unlocks an action, never moves funds.
export const scenarios={
  payment:[[0,'held'],[5,'simAdmin'],[8,'simDonor'],[8,'completed']],
  refund:[[0,'held'],[30,'refundOpen'],[42,'simRefund'],[42,'refunded']],
  gift:[[0,'held'],[30,'refundOpen'],[60,'distributionReady'],[61,'gift']],
  death:[[0,'held'],[4,'review'],[7,'appeal'],[21,'distributionReady'],[22,'inherited']],
} as const
export type Scenario=keyof typeof scenarios
export function simulation(amount:string,roles:Relative['relation'][]){
  return allocate(roles.map(relation=>({relation,name:'',address:'',email:''})),amount.replace(',','.'))
}
