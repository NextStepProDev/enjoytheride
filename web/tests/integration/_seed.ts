import { payload } from './harness'
const mode = process.argv[2]
const root = (words: string) => ({ root: { type: 'root', direction: 'ltr' as const, format: '' as const, indent: 0, version: 1, children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', text: words, format: 0, version: 1 }] }] } })
await payload.updateGlobal({ slug: 'standard-information-form', locale: 'pl', data: { content: mode === 'publish' ? root('Treść robocza') : null }, overrideAccess: true })
process.exit(0)
