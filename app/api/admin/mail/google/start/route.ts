import type { NextRequest } from 'next/server'
import { googleMail } from '@/services/google-mail'
export const POST = (req: NextRequest) => googleMail(req, true)
