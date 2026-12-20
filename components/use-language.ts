'use client'
import {usePathname} from 'next/navigation'
import {locale} from '@/lib/i18n'

export function useLanguage(){
 return locale(usePathname().split('/')[1])
}
