export const sections = ['metrics', 'monitoring', 'feedback', 'events', 'security', 'challenges']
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
export const levels = [
  ['publicRepo', 'readme', 'liveDemo', 'mobile', 'pipeline', 'interContract', 'commits8'],
  ['liveDemo', 'architecture', 'video', 'users5', 'form', 'excel', 'iteration', 'commits10'],
  [
    'liveDemo',
    'users30',
    'metrics',
    'monitoring',
    'security',
    'events',
    'dualPayment',
    'community',
    'guide',
    'presentation',
    'commits30',
  ],
]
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
