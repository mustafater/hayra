import { HelpPage } from '@/components/HelpPage'
import { translate } from '@/lib/i18n'

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  return { title: translate(lang, 'help.title') + ' · HAYRA' }
}

export default function Page() {
  return <HelpPage />
}
