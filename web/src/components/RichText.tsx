import { RichText as PayloadRichText } from '@payloadcms/richtext-lexical/react'
import type { ComponentProps } from 'react'

import { richTextConverters } from '@/lib/richTextConverters'

type Props = ComponentProps<typeof PayloadRichText> & {
  /** Heading node → its `id`, for a table of contents (`lib/toc.ts` `richTextToc`). */
  headingIds?: Map<object, string>
}

/**
 * Rich text from the panel — the ONLY way to render it on the site (ESLint
 * blocks importing Payload's component anywhere else): Polish typography on
 * every text node, and the headings' `id`s for a table of contents
 * (`lib/richTextConverters.ts`).
 */
export function RichText({ converters, headingIds, ...props }: Props) {
  return <PayloadRichText {...props} converters={richTextConverters(converters, headingIds)} />
}
