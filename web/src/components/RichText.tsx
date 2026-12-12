import {
  RichText as PayloadRichText,
  type JSXConvertersFunction,
} from '@payloadcms/richtext-lexical/react'
import type { ComponentProps } from 'react'

import { fixTextNode } from '@/lib/typography'

type Props = ComponentProps<typeof PayloadRichText>

/**
 * Rich text from the panel — the ONLY way to render it on the site (ESLint
 * blocks importing Payload's component anywhere else).
 *
 * Payload renders the text with its own compiled JSX, which our runtime
 * (`src/jsx/`) does not reach, so the Polish typography is applied here, to
 * every text node (inline code excepted), before any other converter sees it.
 */
export function RichText({ converters, ...props }: Props) {
  const withTypography: JSXConvertersFunction = (args) => {
    const base =
      typeof converters === 'function'
        ? converters(args)
        : { ...args.defaultConverters, ...converters }
    const text = base.text
    if (typeof text !== 'function') return base

    return {
      ...base,
      text: (textArgs: Parameters<typeof text>[0]) =>
        text({ ...textArgs, node: fixTextNode(textArgs.node) }),
    }
  }

  return <PayloadRichText {...props} converters={withTypography} />
}
