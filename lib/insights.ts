export const sections = ['metrics', 'monitoring', 'feedback', 'events', 'security', 'project-status']
export const checks = [
  'signature',
  'replay',
  'roles',
  'limits',
  'csrf',
  'xss',
  'sessions',
  'encryption',
  'contract',
  'dependencies',
  'backup',
]
export const projectChecks = [
  'liveDemo', 'mobile', 'pipeline', 'interContract', 'dualPayment',
  'metrics', 'monitoring', 'events', 'security',
  'publicRepo', 'readme', 'architecture', 'guide', 'video', 'form', 'excel', 'iteration',
]
export const projectLinks = projectChecks.filter(item => item !== 'security')
export const columns = [
  'Name',
  'Email',
  'Wallet',
  'Rating',
  'Ease',
  'Issues',
  'Suggestions',
  'Publish wallet',
]
export const formUrl = () => {
  const url = process.env.NEXT_PUBLIC_FEEDBACK_FORM || ''
  return /^https:\/\/(forms\.gle\/|docs\.google\.com\/forms\/)[^\s]+$/.test(url) ? url : ''
}
