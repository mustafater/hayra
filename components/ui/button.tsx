import * as React from 'react'
import {Slot} from '@radix-ui/react-slot'
import {cva} from 'class-variance-authority'
const variants=cva('inline-flex items-center justify-center gap-2 rounded-full font-bold transition-colors disabled:opacity-50',{variants:{variant:{default:'primary',outline:'outlineBtn',ghost:'ghost'}},defaultVariants:{variant:'default'}})
export function Button({asChild,variant,className,...props}:React.ComponentProps<'button'>&{asChild?:boolean,variant?:'default'|'outline'|'ghost'}){
 const Comp=asChild?Slot:'button'
 return <Comp className={variants({variant,className})} {...props}/>
}
