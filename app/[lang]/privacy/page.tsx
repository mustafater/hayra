import { LegalPage } from '@/components/LegalPage'
import { translate } from '@/lib/i18n'

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  return { title: translate(lang, 'legal.privacy') + ' · HAYRA' }
}

export default function Page() {
  return <LegalPage kind="privacy" />
}
