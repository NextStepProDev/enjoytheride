import { hasText } from '@/lib/pageContent'

/** What the home page's trust strip shows, in this order. */
export type TrustItem = 'register' | 'guarantee' | 'company' | 'contact'

/**
 * The items of the trust strip (`components/pages/HomeSections.tsx`), from
 * the panel's data only: an item shows when its data is filled in. The strip
 * itself waits for the register number or a published guarantee — company
 * and contact alone would only repeat the footer below it. Pure, for tests.
 */
export function trustItems(
  config: {
    email?: string | null
    phone?: string | null
    company?: { name?: string | null; tourismRegister?: string | null } | null
  },
  guaranteePublished: boolean,
): TrustItem[] {
  const items: TrustItem[] = []
  if (hasText(config.company?.tourismRegister)) items.push('register')
  if (guaranteePublished) items.push('guarantee')
  if (items.length === 0) return []
  if (hasText(config.company?.name)) items.push('company')
  if (hasText(config.email) || hasText(config.phone)) items.push('contact')
  return items
}
