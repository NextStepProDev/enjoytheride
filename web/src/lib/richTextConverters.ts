import type { JSXConverters, JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'

import { withHeadingId } from '@/lib/toc'
import { fixTextNode } from '@/lib/typography'

/**
 * The converters `components/RichText.tsx` hands to Payload's renderer — here,
 * in a `.ts` file, so `node --test` renders through them with Payload's own
 * component (`richTextConverters.test.ts`).
 *
 * Payload renders the text with its own compiled JSX, which our runtime
 * (`src/jsx/`) does not reach, so the Polish typography is applied to every
 * text node (inline code excepted) before any other converter sees it. With
 * `headingIds` (`lib/toc.ts` `richTextToc`), the headings a table of
 * contents links to get their `id` — found by the node object itself, which
 * is why the map is built from the very data that is rendered.
 */
export function richTextConverters(
  converters: JSXConverters | JSXConvertersFunction | undefined,
  headingIds?: Map<object, string>,
): JSXConvertersFunction {
  return (args) => {
    const base =
      typeof converters === 'function'
        ? converters(args)
        : { ...args.defaultConverters, ...converters }
    const text = base.text
    const heading = base.heading
    return {
      ...base,
      ...(typeof text === 'function' && {
        text: (textArgs: Parameters<typeof text>[0]) =>
          text({ ...textArgs, node: fixTextNode(textArgs.node) }),
      }),
      ...(headingIds &&
        typeof heading === 'function' && {
          heading: (headingArgs: Parameters<typeof heading>[0]) =>
            withHeadingId(heading(headingArgs), headingArgs.node, headingIds) as ReturnType<
              typeof heading
            >,
        }),
    }
  }
}
