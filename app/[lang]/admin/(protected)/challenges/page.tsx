import { redirect } from 'next/navigation'

export default async function LegacyStatus({ params }: { params: Promise<{lang: string}> }) {
  const { lang } = await params
  redirect('/' + lang + '/admin/project-status')
}
